/* eslint-disable @next/next/no-img-element */
import { formatOffset } from '@/lib/live-facts';

// world-dots.svg is a 2.5 degree grid of Natural Earth land (public domain), 80N to 57.5S.
const WIDTH = 144;
const HEIGHT = 56;
const column = (longitude: number) => ((((longitude + 180) % 360) + 360) % 360) / 2.5;
const row = (latitude: number) => Math.min(HEIGHT - 1, Math.max(1, (80 - latitude) / 2.5 + 0.5));
const percent = (value: number, size: number) => `${(value / size) * 100}%`;

function Band({
  offset,
  tone,
  label,
  edge,
}: {
  offset: number;
  tone: 'ip' | 'browser';
  label: string;
  edge: 'top' | 'bottom';
}) {
  const center = column(offset / 4);
  const anchor = center < 24 ? 'translate-x-0' : center > 120 ? '-translate-x-full' : '-translate-x-1/2';
  const color = tone === 'ip' ? 'border-accent/60 text-accent' : 'border-amber-300/60 text-amber-200';
  return (
    <>
      <span
        className={`absolute inset-y-0 -translate-x-1/2 border-x ${tone === 'ip' ? 'border-accent/30 bg-accent/10' : 'border-amber-300/30 bg-amber-300/10'}`}
        style={{ left: percent(center, WIDTH), width: percent(6, WIDTH) }}
      />
      <span
        className={`absolute whitespace-nowrap rounded-md border bg-[#0b1322] px-2 py-0.5 text-xs font-medium ${color} ${anchor} ${edge === 'top' ? 'top-0' : 'bottom-0'}`}
        style={{ left: percent(center, WIDTH) }}
      >
        {label} {formatOffset(offset)}
      </span>
    </>
  );
}

/** Observed position of the IP plus the UTC offsets of the IP and this browser. */
export function WorldMap({
  latitude,
  longitude,
  ipOffset,
  browserOffset,
  className = '',
}: {
  latitude?: number;
  longitude?: number;
  ipOffset?: number;
  browserOffset?: number;
  className?: string;
}) {
  const same = ipOffset !== undefined && ipOffset === browserOffset;
  return (
    <div aria-hidden="true" className={`pointer-events-none relative aspect-[144/56] select-none ${className}`}>
      <img
        src="/world-dots.svg"
        alt=""
        width={1440}
        height={560}
        className="absolute inset-0 h-full w-full lg:[mask-image:linear-gradient(90deg,transparent,#000_30%)]"
      />
      {ipOffset !== undefined && <Band offset={ipOffset} tone="ip" edge="top" label={same ? 'IP and browser' : 'IP'} />}
      {browserOffset !== undefined && ipOffset !== undefined && !same && (
        <Band offset={browserOffset} tone="browser" edge="bottom" label="Browser" />
      )}
      {latitude !== undefined && longitude !== undefined && (
        <span
          className="absolute"
          style={{ left: percent(column(longitude), WIDTH), top: percent(row(latitude), HEIGHT) }}
        >
          <span className="absolute -left-4 -top-4 h-8 w-8 rounded-full bg-accent/30 motion-safe:animate-ping" />
          <span className="absolute -left-[7px] -top-[7px] h-3.5 w-3.5 rounded-full border-2 border-[#0b1322] bg-accent shadow-[0_0_0_2px_hsl(var(--accent))]" />
        </span>
      )}
    </div>
  );
}
