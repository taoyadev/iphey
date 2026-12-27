import { savedScanSchema, savedScansSchema, legacyRecordsSchema } from '../../../src/schemas/scan';
import { probeLabels } from './probe-labels';
import type { ScanRecord } from '../../../src/types/scan';
export const RECORD_KEY = 'iphey-scans-v2';
export const MAX_RECORD_CHARS = 2000000;
const readBounded = (key: string) => {
  const raw = localStorage.getItem(key);
  if (raw && raw.length > MAX_RECORD_CHARS)
    throw new Error('Saved records exceed the supported size. Existing data has not been overwritten.');
  return raw ? (JSON.parse(raw) as unknown) : [];
};
export function readRecords(): ScanRecord[] {
  const parsed = readBounded(RECORD_KEY);
  if (!savedScansSchema.safeParse(parsed).success)
    throw new Error('Saved records could not be read. They have not been overwritten.');
  return parsed as ScanRecord[];
}
export function selectSavedPair(
  records: ScanRecord[],
  previous: { baseline: string; current: string },
  savedId?: string
) {
  const ids = records.map(item => item.scanId);
  if (savedId && ids.includes(savedId)) {
    const baseline = [previous.baseline, previous.current, ...ids].find(id => id !== savedId && ids.includes(id));
    return { baseline: baseline ?? '', current: savedId };
  }
  if (!previous.baseline && !previous.current) return { baseline: ids[1] ?? '', current: ids[0] ?? '' };
  // A deleted selection must not silently turn into a different pair.
  return {
    baseline: ids.includes(previous.baseline) ? previous.baseline : '',
    current: ids.includes(previous.current) ? previous.current : '',
  };
}

export function readLegacyRecords(): Array<{ id: string; timestamp: number; [key: string]: unknown }> {
  const parsed = legacyRecordsSchema.safeParse(readBounded('iphey-history'));
  if (!parsed.success) throw new Error('Legacy records could not be read. They have not been changed.');
  return parsed.data;
}
function writeRecords(records: ScanRecord[]) {
  const encoded = JSON.stringify(records);
  if (encoded.length > MAX_RECORD_CHARS)
    throw new Error('Saved records would exceed the supported size. Export or delete a record before saving.');
  if (!savedScansSchema.safeParse(JSON.parse(encoded)).success)
    throw new Error('This record is incomplete or invalid and was not saved.');
  localStorage.setItem(RECORD_KEY, encoded);
  return records;
}
export function saveRecord(record: ScanRecord) {
  if (!savedScanSchema.safeParse(record).success) throw new Error('Wait for a valid, completed scan before saving.');
  const records = readRecords();
  const updated = [record, ...records.filter(r => r.scanId !== record.scanId)];
  if (updated.length > 50) throw new Error('50 records are already saved. Delete a record before saving another.');
  return writeRecords(updated);
}
export function deleteRecord(scanId: string) {
  return writeRecords(readRecords().filter(record => record.scanId !== scanId));
}
export function clearRecords() {
  for (const key of [RECORD_KEY, 'iphey-history', 'iphey-last-history-save', 'iphey-last-remediation'])
    localStorage.removeItem(key);
}
const publicSources = new Set([
  'This browser',
  'HTTP request at Cloudflare',
  'IP providers',
  'ipinfo',
  'ipbot',
  'radar',
  'IPhey Worker',
  'IPhey',
  'Browser ICE gathering via stun.l.google.com:19302',
]);

export function createRecordExport(record: ScanRecord, includeValues = false, selectedFields: string[] = []) {
  const fields = Object.entries(record.observations).filter(([key]) =>
    includeValues ? selectedFields.includes(key) && record.scope.includes(key) : Object.hasOwn(probeLabels, key)
  );
  if (includeValues && !fields.length) throw new Error('Select at least one check for technical export.');
  return {
    schemaVersion: record.schemaVersion,
    collectorVersion:
      includeValues || /^\d{1,3}(?:\.\d{1,3}\.\d{1,3})?$/.test(record.collectorVersion)
        ? record.collectorVersion
        : 'redacted',
    rulesVersion:
      includeValues || /^observations-\d{1,3}$/.test(record.rulesVersion) ? record.rulesVersion : 'redacted',
    startedAt: record.startedAt,
    completedAt: record.completedAt,
    scope: record.scope.filter(key =>
      includeValues ? fields.some(([field]) => key === field) : Object.hasOwn(probeLabels, key)
    ),
    redacted: !includeValues,
    observations: Object.fromEntries(
      fields.map(([key, item]) => [
        key,
        includeValues
          ? item
          : {
              status: item.status,
              source: publicSources.has(item.source) ? item.source : 'Redacted',
              observedAt: item.observedAt,
              limitation: 'Free-text details are omitted from the summary.',
            },
      ])
    ),
  };
}

export function exportRecord(record: ScanRecord, includeValues = false, selectedFields: string[] = []) {
  const output = createRecordExport(record, includeValues, selectedFields);
  const url = URL.createObjectURL(new Blob([JSON.stringify(output, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `iphey-${record.startedAt}${includeValues ? '-technical' : '-redacted'}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
