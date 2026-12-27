import { buildPageMetadata } from '@/lib/seo';
import LeaksClient from './LeaksClient';
import { SITE_NAME, SITE_URL } from '@/lib/site';

const title = 'Check your HTTP exit and WebRTC';
const description =
  'Inspect your HTTP exit and optional WebRTC observations. DNS and independent IPv4/IPv6 path tests are not provided.';
const canonical = `${SITE_URL}/leaks`;

const breadcrumbJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [
    {
      '@type': 'ListItem',
      position: 1,
      name: SITE_NAME,
      item: SITE_URL,
    },
    {
      '@type': 'ListItem',
      position: 2,
      name: title,
      item: canonical,
    },
  ],
};

export const metadata = buildPageMetadata({ title, description, path: '/leaks' });

export default function LeaksPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }} />
      <LeaksClient />
    </>
  );
}
