'use client';

import Link from 'next/link';
import { ScanLine } from 'lucide-react';
import { CheckPlan } from '@/components/home/CheckPlan';
import { SITE_NAME } from '@/lib/site';
import { cn } from '@/lib/utils';
import dynamic from 'next/dynamic';
const ExplainObservation = dynamic(() => import('./ExplainObservation'), {
  loading: () => <p>Loading optional explanation controls…</p>,
});
import { useEffect, useRef, useState } from 'react';
import type { ScanRecord, IceCandidateObservation } from '../../../../src/types/scan';
import type { NormalizedIpInsight } from '../../../../src/types/ip';
import type { ScanPreset } from '@/lib/scan';
import { probeLabels } from '@/lib/probe-labels';
const MonitorWorkspace = dynamic(() => import('./MonitorWorkspace'));
const CanvasSample = dynamic(() => import('./CanvasSample'));

export const controlClass =
  'min-h-11 rounded-xl border border-white/20 bg-surface px-4 py-2 text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent disabled:opacity-50';
const titles: Partial<Record<ScanPreset, string>> = {
  vpn: 'Check your connection for leaks',
  canvas: 'Run a Canvas test',
  webgl: 'Inspect WebGL',
  audio: 'Run an Audio test',
  fonts: 'Check font exposure',
  webrtc: 'Run a WebRTC test',
};

const observedCount = (record: ScanRecord) =>
  record.scope.filter(key => record.observations[key]?.status === 'observed' && record.observations[key].value != null).length;

export default function CheckWorkspace({
  initialPreset = 'environment',
  fixed = false,
  embedded = false,
  onSaved,
}: {
  initialPreset?: ScanPreset;
  fixed?: boolean;
  embedded?: boolean;
  onSaved?: (id: string) => void;
}) {
  const isHome = !fixed && !embedded && initialPreset === 'environment';
  const Heading = embedded || isHome ? 'h2' : 'h1';
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(true);
  }, []);
  const [preset, setPreset] = useState<ScanPreset>(initialPreset);
  const [activeProbes, setActiveProbes] = useState(false);
  const [record, setRecord] = useState<ScanRecord | null>(null);
  const [previous, setPrevious] = useState<ScanRecord | null>(null);
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState('No check has run yet.');
  const [name, setName] = useState('');
  const [technicalExport, setTechnicalExport] = useState(false);
  const [exportFields, setExportFields] = useState<string[]>([]);
  const [monitorVisible, setMonitorVisible] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const start = async (retryPreset?: ScanPreset) => {
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    const last = record?.completedAt ? record : previous;
    setPrevious(last);
    setTechnicalExport(false);
    setExportFields([]);
    setName('');
    setRunning(true);
    setMessage('Checking… browser results appear first.');
    try {
      const { runScan } = await import('@/lib/scan');
      current.signal.throwIfAborted();
      const result = await runScan(retryPreset ?? preset, retryPreset ? false : activeProbes, current.signal, value => {
        if (controller.current === current) setRecord(value);
      });
      if (controller.current !== current) return;
      const incomplete = result.scope.length - observedCount(result);
      setMessage(
        incomplete
          ? `Check finished with ${incomplete} unavailable or incomplete items. No all-clear conclusion is possible.`
          : 'Selected checks completed. Review the evidence and limitations below.'
      );
    } catch {
      if (controller.current !== current) return;
      setRecord(last);
      setMessage(
        current.signal.aborted
          ? 'Check cancelled. Previous completed results are retained.'
          : 'This check failed. Previous completed results are retained; retry to collect new evidence.'
      );
    } finally {
      if (controller.current === current) setRunning(false);
    }
  };
  const network = record?.observations.network?.value as NormalizedIpInsight | null | undefined;
  const http = record?.observations.http?.value;
  const candidates = record?.observations.webrtc?.status === 'observed'
    ? record.observations.webrtc.value as IceCandidateObservation[] | null : null;
  const differentExits = candidates?.filter(
    c => c.addressKind === 'public' && typeof http === 'string' && c.address !== http
  );
  const observed = record ? observedCount(record) : 0;
  const all = record?.scope.length ?? 0;
  const planning = isHome && !record && !running;
  const selectPreset = (value: ScanPreset) => {
    setPreset(value);
    setActiveProbes(false);
  };
  return (
    <section id={isHome ? undefined : 'interactive-analysis'} className="space-y-6 scroll-mt-28">
      <div className={cn('grid gap-6 lg:grid-cols-[1.1fr,1fr]', isHome && 'items-start lg:gap-12 xl:gap-16')}>
        <div className={isHome ? 'min-w-0 space-y-4' : 'space-y-5'}>
          {!isHome && <p className="text-sm font-medium text-accent">{SITE_NAME} · Browser and network tools</p>}
          <Heading className={cn('text-3xl font-semibold tracking-tight text-white md:text-5xl', isHome && 'text-balance text-2xl leading-tight md:text-3xl')}>
            {titles[initialPreset] ?? 'Check your browser and connection'}
          </Heading>
          <p className="max-w-xl leading-6 text-slate-300">
            {isHome ? 'Browser details stay in this tab. Our server sees your public IP and may use a provider to look up network details.' :
              'Choose Run check to see what this browser reports. Connection checks contact our server and may use IP data providers. Browser measurements stay in this tab unless you save or export them.'}
          </p>
          {isHome && (
            <fieldset className="min-w-0 pt-1" disabled={!ready || running}>
              <legend className="mb-1 text-sm font-medium text-slate-200">Check type</legend>
              <div className="grid grid-cols-3 gap-1 rounded-xl border border-white/15 bg-surface p-1">
                {([
                  ['environment', 'Browser & IP'],
                  ['vpn', 'VPN / proxy'],
                  ['compatibility', 'Compatibility'],
                ] as const).map(([value, label]) => (
                  <label key={value} className="flex min-w-0">
                    <input
                      className="peer sr-only"
                      type="radio"
                      name="check-type"
                      value={value}
                      checked={preset === value}
                      onChange={() => selectPreset(value)}
                    />
                    <span className="flex min-h-11 w-full cursor-pointer items-center justify-center rounded-lg px-1 text-center text-xs font-medium text-slate-300 hover:text-white peer-checked:bg-accent/10 peer-checked:text-accent peer-checked:ring-1 peer-checked:ring-inset peer-checked:ring-accent/50 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-accent peer-disabled:cursor-default sm:text-sm">
                      {label}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {!fixed && !isHome && (
            <label className="block space-y-2">
              <span>What would you like to check?</span>
              <select
                className={`${controlClass} block w-full`}
                value={preset}
                disabled={!ready || running}
                onChange={e => selectPreset(e.target.value as ScanPreset)}
              >
                <option value="environment">Current environment</option>
                <option value="vpn">VPN / proxy changes</option>
                <option value="compatibility">Website compatibility</option>
              </select>
            </label>
          )}
          {(preset === 'environment' || preset === 'vpn') && (
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
              <input
                className="h-4 w-4 shrink-0 accent-accent"
                type="checkbox"
                checked={activeProbes}
                disabled={!ready || running}
                onChange={e => setActiveProbes(e.target.checked)}
              />
              {preset === 'vpn'
                ? 'Include active WebRTC / STUN test'
                : 'Include Canvas, WebGL, audio and font checks'}
            </label>
          )}
          {(preset === 'webrtc' || preset === 'vpn') && (
            <p className="text-sm text-slate-300">
              Active WebRTC contacts Google STUN and shares your network address. No camera or microphone is requested.
            </p>
          )}
          <noscript>
            <p>Interactive checks need JavaScript. You can still read the <Link prefetch={false} className="text-accent underline" href="/docs">guide</Link> or the <Link prefetch={false} className="text-accent underline" href="/asn/13335">AS13335 directory entry</Link>.</p>
          </noscript>
          <div className="flex flex-wrap gap-3">
            <button
              className={cn(controlClass, 'bg-accent text-slate-950 font-semibold', isHome && 'inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-6 hover:brightness-110', planning && 'w-full')}
              disabled={!ready || running}
              onClick={() => void start()}
            >
              {isHome && <ScanLine className="h-5 w-5" aria-hidden="true" />}
              {running ? 'Checking…' : record ? 'Run check again' : 'Run check'}
            </button>
            {running && (
              <button className={controlClass} onClick={() => controller.current?.abort()}>
                Cancel
              </button>
            )}
            {!planning && <Link className={controlClass} href="/compare">Compare records</Link>}
          </div>
          <details className="text-sm text-slate-300">
            <summary className="min-h-11 cursor-pointer py-3">Scope and data handling</summary>
            <p className="text-sm leading-6 text-slate-400">
              Browser measurements stay in this tab unless you save or export. Connection checks contact our Worker and
              IP data providers.{' '}
              {preset === 'webrtc' || preset === 'vpn'
                ? 'The active WebRTC test contacts Google STUN (stun.l.google.com:19302), which receives your network address. No camera or microphone permission is requested.'
                : 'No precise location or AI request is made.'}{' '}
              <Link href="/privacy" className="text-accent underline">
                Data details
              </Link>
            </p>
          </details>
        </div>
        <div className={cn('min-w-0 rounded-2xl border border-white/10 p-5', planning ? 'bg-slate-900/60 sm:px-6' : 'space-y-4 bg-surface/70')} aria-busy={running}>
          <h2 className="text-xl font-semibold">{planning ? 'What this check covers' : 'Current check'}</h2>
          {planning && <CheckPlan preset={preset} active={activeProbes} />}
          <p role="status" aria-live="polite" className={planning ? 'border-t border-white/10 pt-4 text-sm text-slate-400' : undefined}>
            {message}
          </p>
          {record && (
            <>
              <p>
                {observed} observed · {all - observed} incomplete / unavailable among selected checks
              </p>
              <p className="break-all">HTTP exit: {typeof http === 'string' ? http : 'Not observed'}</p>
              <p>
                ASN: {network?.asn ?? 'Not observed'} · {network?.org ?? 'Organization unavailable'}
              </p>
              <p className="text-sm text-slate-400">
                Started {new Date(record.startedAt).toLocaleString()} ·{' '}
                {record.completedAt ? 'Finished' : 'In progress'}
              </p>
            </>
          )}
          {network?.cacheStatus === 'stale' && (
            <p className="text-amber-200">
              IP metadata refresh failed. These cached values retain their original retrieval time.
            </p>
          )}
          {network?.timezone && record?.fingerprint.timezone !== network.timezone && (
            <p className="text-amber-200">
              Timezone difference: browser {record?.fingerprint.timezone}; IP database {network.timezone}. VPN use,
              travel or database error can explain this. Compare after changing one setting.
            </p>
          )}
          {!!differentExits?.length && (
            <p className="text-amber-200">
              WebRTC observed a different public address from this HTTP request. Review candidate types below; this
              difference alone does not identify a leak.
            </p>
          )}
          {preset === 'vpn' && (
            <p className="text-sm text-slate-300">
              Save a baseline, switch your VPN, then run the same scope again. DNS and independent IPv4/IPv6 checks are
              not provided.
            </p>
          )}
        </div>
      </div>
      {record && (
        <>
          <div className="space-y-3">
            <h2 className="text-2xl font-semibold">Observed evidence</h2>
            {Object.entries(record.observations).map(([key, item]) => (
              <details key={key} className="rounded-xl border border-white/10 p-4">
                <summary className="min-h-11 cursor-pointer py-2 font-medium">
                  {probeLabels[key] ?? key} <span className="ml-2 text-sm text-accent">{item.status}</span>
                </summary>
                <div className="space-y-3 pt-3">
                  <p className="text-sm text-slate-400">
                    Source: {item.source} · {new Date(item.observedAt).toLocaleString()}
                  </p>
                  {key === 'canvas' && item.status === 'observed' && <CanvasSample />}
                  {item.requestId && <p className="break-all text-xs text-slate-400">Request ID: {item.requestId}</p>}
                  <pre className="max-h-80 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-black/20 p-3 text-sm">
                    {item.value === null ? 'No measurement available' : JSON.stringify(item.value, null, 2)}
                  </pre>
                  <p className="text-sm text-slate-300">{item.limitation}</p>
                  <p className="text-sm">
                    Next: save this result, change one setting, and repeat the same scope.{' '}
                    <Link className="text-accent underline" href="/docs#incomplete">
                      Understand incomplete checks
                    </Link>
                  </p>
                  {item.status !== 'observed' &&
                    ['http', 'network', 'canvas', 'webgl', 'audio', 'fonts', 'webrtc'].includes(key) && (
                      <button
                        className={controlClass}
                        disabled={!ready || running}
                        onClick={() =>
                          void start(key === 'http' || key === 'network' ? 'environment' : (key as ScanPreset))
                        }
                      >
                        Retry this check as a separate measurement
                      </button>
                    )}
                  <ExplainObservation
                    key={`${record.scanId}-${key}`}
                    label={probeLabels[key] ?? key}
                    observation={item}
                  />
                </div>
              </details>
            ))}
          </div>
          {!!record.completedAt && !running && (
            <div className="space-y-3 border-t border-white/10 pt-5">
              <label className="block">
                Record name
                <input
                  className={`${controlClass} mt-2 block w-full max-w-md`}
                  maxLength={80}
                  value={name}
                  placeholder="VPN off / VPN on"
                  onChange={e => setName(e.target.value)}
                />
              </label>
              <div className="flex flex-wrap gap-3">
                <button
                  className={controlClass}
                  onClick={async () => {
                    try {
                      const { saveRecord } = await import('@/lib/records');
                      saveRecord({ ...record, name: name.trim() || record.name });
                      onSaved?.(record.scanId);
                      setMessage(embedded ? 'Saved on this device. Review the selection above.' : 'Saved on this device. Open Compare to select the baseline.');
                    } catch {
                      setMessage(
                        'Could not save on this device. Storage may be blocked or full. Your result remains here; export it before leaving.'
                      );
                    }
                  }}
                >
                  Save on this device
                </button>
                <button
                  className={controlClass}
                  disabled={technicalExport && !exportFields.length}
                  onClick={async () => {
                    try {
                      const { exportRecord } = await import('@/lib/records');
                      exportRecord(record, technicalExport, exportFields);
                      setMessage('Export prepared.');
                    } catch {
                      setMessage('Export failed. Your result remains available in this tab.');
                    }
                  }}
                >
                  Export {technicalExport ? 'technical data' : 'redacted summary'}
                </button>
              </div>
              <label className="flex min-h-11 items-center gap-3 text-sm">
                <input type="checkbox" checked={technicalExport} onChange={e => setTechnicalExport(e.target.checked)} />
                Include measured values, full IP and fingerprint identifiers in technical export
              </label>
              {technicalExport && (
                <fieldset className="space-y-2">
                  <legend>Select at least one check to include</legend>
                  {record.scope.filter(key => Object.hasOwn(record.observations, key)).map(key => (
                    <label key={key} className="flex min-h-11 items-center gap-3">
                      <input
                        type="checkbox"
                        checked={exportFields.includes(key)}
                        onChange={event =>
                          setExportFields(fields =>
                            event.target.checked ? [...fields, key] : fields.filter(field => field !== key)
                          )
                        }
                      />
                      {probeLabels[key] ?? key}
                    </label>
                  ))}
                </fieldset>
              )}
            </div>
          )}
        </>
      )}
      {!fixed && (
        <details
          className="border-t border-white/10 pt-4"
          onToggle={event => setMonitorVisible(event.currentTarget.open)}
        >
          <summary className="min-h-11 cursor-pointer">Advanced: repeat basic checks</summary>
          {monitorVisible && <MonitorWorkspace onSaved={onSaved} />}
        </details>
      )}
      {previous && previous.scanId !== record?.scanId && (
        <details className="border-t border-white/10 pt-4">
          <summary>Previous completed result · {new Date(previous.completedAt).toLocaleString()}</summary>
          <p className="mt-2 text-sm">Retained separately from this check. It has not been refreshed.</p>
          <button
            className={controlClass}
            onClick={async () => {
              try {
                const { exportRecord } = await import('@/lib/records');
                exportRecord(previous);
              } catch {
                setMessage('Export failed. Your previous result remains in this tab.');
              }
            }}
          >
            Export previous redacted summary
          </button>
        </details>
      )}
    </section>
  );
}
