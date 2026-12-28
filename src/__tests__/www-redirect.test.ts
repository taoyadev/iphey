import { expect, it, vi } from 'vitest';
import { createWorkerApp } from '../worker';
import type { Env } from '../worker/types';

const send = (url: string, init?: RequestInit) => createWorkerApp().fetch(new Request(url, init), {} as Env);

it('sends every www address to the same page on the apex', async () => {
  const external = vi.fn();
  vi.stubGlobal('fetch', external);
  try {
    for (const [from, to] of [
      ['https://www.iphey.org/', 'https://iphey.org/'],
      ['http://www.iphey.org/leaks', 'https://iphey.org/leaks'],
      ['https://www.iphey.org/ip?ip=192.0.2.1&x=a%20b', 'https://iphey.org/ip?ip=192.0.2.1&x=a%20b'],
      ['https://www.iphey.org/api/health', 'https://iphey.org/api/health'],
      ['https://www.iphey.org//example.test/', 'https://iphey.org//example.test/'],
    ]) {
      const response = await send(from);
      expect(response.status).toBe(301);
      expect(response.headers.get('location')).toBe(to);
      expect(new URL(response.headers.get('location')!).hostname).toBe('iphey.org');
    }
    expect(external).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});

it('leaves the API hosts alone', async () => {
  for (const host of ['api.iphey.org', 'iphey.org', 'www.iphey.org.example.test'])
    expect((await send(`https://${host}/api/health`)).status).toBe(200);
});
