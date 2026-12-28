'use client';

import { Fingerprint, Menu } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const tools = [
  ['/', 'My IP'],
  ['/ip', 'IP lookup'],
  ['/asn', 'ASN lookup'],
  ['/leaks', 'Leak test'],
  ['/compare', 'Compare'],
];
const resources = [
  ['/guides', 'Guides'],
  ['/docs', 'Help'],
  ['/api-reference', 'API'],
  ['/privacy', 'Privacy'],
];

export function Header() {
  const path = usePathname();
  const navLink = ([href, label]: string[]) => (
    <Link
      key={href}
      href={href}
      aria-current={path === href || path.startsWith(href + '/') ? 'page' : undefined}
      className="flex min-h-11 items-center rounded-lg px-3 text-sm hover:bg-white/5 hover:text-white focus-visible:outline focus-visible:outline-accent aria-[current=page]:bg-accent/10 aria-[current=page]:text-accent"
    >
      {label}
    </Link>
  );

  return (
    <header className="border-b border-white/10 bg-surface px-4 md:px-8">
      <div className="mx-auto flex max-w-7xl items-center gap-4 max-[359px]:gap-1 py-2 lg:gap-8 lg:py-3">
        <Link
          className="inline-flex min-h-11 items-center gap-2 whitespace-nowrap text-2xl max-[359px]:gap-1 max-[359px]:text-base font-semibold tracking-tight text-accent"
          href="/"
        >
          <Fingerprint aria-hidden="true" className="h-7 w-7 max-[359px]:size-5" />
          IPhey.org
        </Link>
        <nav aria-label="Main navigation" className="hidden items-center gap-1 lg:flex">
          {tools.map(navLink)}
        </nav>
        <nav aria-label="Help and resources" className="ml-auto hidden items-center text-slate-300 lg:flex">
          {resources.map(navLink)}
        </nav>
        <div className="ml-auto flex items-center gap-1 lg:hidden">
          {navLink(tools[1])}
          <details
            className="relative"
            onKeyDown={event => {
              if (event.key === 'Escape') {
                event.currentTarget.open = false;
                event.currentTarget.querySelector('summary')?.focus();
              }
            }}
            onBlur={event => {
              if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
            }}
          >
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg px-2 text-sm hover:bg-white/5 [&::-webkit-details-marker]:hidden">
              <Menu aria-hidden="true" className="h-5 w-5" /> Menu
            </summary>
            <nav
              aria-label="Site menu"
              className="absolute right-0 top-full z-30 mt-1 grid w-64 max-w-[calc(100vw-2rem)] grid-cols-2 rounded-xl border border-white/15 bg-surface p-2 shadow-xl"
            >
              {tools.filter(([href]) => href !== '/ip').map(navLink)}
              <div className="col-span-2 my-1 border-t border-white/10" />
              {resources.map(navLink)}
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
