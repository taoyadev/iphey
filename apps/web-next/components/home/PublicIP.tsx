'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Copy, Eye, EyeOff, LoaderCircle, LockKeyhole, RefreshCw } from 'lucide-react';
import { buildApiUrl } from '@/lib/api';
import { type Exit, exitEvidence, compareExits, connectionEvidence } from '@/lib/lookup-evidence';
import type { NormalizedIpInsight } from '../../../../src/types/ip';
import { parseIP } from '../../../../src/utils/networkInput';
import { NetworkFacts, ProviderFacts } from '../check/NetworkFacts';
import { NetworkOrbit } from './NetworkOrbit';

const button =
  'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-2 text-[13px] sm:gap-2 sm:px-3 sm:text-sm font-semibold focus-visible:outline focus-visible:outline-offset-4 focus-visible:outline-accent disabled:opacity-60';
const primary = button + ' bg-accent text-slate-950 hover:brightness-110';
const secondary = button + ' border border-white/20 hover:bg-white/5';
const stamp = (exit: Exit) => new Date(exit.observedAt).toLocaleString();

export default function PublicIP() {
  const [ready, setReady] = useState(false);
  const [current, setCurrent] = useState<Exit>();
  const [previous, setPrevious] = useState<Exit>();
  const [details, setDetails] = useState<NormalizedIpInsight>();
  const [hidden, setHidden] = useState(false);
  const [copied, setCopied] = useState<'ok' | 'manual'>();
  const [busy, setBusy] = useState<'ip' | 'details'>();
  const [error, setError] = useState('');
  const [stale, setStale] = useState(false);
  const request = useRef<AbortController | null>(null);
  const copyVersion = useRef(0);
  useEffect(() => {
    setReady(true);
    return () => {
      request.current?.abort();
    };
  }, []);

  async function read(mode: 'ip' | 'details') {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    copyVersion.current++;
    setCopied(undefined);
    setBusy(mode);
    setError('');
    try {
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]);
      const response = await fetch(buildApiUrl('/api/v2/connection'), {
        method: mode === 'ip' ? 'POST' : 'GET',
        cache: 'no-store',
        credentials: 'omit',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
        signal,
      });
      if (!response.ok) throw new Error();
      const payload: unknown = await response.json();
      signal.throwIfAborted();
      if (mode === 'ip') {
        const next = exitEvidence(payload);
        setPrevious(current);
        setCurrent(next);
        setDetails(undefined);
        setStale(false);
      } else {
        const { ip, enrichment } = connectionEvidence(payload);
        if (parseIP(ip.value!)?.ip !== current?.ip) {
          setStale(true);
          setDetails(undefined);
          setError('The lookup saw a different address. Refresh to check your current IP.');
          return;
        }
        if (!enrichment.value) throw new Error();
        setDetails(enrichment.value);
      }
    } catch {
      const cancelled = controller.signal.aborted;
      if (mode === 'ip' && current) setStale(true);
      setError(
        cancelled
          ? 'Request cancelled.'
          : mode === 'details'
            ? 'No matching provider data. Your original IP observation is still available.'
            : current
              ? 'Refresh failed. Showing your last successful observation.'
              : 'Could not read your IP. Check your connection and try again.'
      );
    } finally {
      request.current = null;
      setBusy(undefined);
    }
  }

  async function copy() {
    if (!current || busy || hidden) return;
    const version = ++copyVersion.current;
    try {
      await navigator.clipboard.writeText(current.ip);
      if (copyVersion.current === version) setCopied('ok');
    } catch {
      if (copyVersion.current === version) setCopied('manual');
    }
  }

  const cancel = busy && (
    <button className={secondary} onClick={() => request.current?.abort()}>
      Cancel
    </button>
  );
  const family = current ? `IPv${current.family}` : '';
  const network = current?.network;
  return (
    <section
      aria-labelledby="public-ip-heading"
      className="relative isolate overflow-hidden rounded-3xl border border-teal-300/20 bg-[#0d1b23] [background-image:linear-gradient(110deg,#0e1822_18%,#0b232b_72%,#0b3437)]"
    >
      <div className="relative px-5 py-7 sm:px-10 sm:py-10 lg:px-12">
        {!current && <NetworkOrbit />}
        <div className="relative">
          <h1
            id="public-ip-heading"
            className={
              current
                ? 'text-lg font-medium text-slate-200'
                : 'text-[2.1rem] font-semibold leading-tight tracking-[-0.045em] sm:text-5xl lg:text-[3.5rem]'
            }
          >
            {stale ? 'Last observed IP' : 'Your public IP'}
            {current && (
              <span className="ml-3 inline-block rounded-md bg-accent/10 px-2 py-1 align-middle font-mono text-xs font-medium text-accent">
                {family}
              </span>
            )}
          </h1>
          {!current ? (
            <>
              <p className="mt-3 max-w-md text-balance text-[15px] leading-6 text-slate-200 sm:max-w-[54%] sm:text-lg sm:leading-7 lg:max-w-md">
                Check the address visible to websites, your approximate location and your network operator.
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
                <button
                  className={primary + ' min-h-[52px] gap-5 px-6 text-base sm:gap-5 sm:px-6 sm:text-base'}
                  disabled={!ready || !!busy}
                  onClick={() => void read('ip')}
                >
                  {busy ? (
                    <>
                      Checking… <LoaderCircle aria-hidden="true" size={18} className="motion-safe:animate-spin" />
                    </>
                  ) : (
                    <>
                      Show my IP <ArrowRight aria-hidden="true" size={19} />
                    </>
                  )}
                </button>
                {cancel}
              </div>
              <p className="mt-4 flex max-w-sm items-start gap-2 text-[13px] leading-5 text-slate-300 sm:max-w-[52%]">
                <LockKeyhole aria-hidden="true" size={14} className="mt-0.5 shrink-0 text-accent" />
                Only this request to iphey. No browser scan or external IP lookup.
              </p>
              <noscript>
                <p className="mt-3">
                  Show my IP needs JavaScript. Read the{' '}
                  <Link prefetch={false} className="text-accent underline" href="/docs">
                    guide
                  </Link>{' '}
                  or{' '}
                  <Link prefetch={false} href="/asn/13335" className="text-accent underline">
                    AS13335 entry
                  </Link>
                  .
                </p>
              </noscript>
            </>
          ) : (
            <>
              <p
                className={`mt-3 w-fit max-w-full select-all font-mono font-semibold leading-tight tracking-tight [overflow-wrap:anywhere] ${current.family === 4 ? 'text-[clamp(1.6rem,8.1vw,4rem)]' : 'text-[clamp(1.25rem,4.9vw,2.75rem)]'}`}
              >
                {hidden ? 'IP hidden' : current.ip}
              </p>
              <p className="mt-2 text-sm text-slate-300">
                {stale ? 'Last seen' : 'Observed'} {stamp(current)} · HTTP request at Cloudflare
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                {!hidden && (
                  <button className={primary} onClick={copy} disabled={!!busy}>
                    {copied === 'ok' ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
                    {copied === 'ok' ? 'Copied' : 'Copy IP'}
                  </button>
                )}
                <button className={secondary} onClick={() => void read('ip')} disabled={!!busy}>
                  <RefreshCw size={16} aria-hidden="true" />
                  {busy === 'ip' ? 'Refreshing…' : 'Refresh'}
                </button>
                <button
                  className={secondary}
                  onClick={() => {
                    copyVersion.current++;
                    setCopied(undefined);
                    setHidden(!hidden);
                  }}
                >
                  {hidden ? <Eye size={16} aria-hidden="true" /> : <EyeOff size={16} aria-hidden="true" />}
                  {hidden ? 'Reveal' : 'Hide'}
                </button>
                {cancel}
              </div>
              {copied === 'manual' && (
                <p role="status" className="mt-3 text-sm">
                  Clipboard unavailable. Select the address above and copy it manually.
                </p>
              )}
            </>
          )}
          <div role="status" aria-live="polite" className="text-sm">
            <span className="sr-only">{current && !hidden ? `${family} ${current.ip}` : ''}</span>
            {error && <p className="mt-3 text-amber-200">{error}</p>}
            {current && previous && !stale && (
              <div className="mt-4 space-y-1">
                <p className="font-medium text-accent">{compareExits(previous, current)}</p>
                <p className="break-words text-slate-300 [overflow-wrap:anywhere]">
                  Previous · {hidden ? 'IP hidden' : previous.ip} · {stamp(previous)}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
      {current && (
        <div className="space-y-5 border-t border-white/10 bg-black/15 px-5 py-5 sm:px-10 lg:px-12">
          {hidden ? (
            <p className="text-sm text-slate-300">Address and network details hidden on this panel.</p>
          ) : (
            <>
              {network &&
              (network.org || network.asn || network.country || network.region || network.city || network.timezone) ? (
                <NetworkFacts data={network} />
              ) : (
                <p className="text-sm">Cloudflare did not supply verified network details for this request.</p>
              )}
              {details && (
                <div className="border-t border-white/10 pt-4">
                  <ProviderFacts data={details} />
                </div>
              )}
              {!stale && !details && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <button className={secondary} disabled={!!busy} onClick={() => void read('details')}>
                    {busy === 'details' ? 'Looking up…' : 'Get provider details'}
                  </button>
                  <p className="max-w-xl text-xs leading-5 text-slate-300">
                    Checks this connection again. Its IP may go to IPbot, IPinfo or Cloudflare Radar for network type
                    and risk data.
                  </p>
                </div>
              )}
            </>
          )}
          <p className="text-xs leading-5 text-slate-400">
            Switch VPNs and refresh to compare exits in this tab. One HTTP request cannot prove anonymity, detect leaks
            or test both IP families.
          </p>
        </div>
      )}
    </section>
  );
}
