import type { Metadata, Viewport } from 'next';
import './globals.css';
import { SITE_NAME, SITE_URL } from '@/lib/site';

const title = `${SITE_NAME} – What is my IP? IP lookup and network checks`;
const description =
  'See your public IP, approximate location, network and available connection details on arrival. Look up IPv4 and IPv6 addresses or compare connections after switching VPNs.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  other: { 'iphey-release': process.env.NEXT_PUBLIC_RELEASE_SHA ?? 'development' },
  title,
  description,
  creator: SITE_NAME,
  publisher: SITE_NAME,
  manifest: '/site.webmanifest',
  icons: {
    icon: [
      { url: '/favicon.svg', type: 'image/svg+xml', sizes: 'any' },
      { url: '/favicon.ico', sizes: 'any' },
    ],
    apple: '/apple-touch-icon.png',
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: SITE_URL,
    title,
    description,
    siteName: SITE_NAME,
    images: [
      {
        url: '/og-image.svg',
        width: 1200,
        height: 630,
        alt: `${SITE_NAME} — Public IP and Network Checks`,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title,
    description,
    images: ['/og-image.svg'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  alternates: {
    canonical: SITE_URL,
    types: { 'text/markdown': '/index.md' },
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0f172a' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const publisher = { '@id': `${SITE_URL}/#publisher` };
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', ...publisher, name: SITE_NAME, url: SITE_URL },
      { '@type': 'WebSite', '@id': `${SITE_URL}/#website`, name: SITE_NAME, url: SITE_URL, publisher, description },
    ],
  };

  return (
    <html lang="en" className="dark">
      <head>
        <link rel="describedby" type="text/plain" href="/llms.txt" />
        <link rel="service-desc" type="application/json" href="/openapi.json" />
        <link rel="service-doc" type="text/html" href="/api-reference" />
        <link rel="api-catalog" type="application/linkset+json" href="/.well-known/api-catalog" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      </head>
      <body className="antialiased bg-background text-foreground">{children}</body>
    </html>
  );
}
