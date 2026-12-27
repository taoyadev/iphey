import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { buildAsnAnalysis } from '../../../../src/utils/asnAnalysis';
import { parseIP } from '../../../../src/utils/networkInput';
import { API_URL, SITE_NAME, SITE_URL } from '../site';
import { ASN_SEEDS } from '../seo-data';

const read = (path: string) => readFileSync(new URL('../../public/' + path, import.meta.url), 'utf8');
const spec = JSON.parse(read('openapi.json'));
const catalog = JSON.parse(read('.well-known/api-catalog')).linkset;

it('advertises the same identity, API origin and three read operations everywhere', () => {
  expect(read('llms.txt').split('\n')[0]).toBe('# ' + SITE_NAME);
  expect(read('llms.txt')).toContain('Cite');
  expect(spec.info.title).toBe(SITE_NAME);
  expect(spec.servers[0].url).toBe(API_URL);
  expect(catalog[0].item[0].href).toBe(API_URL);
  expect(catalog[1].anchor).toBe(API_URL);
  expect(catalog[1]['service-desc'][0].href).toBe(SITE_URL + '/openapi.json');
  expect(Object.keys(spec.paths).sort()).toEqual(['/api/ip/{ip}', '/api/v1/asn/{asn}', '/api/v2/connection']);
  for (const operation of Object.values(spec.paths)) expect(Object.keys(operation as object)).toEqual(['get']);
  expect(spec.paths['/api/v2/connection'].get.parameters).toBeUndefined();
  expect(spec.components.schemas.ObservedEnrichment.required.sort()).toEqual([
    'limitation',
    'observedAt',
    'source',
    'status',
    'value',
  ]);
});

it('keeps no-script network entries and the Markdown answer aligned with the Worker directory', () => {
  for (const number of ASN_SEEDS) expect(buildAsnAnalysis(number).status).toBe('success');
  const entry = buildAsnAnalysis(13335);
  for (const text of [
    entry.info.org_name,
    entry.info.country!,
    entry.info.network_type,
    entry.source,
    'sourceDate: null',
  ])
    expect(read('asn/13335.md')).toContain(text);
  expect(read('api-reference.md')).toContain(API_URL + '/api/v1/asn/13335');
  expect(buildAsnAnalysis(64496)).toMatchObject({ category: 'documentation', status: 'special-use', sourceDate: null });
  expect(buildAsnAnalysis(12345).status).toBe('no-result');
});

it('uses only special-use IP examples and distinguishes them from a successful provider lookup', () => {
  const op = spec.paths['/api/ip/{ip}'].get;
  for (const item of Object.values(op.parameters[0].examples) as { value: string }[]) {
    expect(parseIP(item.value)?.category).toBe('reserved');
  }
  expect(op.responses['422']).toBeDefined();
  expect(read('api-reference.md')).toContain('HTTP 422');
  expect(read('compare.md')).toContain('cannot retrieve your history');
  expect(read('docs.md')).toContain('assistant’s connection');
});
