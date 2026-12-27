import { z } from 'zod';
import { connectionResponseSchema } from '../../../src/schemas/scan';
import { parseIP } from '../../../src/utils/networkInput';
import type { ConnectionObservation } from '../../../src/types/scan';

const enrichmentSchema = connectionResponseSchema.shape.enrichment;
const httpResponse = connectionResponseSchema.extend({ enrichment: z.unknown().optional() });

/** Keep the exit observed for this request even when its optional metadata cannot be used. */
export function connectionEvidence(input: unknown): ConnectionObservation {
  const response = httpResponse.safeParse(input);
  if (!response.success || !response.data.ip.source.trim()) throw new Error('The HTTP exit could not be verified.');
  const { ip } = response.data;
  const parsed = enrichmentSchema.safeParse(response.data.enrichment);
  const observed = parsed.success && parsed.data.status === 'observed' ? parsed.data : null;
  if (
    observed?.value &&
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
  const parsed = enrichmentSchema.shape.value.unwrap().safeParse(input);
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
