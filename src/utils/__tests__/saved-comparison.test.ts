import { expect, it } from 'vitest';
import { savedScansSchema } from '../../schemas/scan';
import type { Observation, ScanRecord } from '../../types/scan';
import { compareScans } from '../compareScans';

function observed(value: unknown, source = 'This browser'): Observation {
  return { status: 'observed', value, source, observedAt: 1, limitation: '' };
}

function pair(probe: string, first: Observation, second: Observation, previous = '2.1.1') {
  const records = [first, second].map(
    (item, index): ScanRecord => ({
      schemaVersion: 2,
      collectorVersion: index ? '2.1.1' : previous,
      rulesVersion: 'observations-2',
      scanId: 'test-' + index,
      name: 'Check',
      startedAt: index + 1,
      completedAt: index + 2,
      subject: 'current-environment',
      scope: ['browser', probe],
      fingerprint: { userAgent: 'Example browser' },
      observations: { browser: observed({ screen: { width: 1024 } }), [probe]: item },
    })
  );
  const [before, after] = savedScansSchema.parse(JSON.parse(JSON.stringify(records)));
  return compareScans(before, after).filter(row => row.field === probe || row.field.startsWith(probe + '.'));
}

const permissions = (first: string) =>
  observed(
    ['geolocation', 'notifications', 'camera', 'microphone'].map((name, i) => ({
      name,
      state: i ? 'unavailable' : first,
    }))
  );

it('never treats four unreadable permission states as unchanged or a new reading as a change', () => {
  for (const current of ['unavailable', 'denied']) {
    const rows = pair('permissions', permissions('unavailable'), permissions(current));
    expect(rows.map(row => row.status)).toEqual(['missing', 'missing', 'missing', 'missing']);
  }
});

it('matches permissions by name and compares only readable states on both sides', () => {
  const a = observed([
    { name: 'camera', state: 'denied' },
    { name: 'microphone', state: 'prompt' },
  ]);
  const b = observed([
    { name: 'microphone', state: 'granted' },
    { name: 'camera', state: 'denied' },
    { name: 'geolocation', state: 'denied' },
  ]);
  expect(pair('permissions', a, b)).toMatchObject([
    { field: 'permissions.camera', status: 'unchanged' },
    { field: 'permissions.microphone', status: 'changed' },
    { field: 'permissions.geolocation', status: 'missing' },
  ]);
});

it('does not infer a permission from duplicates, empty or unknown states', () => {
  const camera = { name: 'camera', state: 'granted' };
  for (const value of [[camera, camera], [], [{ ...camera, state: 'unknown' }]]) {
    expect(pair('permissions', observed(value), observed([camera])).map(row => row.status)).toEqual(['missing']);
  }
  expect(pair('permissions', observed([]), observed([]))).toMatchObject([{ status: 'missing' }]);
});

const network = (source: string, label = source) => observed({ source, city: 'Example', fetchedAt: 1 }, label);

it('rejects blank, missing or contradictory provider evidence before comparing any metadata', () => {
  for (const [first, second] of [
    [network('ipinfo', ''), network('radar', '')],
    [network('ipinfo'), network('radar', 'ipinfo')],
    [network('radar', 'ipinfo'), network('ipinfo')],
    [network('ipinfo'), observed({ city: 'Example' }, 'ipinfo')],
    [network('ipinfo'), network('radar')],
  ]) {
    expect(pair('network', first, second)).toMatchObject([{ field: 'network', status: 'incomparable' }]);
  }
  expect(pair('network', network('ipinfo'), network('ipinfo'))).toMatchObject([
    { field: 'network.city', status: 'unchanged' },
  ]);
});

it('retains the method mismatch and the timed-out side, even with partial WebRTC data', () => {
  const done = observed([], 'ICE');
  for (const value of [null, [{ type: 'host' }]]) {
    const timeout: Observation = { ...observed(value, 'ICE'), status: 'timeout' };
    expect(pair('webrtc', done, timeout, '2.1.0')).toMatchObject([
      { status: 'incomparable', reason: 'collector-mismatch', after: 'timeout' },
    ]);
    expect(pair('webrtc', timeout, done, '2.1.0')).toMatchObject([
      { status: 'incomparable', reason: 'collector-mismatch', before: 'timeout' },
    ]);
    expect(pair('webrtc', done, timeout)).toMatchObject([{ status: 'missing' }]);
  }
});
