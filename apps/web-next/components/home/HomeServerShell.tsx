import {
  ArrowUpRight,
  AudioLines,
  Box,
  GitCompareArrows,
  Image as ImageIcon,
  Network,
  Radio,
  ScanLine,
  Type,
} from 'lucide-react';
import Link from 'next/link';

const tools = [
  ['/leaks', 'Leak test', 'Does WebRTC show another address?', Radio],
  ['/fingerprinting/canvas', 'Canvas', 'See the image your browser draws', ImageIcon],
  ['/fingerprinting/webgl', 'WebGL', 'See the graphics card you report', Box],
  ['/fingerprinting/audio', 'Audio', 'Read your audio signature, silently', AudioLines],
  ['/fingerprinting/fonts', 'Fonts', 'Find which common fonts are visible', Type],
  ['/fingerprinting/webrtc', 'WebRTC', 'List the addresses WebRTC reports', ScanLine],
  ['/asn', 'ASN lookup', 'Find who runs a network number', Network],
  ['/compare', 'Compare checks', 'Before and after a VPN or proxy', GitCompareArrows],
] as const;

export function HomeServerShell() {
  return (
    <section className="space-y-6">
      <nav aria-labelledby="more-tests" className="space-y-4">
        <h2 id="more-tests" className="text-2xl font-semibold tracking-tight">
          More tests
        </h2>
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {tools.map(([href, label, detail, Icon]) => (
            <li key={href}>
              <Link
                href={href}
                prefetch={false}
                className="group flex h-full min-h-[116px] flex-col rounded-2xl border border-white/10 bg-[#0e1729] p-4 hover:border-accent/50 hover:bg-[#111d33] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
              >
                <span className="flex items-center justify-between">
                  <Icon aria-hidden="true" size={20} className="text-accent" />
                  <ArrowUpRight aria-hidden="true" size={16} className="text-slate-500 group-hover:text-accent" />
                </span>
                <span className="mt-3 font-semibold text-white">{label}</span>
                <span className="mt-0.5 text-sm leading-5 text-slate-400">{detail}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <p className="max-w-3xl text-sm leading-6 text-slate-400">
        iphey is an independent tool. An assistant calling the API sees its own connection. It cannot inspect this
        browser or retrieve your saved checks. A check cannot establish anonymity or safety.
      </p>
    </section>
  );
}
