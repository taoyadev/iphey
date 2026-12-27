import { notFound } from 'next/navigation';
import { PageLayout } from '@/components/Layout/PageLayout';
import LookupWorkspace from '@/components/check/LookupWorkspace';
import { ASN_SEEDS } from '@/lib/seo-data';
import { buildPageMetadata } from '@/lib/seo';
import { buildAsnAnalysis } from '../../../../../src/utils/asnAnalysis';
import { parseASN } from '../../../../../src/utils/networkInput';
export const dynamicParams = false;
export function generateStaticParams() {
  return ASN_SEEDS.map(asn => ({ asn: String(asn) }));
}
type Props = { params: Promise<{ asn: string }> };
export async function generateMetadata({ params }: Props) {
  const { asn } = await params;
  return buildPageMetadata({
    title: `AS${asn} lookup`,
    description: `Inspect directory information and coverage limits for AS${asn}.`,
    path: `/asn/${asn}`,
  });
}
export default async function Page({ params }: Props) {
  const { asn } = await params;
  const n = parseASN(asn);
  if (n === null || !(ASN_SEEDS as readonly number[]).includes(n)) notFound();
  const entry = buildAsnAnalysis(n);
  return (
    <PageLayout>
      <LookupWorkspace kind="asn" initialValue={asn} directoryEntry={entry.info} />
      <p className="text-sm text-slate-400">
        Guide updated <time dateTime="2026-12-27">December 27, 2026</time>. The directory provides no source date.{' '}
        <a className="text-accent underline" href="/api-reference#asn">
          How to read the API result
        </a>
        {n === 13335 && (
          <>
            {' '}
            ·{' '}
            <a className="text-accent underline" href="/asn/13335.md">
              Markdown
            </a>
          </>
        )}
      </p>
    </PageLayout>
  );
}
