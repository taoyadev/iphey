import { z } from 'zod';
import { connectionResponseSchema } from '../../../src/schemas/scan';
import { parseIP } from '../../../src/utils/networkInput';
import type { ConnectionObservation } from '../../../src/types/scan';

const time = z.number().int().positive().max(8640000000000000);
const enrichmentSchema = connectionResponseSchema.shape.enrichment;
const provider = enrichmentSchema.shape.value.unwrap().extend({ fetchedAt: time });
const httpResponse = connectionResponseSchema.extend({ enrichment: z.unknown().optional() });

/** Keep the exit observed for this request even when its optional metadata cannot be used. */
export function connectionEvidence(input: unknown): ConnectionObservation {
  const response = httpResponse.safeParse(input);
  if (!response.success || !time.safeParse(response.data.ip.observedAt).success || !response.data.ip.source.trim())
    throw new Error('The HTTP exit could not be verified.');
  const { ip } = response.data;
  const parsed = enrichmentSchema.safeParse(response.data.enrichment);
  const observed = parsed.success && parsed.data.status === 'observed' ? parsed.data : null;
  if (
    observed?.value &&
    time.safeParse(observed.value.fetchedAt).success &&
    observed.source === observed.value.source &&
    parseIP(observed.value.ip)?.ip === parseIP(ip.value)?.ip
  ) {
    return { ...response.data, enrichment: observed };
  }
  return {
    ...response.data,
    enrichment: {
      status: parsed.success && parsed.data.status !== 'observed' ? parsed.data.status : 'unavailable',
      source: 'IP providers',
      value: null,
      observedAt: ip.observedAt,
      limitation: 'No verified provider data for this HTTP exit. Location and risk remain unknown.',
    },
  };
}

export function addressEvidence(input: unknown, address: string) {
  const parsed = provider.safeParse(input);
  const requested = parseIP(address);
  if (!requested || !parsed.success || parseIP(parsed.data.ip)?.ip !== requested.ip) {
    throw new Error('The provider response could not be verified for the requested address.');
  }
  return parsed.data;
}

const directoryResponse = z.object({
  asn: z.number(),
  status: z.enum(['success', 'no-result']),
  category: z.literal('public'),
  source: z.literal('built-in-directory'),
  sourceDate: z.null(),
  timestamp: z.string(),
  info: z.object({
    asn: z.number(),
    name: z.string(),
    org_name: z.string().trim().min(1),
    country: z.string().optional(),
    description: z.string(),
    network_type: z.string(),
  }),
});

export function directoryEvidence(input: unknown, asn: number) {
  const result = directoryResponse.safeParse(input);
  if (!result.success || result.data.asn !== asn || result.data.info.asn !== asn) {
    throw new Error('The directory response could not be verified for the requested ASN.');
  }
  return result.data;
}

const field = z.string().trim().min(1).max(512).optional().catch(undefined);
const requestNetwork = z
  .object({
    source: z.literal('Cloudflare request'),
    ip: z.string(),
    org: field,
    asn: z.string().regex(/^AS[0-9]+$/).optional().catch(undefined),
    city: field,
    region: field,
    country: z.string().regex(/^[A-Z]{2}$/).optional().catch(undefined),
    timezone: field,
    latitude: z.number().finite().min(-90).max(90).optional().catch(undefined),
    longitude: z.number().finite().min(-180).max(180).optional().catch(undefined),
    postal: z.string().trim().min(1).max(512).regex(/^[^\p{Cc}]+$/u).optional().catch(undefined),
    colo: z.string().regex(/^[A-Z]{3}$/).optional().catch(undefined),
    httpProtocol: z.string().regex(/^HTTP\/(?:1\.[01]|2|3)$/).optional().catch(undefined),
    tlsVersion: z.string().regex(/^TLSv1(?:\.[0-3])?$/).optional().catch(undefined),
  })
  .transform(value => Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined)) as typeof value);

export function exitEvidence(input: unknown) {
  const { ip } = connectionEvidence(input);
  const parsed = parseIP(ip.value!);
  if (!parsed || ip.source !== 'HTTP request at Cloudflare') throw new Error('Unknown HTTP source.');
  const meta = requestNetwork.safeParse((input as { network?: unknown }).network);
  const network = meta.success && parseIP(meta.data.ip)?.ip === parsed.ip ? meta.data : undefined;
  return { ...parsed, observedAt: ip.observedAt, network };
}

export type Exit = ReturnType<typeof exitEvidence>;

export function compareExits(previous: Exit, current: Exit) {
  const a = previous.network;
  const b = current.network;
  const changes: string[] = [];
  if (previous.family !== current.family) changes.push(`IPv${previous.family} → IPv${current.family}`);
  if (a && b) {
    const differs = (key: keyof typeof a) => a[key] && b[key] && a[key] !== b[key];
    if (differs('org') || differs('asn')) changes.push('Network changed');
    if (differs('city') || differs('region') || differs('country') || differs('timezone'))
      changes.push('Location estimate changed');
  }
  return [previous.ip === current.ip ? 'IP unchanged' : 'IP changed', ...changes].join(' · ');
}
