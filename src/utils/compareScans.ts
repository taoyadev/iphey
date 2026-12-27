import { parseIP } from './networkInput';
import { ipInsightSchema } from '../schemas/ipInsight';
import type { Observation, ScanRecord } from '../types/scan';
export interface ScanDifference {
  field: string;
  status: 'changed' | 'unchanged' | 'missing' | 'incomparable';
  reason?: 'collector-mismatch' | 'rules-mismatch' | 'scope-mismatch' | 'source-mismatch';
  before: unknown;
  after: unknown;
}
const volatile = new Set([
  'fetchedAt',
  'observedAt',
  'systemTime',
  'renderingTime',
  'requestId',
  'cacheStatus',
  'refreshFailed',
]);
function permissionFields(value: unknown): Record<string, unknown> {
  const fields = new Map<string, string | null>();
  if (Array.isArray(value)) {
    for (const item of value) {
      if (!item || typeof item.name !== 'string' || !item.name.trim()) continue;
      const field = 'permissions.' + item.name;
      const readable = ['granted', 'denied', 'prompt'].includes(item.state);
      // Duplicate entries do not establish a unique state for this permission.
      fields.set(field, readable && !fields.has(field) ? item.state : null);
    }
  }
  return Object.fromEntries(fields);
}

function hasProvider(observation: Observation, record: ScanRecord): boolean {
  const { value, source } = observation;
  const exit = record.observations.http;
  if (record.scope.includes('http')) {
    if (
      exit?.status !== 'observed' ||
      typeof exit.value !== 'string' ||
      !value ||
      typeof value !== 'object' ||
      !('ip' in value) ||
      typeof value.ip !== 'string'
    )
      return false;
    const address = parseIP(exit.value);
    if (!address || address.ip !== parseIP(value.ip)?.ip) return false;
  }
  return (
    ipInsightSchema.shape.source.safeParse(source).success &&
    typeof value === 'object' &&
    value !== null &&
    'source' in value &&
    value.source === source
  );
}

function flatten(value: unknown, prefix = ''): Record<string, unknown> {
  if (prefix === 'permissions') return permissionFields(value);
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return { [prefix]: value };
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => !volatile.has(key) && !(prefix === 'network' && key === 'source'))
      .flatMap(([key, child]) => Object.entries(flatten(child, prefix ? `${prefix}.${key}` : key)))
  );
}
export function compareScans(before: ScanRecord, after: ScanRecord): ScanDifference[] {
  const compatible =
    before.schemaVersion === after.schemaVersion &&
    before.collectorVersion === after.collectorVersion &&
    before.rulesVersion === after.rulesVersion &&
    before.subject === after.subject;
  const rows: ScanDifference[] = [];
  for (const key of new Set([...before.scope, ...after.scope])) {
    const a = before.observations[key],
      b = after.observations[key];
    if (!compatible || !before.scope.includes(key) || !after.scope.includes(key)) {
      rows.push({
        field: key,
        status: 'incomparable',
        reason:
          before.collectorVersion !== after.collectorVersion
            ? 'collector-mismatch'
            : before.rulesVersion !== after.rulesVersion
              ? 'rules-mismatch'
              : !before.scope.includes(key) || !after.scope.includes(key)
                ? 'scope-mismatch'
                : undefined,
        before: a?.status === 'timeout' ? a.status : a?.value,
        after: b?.status === 'timeout' ? b.status : b?.value,
      });
      continue;
    }
    if (a?.status !== 'observed' || b?.status !== 'observed') {
      rows.push({ field: key, status: 'missing', before: a?.status, after: b?.status });
      continue;
    }
    if (a.value == null || b.value == null) {
      rows.push({ field: key, status: 'missing', before: a.value, after: b.value });
      continue;
    }
    if (
      !a.source.trim() ||
      a.source !== b.source ||
      (key === 'network' && (!hasProvider(a, before) || !hasProvider(b, after)))
    ) {
      rows.push({ field: key, status: 'incomparable', reason: 'source-mismatch', before: a.value, after: b.value });
      continue;
    }
    const left = flatten(a.value, key),
      right = flatten(b.value, key);
    const fields = new Set([...Object.keys(left), ...Object.keys(right)]);
    if (!fields.size) fields.add(key);
    for (const field of fields)
      rows.push({
        field,
        status:
          left[field] == null || right[field] == null
            ? 'missing'
            : JSON.stringify(left[field]) === JSON.stringify(right[field])
              ? 'unchanged'
              : 'changed',
        before: left[field],
        after: right[field],
      });
  }
  return rows;
}
