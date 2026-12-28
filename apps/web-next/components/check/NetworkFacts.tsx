import Link from 'next/link';
import { ArrowUpRight, Building2, Clock3, MapPin, Network } from 'lucide-react';
import { parseASN } from '../../../../src/utils/networkInput';
import type { NormalizedIpInsight } from '../../../../src/types/ip';

export function NetworkFacts({ data }: { data: Partial<Omit<NormalizedIpInsight, 'source'>> }) {
  const asn = parseASN(data.asn);
  const location = [...new Set([data.city, data.region, data.country].filter(Boolean))].join(', ');
  const rows = [
    [MapPin, 'Approx. location', location],
    [Clock3, 'Time zone', data.timezone],
    [Building2, 'Organization', data.org],
    [
      Network,
      'ASN',
      asn ? (
        <Link
          key="asn"
          href={`/asn?asn=AS${asn}`}
          prefetch={false}
          className="inline-flex items-center gap-1 text-accent hover:underline"
        >
          AS{asn} <ArrowUpRight aria-hidden="true" size={15} />
        </Link>
      ) : null,
    ],
  ] as const;
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-5 lg:grid-cols-[1.2fr_1fr_1.5fr_.7fr]">
      {rows.map(([Icon, label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="flex items-center gap-2 text-xs font-medium text-slate-400 sm:text-sm">
            <Icon aria-hidden="true" className="hidden shrink-0 text-accent sm:block" size={16} />
            {label}
          </dt>
          <dd className="mt-1 text-sm font-medium [overflow-wrap:anywhere] sm:text-base">
            {value || <span className="text-slate-400">Not provided</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function ProviderFacts({ data }: { data: NormalizedIpInsight }) {
  const flags = Object.entries({
    VPN: data.privacy?.vpn,
    Proxy: data.privacy?.proxy,
    Tor: data.privacy?.tor,
    Hosting: data.privacy?.hosting,
    Relay: data.privacy?.relay,
  })
    .filter(([, value]) => value === true)
    .map(([name]) => name);
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-300">
        <strong className="text-white">{data.source}</strong> · Retrieved {new Date(data.fetchedAt).toLocaleString()}
        {data.cacheStatus === 'stale' || data.refreshFailed ? (
          <span className="text-amber-200"> · Stale data, refresh failed</span>
        ) : (
          data.cacheStatus === 'fresh' && ' · Fresh'
        )}
      </p>
      <NetworkFacts data={data} />
      <div className="flex flex-wrap gap-x-6 gap-y-2 break-words text-sm [overflow-wrap:anywhere]">
        {data.networkType && <span>Network type · {data.networkType}</span>}
        {!!flags.length && <span>Flagged by provider · {flags.join(', ')}</span>}
        {data.riskScore !== undefined && <span>Provider risk score · {data.riskScore}</span>}
      </div>
      <p className="text-xs leading-5 text-slate-400">
        Location is approximate. The provider’s observation date is unknown. Missing flags do not rule out a VPN or
        proxy. Scores vary by provider and cannot establish safety.
      </p>
    </div>
  );
}
