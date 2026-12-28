import { ArrowUpRight } from 'lucide-react';
import Link from 'next/link';

export function HomeServerShell() {
  return (
    <section className="space-y-6 border-t border-white/10 pt-6">
      <nav aria-label="Other tasks" className="grid gap-3 md:grid-cols-3 md:gap-6">
        {[
          ['/ip', 'Look up an IP address', 'Check an address you choose.'],
          ['/asn/13335', 'Read an ASN directory entry', 'See who operates AS13335.'],
          ['/compare', 'Compare saved checks', 'Review two records from this browser.'],
        ].map(([href, label, detail]) => (
          <Link key={href} href={href} className="group py-1 focus-visible:outline focus-visible:outline-accent">
            <span className="inline-flex items-center gap-1 font-medium text-accent group-hover:underline">
              {label} <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
            </span>
            <span className="mt-1 block text-sm text-slate-400">{detail}</span>
          </Link>
        ))}
      </nav>
      <div className="flex flex-wrap items-center gap-x-5 border-t border-white/10 pt-3 text-sm">
        <h2 className="mr-1 py-3 font-medium">Individual tests</h2>
        {[
          ['canvas', 'Canvas'],
          ['webgl', 'WebGL'],
          ['audio', 'Audio'],
          ['fonts', 'Fonts'],
          ['webrtc', 'WebRTC'],
        ].map(([slug, label]) => (
          <Link
            key={slug}
            href={`/fingerprinting/${slug}`}
            className="min-h-11 py-3 text-slate-300 hover:text-accent hover:underline"
          >
            {label}
          </Link>
        ))}
      </div>
      <p className="max-w-3xl text-sm leading-6 text-slate-400">
        iphey is an independent tool. An assistant calling the API sees its own connection. It cannot inspect this
        browser or retrieve your saved checks. A check cannot establish anonymity or safety.
      </p>
    </section>
  );
}
