'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { buildAsnAnalysis } from '../../../../src/utils/asnAnalysis';
import { parseIP, parseASN, asnCategory } from '../../../../src/utils/networkInput';
import type { NormalizedIpInsight } from '../../../../src/types/ip';
import { fetchWithApiFallback, describeApiFailure } from '@/lib/api';
import { addressEvidence, connectionEvidence, directoryEvidence } from '@/lib/lookup-evidence';
import { controlClass } from './CheckWorkspace';

type DirectoryEntry = ReturnType<typeof buildAsnAnalysis>['info'];

function NetworkEntry({ info }: { info: DirectoryEntry }) {
  return (
    <section className="space-y-3 rounded-2xl border border-white/10 bg-surface/60 p-5">
      <h2 className="text-2xl font-semibold text-white">{`AS${info.asn} · ${info.org_name}`}</h2>
      <p>{info.description}</p>
      <dl className="grid gap-4 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-slate-400">Registration country</dt>
          <dd>{info.country ?? 'Unknown'}</dd>
        </div>
        <div>
          <dt className="text-slate-400">Network type</dt>
          <dd>{info.network_type}</dd>
        </div>
        <div>
          <dt className="text-slate-400">Source</dt>
          <dd>iphey built-in directory</dd>
        </div>
      </dl>
      <p className="text-sm text-slate-300">
        Registration country describes the organization. It cannot locate a visitor or establish current routing.
      </p>
    </section>
  );
}

export default function LookupWorkspace({
  kind = 'ip',
  initialValue = '',
  directoryEntry,
}: {
  kind?: 'ip' | 'asn';
  initialValue?: string;
  directoryEntry?: DirectoryEntry;
}) {
  const [input, setInput] = useState(initialValue);
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [exitTime, setExitTime] = useState<number | null>(null);
  const evidence = useRef<HTMLDetailsElement>(null);
  const [message, setMessage] = useState('');
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => {
    setReady(true);
    const value = new URLSearchParams(window.location.search).get(kind);
    if (value) setInput(value.slice(0, 80));
    return () => controller.current?.abort();
  }, [kind]);
  function editInput(value: string) {
    controller.current?.abort();
    controller.current = null;
    setInput(value);
    setResult(null);
    setExitTime(null);
    setMessage('');
    setLoading(false);
  }
  async function copyResult() {
    if (!result) return;
    const active = controller.current;
    try {
      await navigator.clipboard.writeText(JSON.stringify(result, null, 2));
      if (active === controller.current)
        setMessage(kind === 'ip' ? 'Copied the result including the address.' : 'Copied the ASN result.');
    } catch {
      if (active !== controller.current) return;
      if (evidence.current) evidence.current.open = true;
      setMessage('Copy failed. Select the evidence text manually.');
    }
  }
  async function lookup(myIP = false) {
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    const retaining = !!result && myIP === (exitTime !== null);
    if (!retaining) {
      setResult(null);
      setExitTime(null);
    }
    let path = '';
    const parsed = kind === 'ip' ? parseIP(input) : null;
    const asn = kind === 'asn' ? parseASN(input) : null;
    if (!myIP) {
      if ((kind === 'ip' && !parsed) || (kind === 'asn' && asn === null)) {
        setMessage(
          kind === 'ip'
            ? 'Enter one valid IPv4 or IPv6 address, for example 192.0.2.1 or 2001:db8::1. URLs, CIDRs and batches are not supported.'
            : 'Enter an ASN such as AS13335 or 13335. Decimals, trailing text and reserved sentinel values are not accepted.'
        );
        setLoading(false);
        return;
      }
      if (parsed && parsed.category !== 'public') {
        setResult({ ip: parsed.ip, family: parsed.family, category: parsed.category });
        setMessage('Special-use address. Classified locally. No provider lookup was made.');
        setLoading(false);
        return;
      }
      if (asn !== null && asnCategory(asn) !== 'public') {
        setResult({
          asn,
          category: asnCategory(asn),
          status: 'special-use',
          source: 'IANA special-purpose ASN classification',
        });
        setMessage('Special-use ASN. Classified locally. No external query was made.');
        setLoading(false);
        return;
      }
      path = kind === 'ip' ? `/api/ip/${encodeURIComponent(parsed!.ip)}` : `/api/v1/asn/${asn}`;
    } else path = '/api/v2/connection';
    setLoading(true);
    setMessage(myIP ? 'Checking this browser’s HTTP exit…' : 'Looking up the supplied value…');
    try {
      const signal = AbortSignal.any([current.signal, AbortSignal.timeout(8000)]);
      const response = await fetchWithApiFallback(path, { signal, cache: 'no-store' });
      if (!response.ok) throw new Error(await describeApiFailure(response));
      const raw: unknown = await response.json();
      signal.throwIfAborted();
      if (controller.current !== current) return;
      let data: Record<string, unknown>;
      if (myIP) {
        const { ip, enrichment } = connectionEvidence(raw);
        setExitTime(ip.observedAt);
        data = enrichment.value
          ? { ...enrichment.value, ip: ip.value }
          : {
              ip: ip.value,
              observedAt: ip.observedAt,
              status: 'partial',
              source: ip.source,
              limitation: enrichment.limitation,
            };
      } else {
        data = kind === 'ip' ? addressEvidence(raw, parsed!.ip) : directoryEvidence(raw, asn!);
      }
      setResult(data);
      setMessage(
        data.status === 'no-result'
          ? 'This ASN is not in the built-in directory. No network profile is available.'
          : data.refreshFailed
            ? 'Refresh failed. Showing a bounded stale cached result at its original retrieval time.'
            : data.status === 'partial'
              ? 'Partial result: HTTP exit only.'
              : 'Lookup finished. Review source, time and missing fields.'
      );
    } catch (error) {
      if (controller.current === current)
        setMessage(
          (current.signal.aborted ? 'Lookup cancelled.' : error instanceof Error ? error.message : 'Lookup failed.') +
            (retaining ? ' Previous result retained. It has not been refreshed.' : ' No new result is available.')
        );
    } finally {
      if (controller.current === current) setLoading(false);
    }
  }
  const ip = result as Partial<NormalizedIpInsight> | null;
  const shareValue = result?.ip ?? result?.asn;
  const selectedEntry = !result && input === initialValue ? directoryEntry : undefined;
  const hint =
    kind === 'ip'
      ? 'Lookup IP sends the entered public address. Use my IP checks the exit of this browser’s request.'
      : 'Enter one ASN, such as AS13335. Lookup ASN searches the built-in directory.';
  return (
    <section className="space-y-6">
      <h1 className="text-4xl font-semibold">
        {kind === 'ip'
          ? 'Look up an IP address'
          : selectedEntry
            ? 'AS' + selectedEntry.asn + ' directory entry'
            : 'Look up an ASN'}
      </h1>
      <p className="text-slate-300">
        {kind === 'ip'
          ? 'Look up one address you have permission to check. Public addresses may be sent to an IP data provider. Special-use addresses are classified in this browser.'
          : 'Search the built-in ASN directory. Registration country, IP location and network coverage are separate facts.'}
      </p>
      {selectedEntry && <NetworkEntry info={selectedEntry} />}
      <noscript>
        <p>
          Interactive lookup needs JavaScript.{' '}
          {directoryEntry ? (
            <>For other networks, </>
          ) : (
            <>
              <Link prefetch={false} className="text-accent underline" href="/asn/13335">
                Read the AS13335 entry
              </Link>{' '}
              or{' '}
            </>
          )}
          <Link prefetch={false} className="text-accent underline" href="/api-reference">
            use the read API
          </Link>
          .
        </p>
      </noscript>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={e => {
          e.preventDefault();
          void lookup();
        }}
      >
        <label className="min-w-0 flex-1 space-y-2">
          <span>{kind === 'ip' ? 'IPv4 or IPv6 address' : 'ASN'}</span>
          <input
            className={`${controlClass} block w-full`}
            value={input}
            maxLength={80}
            autoComplete="off"
            spellCheck={false}
            placeholder={kind === 'ip' ? '192.0.2.1 or 2001:db8::1' : 'AS13335'}
            onChange={e => editInput(e.target.value)}
          />
        </label>
        <button className={controlClass} disabled={!ready || loading} type="submit">
          {loading ? 'Looking up…' : kind === 'ip' ? 'Lookup IP' : 'Lookup ASN'}
        </button>
        {kind === 'ip' && (
          <button className={controlClass} disabled={!ready || loading} type="button" onClick={() => void lookup(true)}>
            Use my IP
          </button>
        )}
        {loading && (
          <button type="button" className={controlClass} onClick={() => controller.current?.abort()}>
            Cancel
          </button>
        )}
      </form>
      <p role="status" aria-live="polite">
        {message || hint}
      </p>
      {!result && !loading && !directoryEntry && (
        <p className="text-sm text-slate-300">
          {kind === 'ip' ? (
            <>
              Try{' '}
              <button
                type="button"
                disabled={!ready}
                className="text-accent underline"
                onClick={() => {
                  editInput('192.0.2.1');
                  setMessage('Choose Lookup IP to classify this documentation address locally.');
                }}
              >
                192.0.2.1
              </button>{' '}
              to see a local classification. The example fills the field only.
            </>
          ) : (
            <Link className="text-accent underline" href="/asn/13335">
              Read the AS13335 directory entry without a request to the API
            </Link>
          )}
        </p>
      )}
      {result && (
        <div className="space-y-5 rounded-2xl border border-white/10 bg-surface/60 p-5">
          <p className="text-sm text-accent">
            {exitTime !== null
              ? 'This browser’s HTTP exit · Observed ' + new Date(exitTime).toLocaleString()
              : kind === 'ip'
                ? 'Address you entered'
                : 'ASN you entered'}
          </p>
          {kind === 'asn' && result.status === 'success' && result.info ? (
            <NetworkEntry info={result.info as DirectoryEntry} />
          ) : (
            <h2 className="break-all text-2xl font-semibold">
              {kind === 'asn' && 'AS'}
              {String(shareValue ?? 'Query result')}
            </h2>
          )}
          {result.category && result.category !== 'public' ? (
            <p>Local classification · {String(result.category)}</p>
          ) : null}
          {kind === 'ip' && !result.category && (
            <dl className="grid gap-4 sm:grid-cols-2">
              {Object.entries({
                'Address family': parseIP(String(result.ip))?.family,
                Organization: ip?.org,
                ASN: ip?.asn,
                Country: ip?.country,
                Region: ip?.region,
                City: ip?.city,
                Timezone: ip?.timezone,
                Source: result.source,
                'Retrieved at': ip?.fetchedAt ? new Date(ip.fetchedAt).toLocaleString() : undefined,
                'Cache state': ip?.cacheStatus,
                'Provider observation date': 'Not provided',
                'Provider risk score': ip?.riskScore,
              }).map(([label, value]) => (
                <div key={label}>
                  <dt className="text-sm text-slate-400">{label}</dt>
                  <dd className="break-words">
                    {typeof value === 'string' || typeof value === 'number' ? value : 'Not provided'}
                  </dd>
                </div>
              ))}
            </dl>
          )}
          <p className="text-sm text-slate-400">
            {kind === 'ip'
              ? 'Geolocation is an estimate, not a precise physical location. VPN, proxy, Tor and hosting classifications do not by themselves indicate malicious activity. Provider scores are not calibrated across sources. Missing fields remain unknown.'
              : 'Directory entries are editorial reference material; a source observation date and complete routing prefixes are not provided. Examples do not enumerate all network assets.'}
          </p>
          <details ref={evidence}>
            <summary className="min-h-11 cursor-pointer py-2">All returned evidence</summary>
            <pre className="max-h-96 overflow-auto whitespace-pre-wrap break-all text-sm">
              {JSON.stringify(result, null, 2)}
            </pre>
          </details>
          {kind === 'ip' && ip?.asn && (
            <Link prefetch={false} className="text-accent underline" href={`/asn?asn=${encodeURIComponent(ip.asn)}`}>
              Look up {ip.asn}
            </Link>
          )}
          <div className="flex flex-wrap gap-3">
            {(typeof shareValue === 'string' || typeof shareValue === 'number') && (
              <a className={controlClass} href={`/${kind}?${kind}=${encodeURIComponent(String(shareValue))}`}>
                Open a link containing this {kind === 'ip' ? 'address' : 'ASN'}
              </a>
            )}
            <button className={controlClass} disabled={loading} onClick={copyResult}>
              {kind === 'ip' ? 'Copy result (includes IP)' : 'Copy ASN result'}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
