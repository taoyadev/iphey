'use client';

/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  CircleHelp,
  Info,
  Copy,
  Eye,
  EyeOff,
  LoaderCircle,
  type LucideIcon,
  Monitor,
  Network,
  PanelsTopLeft,
  RefreshCw,
  ShieldQuestion,
  TriangleAlert,
} from 'lucide-react';
import { buildApiUrl } from '@/lib/api';
import { CONNECTION_REQUEST, CONNECTION_TIMEOUT_MS, takeEarlyConnection } from '@/lib/early-connection';
import { type Exit, compareExits, connectionEvidence, exitEvidence } from '@/lib/lookup-evidence';
import {
  type LocalFacts,
  type Match,
  compareWithNetwork,
  countryName,
  formatOffset,
  languageName,
  readLocalFacts,
  refineLocalFacts,
  zoneOffsetMinutes,
} from '@/lib/live-facts';
import { cn } from '@/lib/utils';
import type { NormalizedIpInsight } from '../../../../src/types/ip';
import { parseASN, parseIP } from '../../../../src/utils/networkInput';
import { ProviderFacts } from '../check/NetworkFacts';
import { EARLY_ADDRESS_ID, IPV4_CLASS, IPV6_CLASS } from './address';
import { WorldMap } from './WorldMap';

const focus =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';
const button = `inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 text-sm font-semibold disabled:opacity-60 max-[359px]:gap-1 max-[359px]:px-2 max-[359px]:text-[13px] sm:px-4 ${focus}`;
const primary = `${button} bg-accent text-slate-950 hover:brightness-110`;
const secondary = `${button} border border-white/15 bg-[#0b1322]/80 text-slate-100 hover:border-white/30 hover:bg-white/5`;
const clock = (time: number, timeZone?: string) =>
  new Date(time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone });

function Skeleton({ className }: { className: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block max-w-full rounded-md bg-white/10 align-middle motion-safe:animate-pulse ${className}`}
    />
  );
}

/** Long IPv6 addresses break between groups. The copied text stays intact. */
function Address({ value }: { value: string }) {
  const groups = value.split(':');
  if (groups.length < 7) return <>{value}</>;
  return (
    <>
      {groups.slice(0, 4).join(':')}:<wbr />
      {groups.slice(4).join(':')}
    </>
  );
}

type Fact = [label: string, value: ReactNode, warn?: boolean];

function Facts({
  icon: Icon,
  title,
  rows,
  pending,
  missing = 'Not provided',
}: {
  icon: LucideIcon;
  title: string;
  rows: Fact[];
  pending: boolean;
  missing?: string;
}) {
  return (
    <section className="min-w-0 rounded-2xl border border-white/10 bg-[#0e1729] px-4 pb-2 pt-4 sm:px-5">
      <h2 className="flex items-center gap-2 pb-2 text-base font-semibold text-white">
        <Icon aria-hidden="true" size={18} className="text-accent" /> {title}
      </h2>
      <dl>
        {rows.map(([label, value, warn]) => (
          <div
            key={label}
            className="flex min-h-9 items-center justify-between gap-4 border-t border-white/[.07] py-1.5 text-sm"
          >
            <dt className="shrink-0 text-slate-400">{label}</dt>
            <dd
              className={cn(
                'min-w-0 text-right font-medium tabular-nums [overflow-wrap:anywhere]',
                warn ? 'text-amber-200' : 'text-slate-50'
              )}
            >
              {value ||
                (pending ? <Skeleton className="h-4 w-24" /> : <span className="text-slate-400">{missing}</span>)}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

const matchStyle = {
  match: { Icon: Check, box: 'bg-accent/15 text-accent' },
  differs: { Icon: TriangleAlert, box: 'bg-amber-300/15 text-amber-200' },
  unknown: { Icon: CircleHelp, box: 'bg-white/10 text-slate-300' },
} as const;

const headline = {
  timezone: { match: 'Time zones match', differs: 'Time zones differ', unknown: 'Time zone not compared' },
  language: {
    match: 'Language fits the IP country',
    differs: 'Language and IP country differ',
    unknown: 'Language not compared',
  },
} as const;

function MatchCell({
  id,
  match,
  detail,
  pending,
  hidden,
}: {
  id: Match['id'];
  match?: Match;
  detail: string;
  pending: boolean;
  hidden: boolean;
}) {
  const status = hidden || !match ? 'unknown' : match.status;
  const { Icon, box } =
    id === 'language' && status === 'differs' ? { Icon: Info, box: 'bg-sky-300/15 text-sky-200' } : matchStyle[status];
  return (
    <div className="flex min-w-0 items-center gap-3 px-4 py-4 sm:px-6">
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${box}`}>
        <Icon aria-hidden="true" size={20} />
      </span>
      <div className="min-h-11 min-w-0">
        {pending ? (
          <>
            <Skeleton className="!block h-4 w-36" />
            <Skeleton className="mt-2 !block h-3 w-44" />
          </>
        ) : (
          <>
            <p className="font-semibold text-white">{headline[id][status]}</p>
            <p className="text-sm leading-5 text-slate-300">{hidden ? 'Hidden' : detail}</p>
          </>
        )}
      </div>
    </div>
  );
}

export default function LiveDashboard() {
  const [current, setCurrent] = useState<Exit>();
  const [previous, setPrevious] = useState<Exit>();
  const [details, setDetails] = useState<NormalizedIpInsight>();
  const [facts, setFacts] = useState<LocalFacts>();
  const [now, setNow] = useState<number>();
  const [hidden, setHidden] = useState(false);
  const [copied, setCopied] = useState<'ip' | 'agent' | 'manual'>();
  const [busy, setBusy] = useState<'ip' | 'details' | undefined>('ip');
  const [error, setError] = useState('');
  const [stale, setStale] = useState(false);
  const latest = useRef<Exit>(undefined);
  const request = useRef<AbortController | null>(null);
  const copyVersion = useRef(0);

  const read = useCallback(async (mode: 'ip' | 'details') => {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    copyVersion.current++;
    setCopied(undefined);
    setBusy(mode);
    setError('');
    try {
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(CONNECTION_TIMEOUT_MS)]);
      const early = mode === 'ip' ? takeEarlyConnection() : undefined;
      let payload: unknown;
      if (early) payload = await early;
      else {
        const response = await fetch(buildApiUrl('/api/v2/connection'), {
          ...CONNECTION_REQUEST,
          method: mode === 'ip' ? 'POST' : 'GET',
          signal,
        });
        if (!response.ok) throw new Error();
        payload = await response.json();
      }
      signal.throwIfAborted();
      if (mode === 'ip') {
        const next = exitEvidence(payload);
        setPrevious(latest.current);
        latest.current = next;
        setCurrent(next);
        setDetails(undefined);
        setStale(false);
      } else {
        const { ip, enrichment } = connectionEvidence(payload);
        if (parseIP(ip.value!)?.ip !== latest.current?.ip) {
          setStale(true);
          setDetails(undefined);
          setError('Your address changed during this check. Refresh to see the current one.');
          return;
        }
        if (!enrichment.value) throw new Error();
        setDetails(enrichment.value);
      }
    } catch {
      if (request.current !== controller) return;
      if (mode === 'ip' && latest.current) setStale(true);
      setError(
        controller.signal.aborted
          ? 'Request cancelled.'
          : mode === 'details'
            ? 'No provider data for this address right now. Try again later.'
            : latest.current
              ? 'Refresh failed. This is your last known address.'
              : 'Could not read your IP. Check your connection and try again.'
      );
    } finally {
      if (request.current === controller) {
        request.current = null;
        setBusy(undefined);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    const local = readLocalFacts();
    setFacts(local);
    setNow(Date.now());
    void refineLocalFacts(local).then(value => active && setFacts(value));
    void read('ip');
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      active = false;
      clearInterval(tick);
      const pending = request.current;
      request.current = null;
      pending?.abort();
    };
  }, [read]);

  async function copy(kind: 'ip' | 'agent', text?: string) {
    if (!text) return;
    const version = ++copyVersion.current;
    try {
      await navigator.clipboard.writeText(text);
      if (copyVersion.current === version) setCopied(kind);
    } catch {
      if (copyVersion.current === version) setCopied('manual');
    }
  }

  const network = current?.network;
  const waiting = busy === 'ip' && !current;
  const country = countryName(network?.country);
  const place = [...new Set([network?.city, network?.region, country].filter(Boolean))].join(', ');
  const asn = parseASN(network?.asn);
  const matches = facts && network ? compareWithNetwork(facts, network) : [];
  const zoneMatch = matches.find(item => item.id === 'timezone');
  const languageMatch = matches.find(item => item.id === 'language');
  const ipOffset = network?.timezone ? zoneOffsetMinutes(network.timezone, facts?.readAt ?? Date.now()) : undefined;
  const zoneDetail =
    facts && ipOffset !== undefined
      ? `IP ${formatOffset(ipOffset)} · Browser ${formatOffset(facts.utcOffsetMinutes)}`
      : current
        ? 'No time zone was given for this IP'
        : 'Needs your IP address first';
  const languageDetail = !country
    ? current
      ? 'No country was given for this IP'
      : 'Needs your IP address first'
    : languageMatch?.status === 'unknown'
      ? 'Your browser language names no country'
      : `IP ${country} · Browser ${languageName(facts?.languages[0])}`;
  const conceal = (value: ReactNode) => (hidden && value ? <span className="text-slate-400">Hidden</span> : value);
  const flag = !hidden && network?.country && (
    <img
      src={`/flags/${network.country.toLowerCase()}.svg`}
      alt=""
      width={28}
      height={21}
      className="h-[21px] w-7 shrink-0 rounded-[3px] ring-1 ring-white/20"
    />
  );
  const flags =
    details &&
    Object.entries({
      Proxy: details.privacy?.proxy,
      VPN: details.privacy?.vpn,
      Tor: details.privacy?.tor,
      Hosting: details.privacy?.hosting,
      Relay: details.privacy?.relay,
    });

  const connection: Fact[] = [
    ['Organization', conceal(network?.org)],
    [
      'ASN',
      conceal(
        asn ? (
          <Link
            href={`/asn?asn=AS${asn}`}
            prefetch={false}
            className={`inline-flex items-center gap-1 text-accent hover:underline ${focus}`}
          >
            AS{asn} <ArrowUpRight aria-hidden="true" size={14} />
          </Link>
        ) : undefined
      ),
    ],
    [
      'Coordinates',
      conceal(
        network?.latitude !== undefined && network.longitude !== undefined
          ? `${network.latitude.toFixed(2)}, ${network.longitude.toFixed(2)}`
          : undefined
      ),
    ],
    ['Postal code', conceal(network?.postal)],
    ['IP time zone', conceal(network?.timezone), !hidden && zoneMatch?.status === 'differs'],
    ['Protocol', [network?.httpProtocol, network?.tlsVersion?.replace(/^TLSv/, 'TLS ')].filter(Boolean).join(' · ')],
  ];
  const browser: Fact[] = [
    ['Browser', [facts?.browser, facts?.browserVersion].filter(Boolean).join(' ')],
    [
      'Languages',
      facts &&
        [
          ...facts.languages.slice(0, 2).map(languageName),
          facts.languages.length > 2 && `+${facts.languages.length - 2}`,
        ]
          .filter(Boolean)
          .join(', '),
    ],
    ['Browser time zone', facts?.timezone, !hidden && zoneMatch?.status === 'differs'],
    ['Local time', facts && now ? clock(now) : undefined],
    ['Cookies', facts && (facts.cookiesEnabled ? 'Enabled' : 'Blocked')],
    [
      'Tracking signals',
      facts &&
        ([facts.doNotTrack && 'Do Not Track', facts.globalPrivacyControl && 'GPC'].filter(Boolean).join(', ') ||
          'None sent'),
    ],
  ];
  const device: Fact[] = [
    ['Operating system', [facts?.os, facts?.osVersion].filter(Boolean).join(' ')],
    ['Device type', facts && facts.deviceType + (facts.touchPoints ? ' · touch' : '')],
    ['Screen', facts && `${facts.screen.width} × ${facts.screen.height}`],
    ['Window', facts && `${facts.viewport.width} × ${facts.viewport.height}`],
    ['Color and scale', facts && `${facts.colorDepth}-bit · ${Number(facts.pixelRatio.toFixed(2))}x`],
    [
      'Processor and memory',
      facts &&
        [facts.cpuThreads && `${facts.cpuThreads} threads`, facts.memoryGb && `${facts.memoryGb} GB`]
          .filter(Boolean)
          .join(' · '),
    ],
  ];

  return (
    <div className="-mt-5 space-y-4 md:-mt-4" aria-busy={busy === 'ip'}>
      <section
        aria-labelledby="public-ip-heading"
        className="relative isolate overflow-hidden rounded-2xl border border-white/10 bg-[#0b1322]"
      >
        <div className="px-4 pb-5 pt-4 sm:px-6 lg:min-h-[268px] lg:pt-7">
          <h1 id="public-ip-heading" className="flex items-center gap-2 text-base font-medium text-slate-300">
            {stale ? 'Last known IP address' : 'Your IP address'}
            {current && (
              <span className="rounded-md bg-accent/15 px-2 py-0.5 text-xs font-semibold text-accent">
                IPv{current.family}
              </span>
            )}
          </h1>
          <div className="mt-1 flex min-h-[60px] items-center lg:min-h-[92px]">
            {current ? (
              <p
                className={cn(current.family === 4 || hidden ? IPV4_CLASS : IPV6_CLASS, busy === 'ip' && 'opacity-60')}
              >
                {hidden ? 'IP hidden' : <Address value={current.ip} />}
              </p>
            ) : waiting ? (
              <>
                {/* Filled by the inline script in the HTML, before this component runs. */}
                <p
                  id={EARLY_ADDRESS_ID}
                  className="peer empty:hidden"
                  suppressHydrationWarning
                  dangerouslySetInnerHTML={{ __html: '' }}
                />
                <Skeleton className="h-11 w-[320px] peer-[:not(:empty)]:hidden lg:h-16 lg:w-[520px]" />
              </>
            ) : (
              <p className="text-2xl font-semibold text-white">IP not available</p>
            )}
          </div>
          <div className="mt-1 min-h-[76px] sm:min-h-[56px]">
            {waiting ? (
              <>
                <Skeleton className="!block h-6 w-64" />
                <Skeleton className="mt-2 !block h-4 w-44" />
              </>
            ) : hidden ? (
              <p className="text-slate-300">Address, location and network are hidden.</p>
            ) : (
              current && (
                <>
                  <p className="flex items-center gap-3 text-base font-medium leading-6 text-white sm:text-xl">
                    {flag}
                    <span className="min-w-0">{place || 'Location not provided'}</span>
                  </p>
                  {network?.org && <p className="mt-1 truncate text-slate-300">{network.org}</p>}
                </>
              )
            )}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2 max-[359px]:gap-1.5">
            {current || waiting ? (
              <>
                <button
                  className={primary}
                  onClick={() => void copy('ip', current?.ip)}
                  disabled={!current || !!busy || hidden}
                >
                  {copied === 'ip' ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
                  {copied === 'ip' ? 'Copied' : 'Copy IP'}
                </button>
                <button className={secondary} onClick={() => void read('ip')} disabled={!!busy}>
                  <RefreshCw size={16} aria-hidden="true" className={busy === 'ip' ? 'motion-safe:animate-spin' : ''} />
                  Refresh
                </button>
                <button
                  className={secondary}
                  aria-pressed={hidden}
                  onClick={() => {
                    copyVersion.current++;
                    setCopied(undefined);
                    setHidden(!hidden);
                  }}
                >
                  {hidden ? <Eye size={16} aria-hidden="true" /> : <EyeOff size={16} aria-hidden="true" />}
                  {hidden ? 'Reveal' : 'Hide'}
                </button>
              </>
            ) : (
              <button className={primary} onClick={() => void read('ip')} disabled={!!busy}>
                <RefreshCw size={16} aria-hidden="true" /> Try again
              </button>
            )}
          </div>
          <noscript>
            <p className="mt-3">
              Showing your IP needs JavaScript. Read the{' '}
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
          <div role="status" aria-live="polite" className="text-sm">
            <span className="sr-only">{current && !hidden && !busy ? `IPv${current.family} ${current.ip}` : ''}</span>
            {copied === 'manual' && <p className="mt-3">Copying is blocked. Select the text and copy it yourself.</p>}
            {error && <p className="mt-3 text-amber-200">{error}</p>}
            {current && previous && !stale && (
              <p className="mt-3 text-slate-300 [overflow-wrap:anywhere]">
                <strong className="font-semibold text-accent">{compareExits(previous, current)}</strong> · Before:{' '}
                {hidden ? 'hidden' : previous.ip} at {clock(previous.observedAt)}
              </p>
            )}
          </div>
        </div>
        <WorldMap
          latitude={hidden ? undefined : network?.latitude}
          longitude={hidden ? undefined : network?.longitude}
          ipOffset={hidden ? undefined : ipOffset}
          browserOffset={facts && -new Date(facts.readAt).getTimezoneOffset()}
          className="mx-4 mb-4 lg:absolute lg:right-6 lg:top-6 lg:-z-10 lg:m-0 lg:w-[54%]"
        />
        <div className="grid divide-y divide-white/10 border-t border-white/10 bg-[#0e1729] md:grid-cols-2 md:divide-x md:divide-y-0 lg:grid-cols-[1fr_1fr_1.05fr]">
          <MatchCell id="timezone" match={zoneMatch} detail={zoneDetail} pending={waiting} hidden={hidden} />
          <MatchCell id="language" match={languageMatch} detail={languageDetail} pending={waiting} hidden={hidden} />
          <div className="flex min-w-0 items-center gap-3 px-4 py-4 sm:px-6 md:col-span-2 md:!border-t md:!border-white/10 lg:col-span-1 lg:!border-t-0">
            {flags && !hidden ? (
              <ul aria-label="Provider flags" className="flex flex-wrap gap-1.5">
                {flags.map(([name, value]) => (
                  <li
                    key={name}
                    className={cn(
                      'rounded-md px-2 py-1 text-xs font-medium',
                      value ? 'bg-amber-300/15 text-amber-200' : 'bg-white/[.07] text-slate-300'
                    )}
                  >
                    {name}: {value === undefined ? 'no data' : value ? 'flagged' : 'not flagged'}
                  </li>
                ))}
                {details.riskScore !== undefined && (
                  <li className="rounded-md bg-white/[.07] px-2 py-1 text-xs font-medium text-slate-300">
                    Risk score from {details.source}: {details.riskScore}
                  </li>
                )}
              </ul>
            ) : (
              <>
                <span className="hidden h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 text-slate-300 sm:grid lg:hidden xl:grid">
                  <ShieldQuestion aria-hidden="true" size={20} />
                </span>
                <div className="min-w-0 flex-1">
                  <button
                    className={cn(
                      secondary,
                      'w-full border-accent/60 bg-accent/10 text-accent hover:border-accent hover:bg-accent/20'
                    )}
                    disabled={!!busy || !current || stale || hidden}
                    onClick={() => void read('details')}
                  >
                    {busy === 'details' && (
                      <LoaderCircle size={16} aria-hidden="true" className="motion-safe:animate-spin" />
                    )}
                    {busy === 'details' ? 'Checking…' : 'Check proxy, VPN and risk'}
                  </button>
                  <p className="mt-1 text-center text-xs text-slate-400">
                    Not checked yet. Sends your IP to a data provider.
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      {details && !hidden && (
        <details className="rounded-2xl border border-white/10 bg-[#0e1729] px-4 sm:px-6">
          <summary className={`min-h-11 cursor-pointer py-3 text-sm font-medium ${focus}`}>
            All details from {details.source}
          </summary>
          <div className="pb-5">
            <ProviderFacts data={details} />
          </div>
        </details>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <Facts
          icon={Network}
          title="Connection"
          rows={connection}
          pending={waiting}
          missing={current ? undefined : 'Not available'}
        />
        <Facts icon={PanelsTopLeft} title="Browser" rows={browser} pending={!facts} />
        <Facts icon={Monitor} title="Device" rows={device} pending={!facts} />
      </div>
      <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#0e1729] px-4 py-3 text-sm sm:px-5">
        <p className="min-h-10 min-w-0 flex-1 [overflow-wrap:anywhere]">
          <span className="mr-3 text-slate-400">User agent</span>
          {facts ? facts.userAgent : <Skeleton className="h-4 w-3/4" />}
        </p>
        <button className={secondary} onClick={() => void copy('agent', facts?.userAgent)} disabled={!facts}>
          {copied === 'agent' ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
          <span>{copied === 'agent' ? 'Copied' : 'Copy'}</span>
          <span className="sr-only">user agent</span>
        </button>
      </div>
      <p className="text-sm leading-6 text-slate-400">
        Browser and device values are read on this page and stay here. IP location is an estimate and can be wrong.{' '}
        <Link href="/privacy" className={`text-accent underline ${focus}`}>
          How your data is handled
        </Link>
      </p>
    </div>
  );
}
