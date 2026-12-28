'use client';

import { useEffect, useRef } from 'react';
import { ChevronDown, ScanLine } from 'lucide-react';
import CheckWorkspace from '@/components/check/CheckWorkspace';

export default function DeferredHomeInteractive() {
  const tools = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    function openLinkedChecks() {
      if (window.location.hash === '#interactive-analysis' && tools.current) tools.current.open = true;
    }
    openLinkedChecks();
    window.addEventListener('hashchange', openLinkedChecks);
    return () => window.removeEventListener('hashchange', openLinkedChecks);
  }, []);
  return (
    <details ref={tools} id="interactive-analysis" className="group scroll-mt-6 border-y border-white/10">
      <summary className="flex cursor-pointer list-none items-center gap-4 py-5 focus-visible:outline-accent [&::-webkit-details-marker]:hidden">
        <ScanLine size={23} className="shrink-0 text-accent" aria-hidden="true" />
        <span className="flex flex-1 flex-wrap items-baseline gap-x-6 gap-y-1">
          <span className="text-lg font-semibold">Browser checks</span>
          <span className="text-sm text-slate-400">Browser &amp; IP · VPN / proxy · Compatibility</span>
        </span>
        <ChevronDown aria-hidden="true" className="shrink-0 text-slate-400 group-open:rotate-180" size={20} />
      </summary>
      <div className="pb-7 pt-3">
        <CheckWorkspace />
      </div>
    </details>
  );
}
