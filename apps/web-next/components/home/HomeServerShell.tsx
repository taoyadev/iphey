import Link from 'next/link';
export function HomeServerShell() {
  return (
    <section className="border-t border-white/10 pt-8">
      <h2 className="text-2xl font-semibold">Understand what you observed</h2>
      <div className="mt-4 flex flex-wrap gap-4">
        {[
          ['/docs', 'How to use these checks'],
          ['/guides', 'Practical guides'],
          ['/fingerprinting/canvas', 'Canvas test'],
          ['/fingerprinting/webgl', 'WebGL test'],
          ['/fingerprinting/audio', 'Audio test'],
          ['/fingerprinting/fonts', 'Font exposure'],
          ['/api-reference', 'API reference'],
        ].map(([href, label]) => (
          <Link key={href} href={href} className="min-h-11 rounded-lg border border-white/10 px-4 py-3 text-accent">
            {label}
          </Link>
        ))}
      </div>
      <p className="mt-4 text-sm text-slate-400">
        iphey is an independent tool. An assistant calling the API sees its own connection. It cannot inspect this browser or retrieve your saved checks. A check cannot establish anonymity or safety.
      </p>
    </section>
  );
}
