import { JsonLd } from '@/components/seo/JsonLd';
import { buildApiUrl } from '@/lib/api';
import { earlyConnectionScript } from '@/lib/early-connection';
import { API_URL, SITE_NAME, SITE_URL } from '@/lib/site';
import { PageLayout } from '@/components/Layout/PageLayout';
import { HomeServerShell } from '@/components/home/HomeServerShell';
import { EARLY_ADDRESS_ID, IPV4_CLASS, IPV6_CLASS } from '@/components/home/address';
import LiveDashboard from '@/components/home/LiveDashboard';
import LookupWorkspace from '@/components/check/LookupWorkspace';
import DeferredHomeInteractive from '@/components/home/DeferredHomeInteractive';

export default function HomePage() {
  return (
    <>
      <link rel="preconnect" href={API_URL} crossOrigin="anonymous" />
      <script
        dangerouslySetInnerHTML={{
          __html: earlyConnectionScript(buildApiUrl('/api/v2/connection'), {
            id: EARLY_ADDRESS_ID,
            v4: IPV4_CLASS,
            v6: IPV6_CLASS,
          }),
        }}
      />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'WebPage',
              '@id': `${SITE_URL}/#page`,
              url: SITE_URL + '/',
              name: 'Your public IP and network details',
              dateModified: '2026-12-28',
              isPartOf: { '@id': `${SITE_URL}/#website` },
              mainEntity: { '@id': `${SITE_URL}/#app` },
            },
            {
              '@type': 'WebApplication',
              '@id': `${SITE_URL}/#app`,
              name: SITE_NAME,
              url: SITE_URL + '/',
              publisher: { '@id': `${SITE_URL}/#publisher` },
              applicationCategory: 'UtilitiesApplication',
              description:
                'See your public IP, location, network and browser details, look up IPv4, IPv6 or ASN records and compare connections.',
            },
          ],
        }}
      />
      <PageLayout>
        <LiveDashboard />
        <LookupWorkspace home />
        <DeferredHomeInteractive />
        <HomeServerShell />
      </PageLayout>
    </>
  );
}
