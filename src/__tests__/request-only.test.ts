import { it, expect, vi } from 'vitest';
import { createWorkerApp } from '../worker';
import type { Env } from '../worker/types';

it('isolates concurrent observations without provider or shared cache operations', async () => {
  const app = createWorkerApp();
  const reads = vi.fn(),
    writes = vi.fn(),
    external = vi.fn();
  const env = { CACHE_BACKEND: 'kv', IP_CACHE: { get: reads, put: writes } } as unknown as Env;
  vi.stubGlobal('fetch', external);
  try {
    const observe = async (address: string, cf?: object) => {
      const request = new Request('https://api.iphey.org/api/v2/connection', {
        method: 'POST',
        headers: { 'cf-connecting-ip': address, 'x-forwarded-for': '192.0.2.99' },
      });
      Object.assign(request, { cf });
      const response = await app.fetch(request, env);
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(response.headers.get('access-control-allow-origin')).toBe('*');
      if (!address) {
        expect(response.status).toEqual(503);
        return;
      }
      expect(response.status).toEqual(200);
      const result = await response.json();
      expect(result.ip.value).toEqual(address);
      expect(result.network.ip).toEqual(address);
      expect(result.enrichment).toMatchObject({ status: 'not-run', value: null });
      return result.network;
    };
    const data = {
      asn: 64496,
      asOrganization: 'Example network',
      country: 'GB',
      city: 'London',
      latitude: '0',
      longitude: '0',
      postalCode: '  SW1A 1AA  ',
      colo: ' lhr ',
      httpProtocol: ' http/3 ',
      tlsVersion: ' tlsV1.3 ',
    };
    const [network, missing] = await Promise.all([observe('192.0.2.8', data), observe('2001:db8::1'), observe('')]);
    expect(network).toEqual({
      ip: '192.0.2.8',
      source: 'Cloudflare request',
      asn: 'AS64496',
      org: 'Example network',
      country: 'GB',
      city: 'London',
      latitude: 0,
      longitude: 0,
      postal: 'SW1A 1AA',
      colo: 'LHR',
      httpProtocol: 'HTTP/3',
      tlsVersion: 'TLSv1.3',
    });
    expect(missing).toEqual({ ip: '2001:db8::1', source: 'Cloudflare request' });
    expect(await observe('192.0.2.8', { country: 'XX', asn: 0 })).toEqual({
      ip: '192.0.2.8',
      source: 'Cloudflare request',
    });
    expect(
      await observe('192.0.2.8', {
        latitude: '-90',
        longitude: 180,
        postalCode: '01234',
        colo: 'JFK',
        httpProtocol: 'HTTP/1.1',
        tlsVersion: 'TLSv1.2',
      })
    ).toMatchObject({
      latitude: -90,
      longitude: 180,
      postal: '01234',
      colo: 'JFK',
      httpProtocol: 'HTTP/1.1',
      tlsVersion: 'TLSv1.2',
    });
    for (const value of ['', ' ', '0x10', '45 degrees', NaN, Infinity, null, true]) {
      expect(await observe('192.0.2.8', { latitude: value, longitude: value, colo: 'SFO' })).toEqual({
        ip: '192.0.2.8',
        source: 'Cloudflare request',
        colo: 'SFO',
      });
    }
    expect(
      await observe('192.0.2.8', {
        latitude: '90.01',
        longitude: '-180.01',
        postalCode: ' ',
        colo: 'SFO1',
        httpProtocol: 'HTTP/99',
        tlsVersion: 'TLSv9.9',
        city: 'London',
      })
    ).toEqual({ ip: '192.0.2.8', source: 'Cloudflare request', city: 'London' });
    expect(await observe('192.0.2.8', { postalCode: 123, colo: 123, httpProtocol: {}, tlsVersion: true })).toEqual({
      ip: '192.0.2.8',
      source: 'Cloudflare request',
    });
    for (const op of [reads, writes, external]) expect(op).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});
