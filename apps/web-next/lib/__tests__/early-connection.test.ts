import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';
import { CONNECTION_REQUEST, earlyConnectionScript, takeEarlyConnection } from '../early-connection';

const url = 'https://api.example.test/api/v2/connection';
type Page = { __ipheyConnection?: Promise<unknown> };
function open(fetchStub: unknown, signal: unknown = { timeout: () => 'deadline' }) {
  const window: Page = {};
  runInNewContext(earlyConnectionScript(url), { window, fetch: fetchStub, AbortSignal: signal, Error });
  return window;
}

describe('the request started by the homepage HTML', () => {
  it('sends the one bodyless first-party request and hands its reply over once', async () => {
    const fetchStub = vi.fn(async () => ({ ok: true, json: async () => ({ reply: 1 }) }));
    const page = open(fetchStub);
    expect(fetchStub).toHaveBeenCalledTimes(1);
    const [target, init] = fetchStub.mock.calls[0] as unknown as [string, Record<string, unknown>];
    expect(target).toBe(url);
    expect({ ...init }).toEqual({ ...CONNECTION_REQUEST, signal: 'deadline' });
    expect(init).not.toHaveProperty('body');
    await expect(takeEarlyConnection(page)).resolves.toEqual({ reply: 1 });
    expect(takeEarlyConnection(page)).toBeUndefined();
  });
  it('passes a refused or failed request to the page as a rejection', async () => {
    await expect(takeEarlyConnection(open(async () => ({ ok: false })))).rejects.toThrow();
    await expect(takeEarlyConnection(open(async () => Promise.reject(new Error('offline'))))).rejects.toThrow(
      'offline'
    );
  });
  it('leaves the request to the page when the browser lacks a needed API', () => {
    const fetchStub = vi.fn();
    expect(takeEarlyConnection(open(fetchStub, {}))).toBeUndefined();
    expect(fetchStub).not.toHaveBeenCalled();
  });
});
