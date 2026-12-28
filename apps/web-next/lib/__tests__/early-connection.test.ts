import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';
import { buildApiUrl } from '../api';
import {
  CONNECTION_REQUEST,
  CONNECTION_SOURCE,
  connectionUrl,
  earlyConnectionScript,
  takeEarlyConnection,
} from '../early-connection';

const url = '/api/v2/connection';
type Page = { __ipheyConnection?: Promise<unknown> };
const reply = (value: unknown, ip: object = {}) => ({
  ip: { status: 'observed', source: CONNECTION_SOURCE, value, ...ip },
});
const answer = (body: unknown, ok = true) => vi.fn(async () => ({ ok, json: async () => body }));

function open(
  fetchStub: unknown,
  { signal = { timeout: () => 'deadline' } as unknown, present = true, hostname = 'iphey.org' } = {}
) {
  const window: Page = {};
  const target = {
    className: 'peer',
    textContent: '',
    append(...parts: (string | { tag: string })[]) {
      this.textContent += parts.map(part => (typeof part === 'string' ? part : `<${part.tag}>`)).join('');
    },
  };
  const document = {
    getElementById: (id: string) => (present && id === 'slot' ? target : null),
    createElement: (tag: string) => ({ tag }),
  };
  runInNewContext(earlyConnectionScript({ id: 'slot', v4: 'four', v6: 'six' }), {
    window,
    document,
    location: { hostname },
    fetch: fetchStub,
    AbortSignal: signal,
    Error,
  });
  return { window, target };
}
const settle = () => new Promise(resolve => setTimeout(resolve, 0));

describe('the request started by the homepage HTML', () => {
  it('sends the one bodyless first-party request and hands its reply over once', async () => {
    const body = reply('203.0.113.86');
    const fetchStub = answer(body);
    const { window } = open(fetchStub);
    expect(fetchStub).toHaveBeenCalledTimes(1);
    const [target, init] = fetchStub.mock.calls[0] as unknown as [string, Record<string, unknown>];
    expect(target).toBe(url);
    expect({ ...init }).toEqual({ ...CONNECTION_REQUEST, signal: 'deadline' });
    expect(init).not.toHaveProperty('body');
    await expect(takeEarlyConnection(window)).resolves.toEqual(body);
    expect(takeEarlyConnection(window)).toBeUndefined();
  });
  it('stays on the page host in production and uses the API host everywhere else', () => {
    for (const hostname of ['127.0.0.1', 'f7a5c3ad.iphey-657.pages.dev', 'iphey.org.example.test']) {
      const fetchStub = answer(reply('203.0.113.86'));
      open(fetchStub, { hostname });
      expect((fetchStub.mock.calls[0] as unknown[])[0]).toBe(connectionUrl(hostname));
      expect(connectionUrl(hostname)).toBe(buildApiUrl(url));
    }
    expect(connectionUrl('iphey.org')).toBe(url);
  });
  it('shows IPv4 as one line and breaks a long IPv6 address between groups', async () => {
    const four = open(answer(reply('203.0.113.86')));
    const six = open(answer(reply('2001:db8:abcd:1234:5678:9abc:def0:1234')));
    const short = open(answer(reply('2001:db8::1')));
    await settle();
    expect(four.target).toMatchObject({ className: 'peer four', textContent: '203.0.113.86' });
    expect(six.target).toMatchObject({
      className: 'peer six',
      textContent: '2001:db8:abcd:1234:<wbr>5678:9abc:def0:1234',
    });
    expect(short.target).toMatchObject({ className: 'peer six', textContent: '2001:db8::1' });
  });
  it('shows nothing for an unverified reply', async () => {
    const pages = [
      reply('203.0.113.86', { source: 'elsewhere' }),
      reply('203.0.113.86', { status: 'unavailable' }),
      reply('<b>not an address</b>'),
      reply(null),
      {},
    ].map(body => open(answer(body)));
    await settle();
    for (const { target } of pages) expect(target.textContent).toBe('');
  });
  it('passes a refused or failed request to the dashboard as a rejection', async () => {
    await expect(takeEarlyConnection(open(answer({}, false)).window)).rejects.toThrow();
    await expect(takeEarlyConnection(open(async () => Promise.reject(new Error('offline'))).window)).rejects.toThrow(
      'offline'
    );
  });
  it('leaves the reply to the dashboard when its slot is gone', async () => {
    const { window, target } = open(answer(reply('203.0.113.86')), { present: false });
    await expect(takeEarlyConnection(window)).resolves.toBeTruthy();
    expect(target.textContent).toBe('');
  });
  it('leaves the request to the dashboard when the browser lacks a needed API', () => {
    const fetchStub = vi.fn();
    expect(takeEarlyConnection(open(fetchStub, { signal: {} }).window)).toBeUndefined();
    expect(fetchStub).not.toHaveBeenCalled();
  });
});
