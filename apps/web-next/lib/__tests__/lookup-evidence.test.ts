import { it, expect } from 'vitest';
import type { ScanRecord } from '../../../../src/types/scan';
import { compareScans } from '../../../../src/utils/compareScans';
import { createRecordExport, selectSavedPair } from '../records';
import { connectionEvidence, addressEvidence, directoryEvidence, exitEvidence, compareExits } from '../lookup-evidence';
import { buildAsnAnalysis } from '../../../../src/utils/asnAnalysis';

const address = '192.0.2.1';
const other = '192.0.2.2';
const details = { ip: address, source: 'ipinfo', fetchedAt: 9, cacheStatus: 'stale', refreshFailed: true };
const observation = {
  status: 'observed',
  observedAt: 12,
  source: 'HTTP request at Cloudflare',
  value: address,
  limitation: '',
} as const;
const enrichment = { ...observation, source: 'ipinfo', value: details };
const reply = { schemaVersion: 2, requestId: 'test', ip: observation, enrichment };
const saved = (id: string): ScanRecord => ({
  schemaVersion: 2,
  collectorVersion: '2.0.1',
  rulesVersion: 'observations-1',
  scanId: id,
  name: id,
  startedAt: 10,
  completedAt: 15,
  subject: 'current-environment',
  scope: ['http', 'network'],
  fingerprint: { userAgent: 'Example browser' },
  observations: { http: observation, network: enrichment },
});

it('keeps the HTTP exit when the provider result is absent, invalid or for another subject', () => {
  for (const item of [
    undefined,
    { ...enrichment, value: { ...details, ip: other } },
    { ...enrichment, source: 'radar' },
    { ...enrichment, status: 'unavailable', value: details },
    { ...enrichment, value: { ...details, fetchedAt: null } },
  ]) {
    const checked = connectionEvidence({ ...reply, enrichment: item });
    expect(checked.ip.value).toBe(address);
    expect(checked.enrichment.status).not.toBe('observed');
    expect(checked.enrichment.value).toBeNull();
  }
  expect(connectionEvidence(reply).enrichment.value).toMatchObject(details);
  expect(() => connectionEvidence({ ...reply, ip: { ...observation, value: 'invalid' } })).toThrow();
});

it('keeps explicitly supplied addresses and directory subjects distinct from a caller observation', () => {
  expect(addressEvidence(details, address)).toMatchObject(details);
  expect(() => addressEvidence(details, other)).toThrow();
  expect(() => addressEvidence({ ...details, source: '' }, address)).toThrow();
  const asn = buildAsnAnalysis(13335);
  expect(directoryEvidence(asn, 13335).info.org_name).toBe('Cloudflare, Inc.');
  expect(() => directoryEvidence(asn, 15169)).toThrow();
  expect(() => directoryEvidence({ ...asn, source: 'unexpected' }, 13335)).toThrow();
  expect(() => directoryEvidence({ ...asn, info: { ...asn.info, asn: 15169 } }, 13335)).toThrow();
  expect(directoryEvidence(buildAsnAnalysis(12345), 12345).status).toBe('no-result');
});

it('accounts for both missing selected observations, out-of-scope evidence and empty measurements', () => {
  const a = saved('a'),
    b = saved('b');
  for (const rec of [a, b]) {
    rec.observations.browser = { ...observation, value: {} };
    rec.scope = ['browser', 'http', 'network'];
    rec.observations.dns = { ...observation, status: 'unavailable', value: null };
    delete rec.observations.network;
  }
  expect(compareScans(a, b).map(row => [row.field, row.status])).toEqual([
    ['browser', 'missing'],
    ['http', 'unchanged'],
    ['network', 'missing'],
  ]);
  b.scope = ['browser', 'http'];
  expect(compareScans(a, b).find(row => row.field === 'network')).toMatchObject({
    reason: 'scope-mismatch',
    status: 'incomparable',
  });
  b.rulesVersion = 'observations-2';
  expect(compareScans(a, b).find(row => row.field === 'http')).toMatchObject({
    reason: 'rules-mismatch',
    status: 'incomparable',
  });
});

it('never credits provider evidence that contradicts the HTTP exit in its own saved check', () => {
  const a = saved('a'),
    b = saved('b');
  b.observations.network = { ...enrichment, value: { ...details, ip: other } };
  expect(compareScans(a, b)).toMatchObject([
    { field: 'http', status: 'unchanged' },
    { field: 'network', status: 'incomparable', reason: 'source-mismatch' },
  ]);
});

it('drops arbitrary metadata and measured values from summaries without altering saved evidence', () => {
  const a = saved('private-name');
  a.collectorVersion = address;
  a.rulesVersion = 'private-rules';
  a.scope.push('private-scope');
  a.observations['private-scope'] = observation;
  a.observations.http = { ...observation, source: 'private-source', limitation: 'private-detail' };
  const original = JSON.stringify(a);
  const out = createRecordExport(a);
  expect(out.redacted).toBe(true);
  expect(JSON.stringify(out)).not.toContain('private-');
  expect(JSON.stringify(out)).not.toContain(address);
  expect(JSON.stringify(a)).toBe(original);
  expect(() => createRecordExport(a, true, [])).toThrow();
  expect(() => createRecordExport(a, true, ['missing'])).toThrow();
  const selected = createRecordExport(a, true, ['http']);
  expect(Object.keys(selected.observations)).toEqual(['http']);
  expect(selected.observations.http).toEqual(a.observations.http);
});

it('selects an embedded save while keeping the baseline and never substitutes a deleted choice', () => {
  const records = [saved('new'), saved('previous'), saved('baseline')];
  const initial = { baseline: '', current: 'baseline' };
  expect(selectSavedPair(records, initial, 'new')).toEqual({ baseline: 'baseline', current: 'new' });
  const pair = { baseline: 'baseline', current: 'previous' };
  expect(selectSavedPair(records, pair, 'new')).toEqual({ baseline: 'baseline', current: 'new' });
  expect(selectSavedPair(records, pair)).toEqual(pair);
  expect(selectSavedPair([records[0], records[2]], pair)).toEqual({ baseline: 'baseline', current: '' });
});

it('uses only request metadata with a matching IP and known source', () => {
  const network = {
    source: 'Cloudflare request',
    ip: address,
    asn: 'AS64496',
    city: 'London',
    org: 'Example network',
    region: 'England',
    country: 'GB',
    timezone: 'Europe/London',
    latitude: 0,
    longitude: 0,
    postal: 'SW1A 1AA',
    colo: 'LHR',
    httpProtocol: 'HTTP/3',
    tlsVersion: 'TLSv1.3',
  };
  const a = exitEvidence({ ...reply, network });
  expect(a.network).toEqual(network);
  for (const patch of [{ source: 'unknown' }, { ip: other }, { ip: null }]) {
    expect(exitEvidence({ ...reply, network: { ...network, ...patch } })).toMatchObject({
      ip: address,
      network: undefined,
    });
  }
  for (const [key, invalid] of [
    ['city', 5],
    ['asn', 'AS-invalid'],
    ['org', ' '],
    ['region', {}],
    ['country', 'GBR'],
    ['timezone', false],
    ['latitude', 91],
    ['latitude', '0'],
    ['latitude', NaN],
    ['longitude', -181],
    ['longitude', Infinity],
    ['postal', ' '],
    ['postal', 1234],
    ['colo', 'LHR4'],
    ['httpProtocol', 'HTTP/99'],
    ['tlsVersion', 'TLSv9.9'],
  ] as const) {
    const checked = exitEvidence({ ...reply, network: { ...network, [key]: invalid } });
    expect(checked.network).not.toHaveProperty(key);
    expect(checked.network).toEqual(Object.fromEntries(Object.entries(network).filter(([name]) => name !== key)));
  }
  expect(() => exitEvidence({ ...reply, ip: { ...observation, observedAt: -1 } })).toThrow();
  expect(() => addressEvidence({ ...details, fetchedAt: 1e30 }, address)).toThrow();
  const city = exitEvidence({ ...reply, network: { ...network, city: 'York', asn: 'AS64497' } });
  expect(compareExits(a, city)).toBe('IP unchanged · Network changed · Location estimate changed');
  const v6 = exitEvidence({ ...reply, ip: { ...observation, value: '2001:db8::1' } });
  expect(compareExits(a, v6)).toBe('IP changed · IPv4 → IPv6');
  expect(compareExits(v6, exitEvidence({ ...reply, ip: { ...observation, value: '2001:0db8:0:0:0:0:0:1' } }))).toBe(
    'IP unchanged'
  );
});
