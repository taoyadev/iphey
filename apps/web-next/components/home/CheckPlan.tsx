import { Globe, Monitor, Network, Radio, Scan, Settings2 } from 'lucide-react';
import type { ScanPreset } from '@/lib/scan';

const standard = [
  { icon: Monitor, name: 'Browser', detail: 'Language, time zone and screen size' },
  { icon: Globe, name: 'Public IP', detail: 'The address seen by our server for this request' },
  { icon: Network, name: 'Network', detail: 'Provider, ASN and approximate location when available' },
];

export function CheckPlan({ preset, active }: { preset: ScanPreset; active: boolean }) {
  const rows = [...standard];
  if (preset === 'compatibility') {
    rows.push({
      icon: Settings2,
      name: 'Site compatibility',
      detail: 'Permission states, local storage and WebGL support',
    });
  } else if (preset === 'vpn' && active) {
    rows.push({ icon: Radio, name: 'WebRTC', detail: 'Connection candidates gathered using a STUN server' });
  } else if (preset === 'environment' && active) {
    rows.push({
      icon: Scan,
      name: 'Additional browser checks',
      detail: 'Canvas, WebGL, audio and a limited set of fonts',
    });
  }

  return (
    <ul className="divide-y divide-white/10" aria-label="Selected checks" aria-live="polite">
      {rows.map(({ icon: Icon, name, detail }) => (
        <li key={name} className="flex items-center gap-4 py-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
            <Icon aria-hidden="true" className="h-5 w-5" strokeWidth={1.7} />
          </span>
          <div>
            <p className="font-medium text-white">{name}</p>
            <p className="mt-0.5 text-sm leading-5 text-slate-400">{detail}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
