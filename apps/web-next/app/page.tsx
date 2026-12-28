import { JsonLd } from '@/components/seo/JsonLd';
import { SITE_NAME, SITE_URL } from '@/lib/site';
import { PageLayout } from '@/components/Layout/PageLayout';
import { HomeServerShell } from '@/components/home/HomeServerShell';
import DeferredHomeInteractive from '@/components/home/DeferredHomeInteractive';

export default function HomePage() {
  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'WebPage',
              '@id': `${SITE_URL}/#page`,
              url: SITE_URL + '/',
              name: 'Check your browser and connection',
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
                'Check browser properties and the HTTP exit, look up networks and compare locally saved checks.',
            },
          ],
        }}
      />
      <PageLayout>
        <DeferredHomeInteractive />
        <HomeServerShell />
      </PageLayout>
    </>
  );
}
