import type { Metadata } from 'next';
import { SITE_NAME, SITE_URL, absoluteUrl } from '@/lib/site';

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

interface BuildMetadataOptions {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
}

export const buildPageMetadata = ({ title, description, path, keywords = [] }: BuildMetadataOptions): Metadata => {
  const canonical = absoluteUrl(path);
  const markdown = ['/docs', '/api-reference', '/asn/13335', '/ip', '/compare'].includes(path);

  return {
    title,
    description,
    keywords,
    alternates: {
      canonical,
      ...(markdown ? { types: { 'text/markdown': canonical + '.md' } } : {}),
    },
    openGraph: {
      title,
      description,
      url: canonical,
      type: path.startsWith('/guides/') ? 'article' : 'website',
      siteName: SITE_NAME,
      images: [absoluteUrl('/og-image.svg')],
    },
    twitter: {
      title,
      description,
    },
  };
};

export const buildBreadcrumbJsonLd = (items: BreadcrumbItem[]) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map((item, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: item.name,
    item: absoluteUrl(item.path),
  })),
});

export const buildFaqJsonLd = (faqs: FaqItem[]) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqs.map(faq => ({
    '@type': 'Question',
    name: faq.question,
    acceptedAnswer: {
      '@type': 'Answer',
      text: faq.answer,
    },
  })),
});

export const buildArticleJsonLd = (input: {
  type?: 'Article' | 'TechArticle';
  title: string;
  description: string;
  path: string;
  publishedTime?: string;
}) => ({
  '@context': 'https://schema.org',
  '@type': input.type ?? 'Article',
  headline: input.title,
  description: input.description,
  url: absoluteUrl(input.path),
  datePublished: input.publishedTime,
  dateModified: input.publishedTime,
  author: {
    '@type': 'Organization',
    '@id': `${SITE_URL}/#publisher`,
    name: SITE_NAME,
  },
  publisher: {
    '@type': 'Organization',
    '@id': `${SITE_URL}/#publisher`,
    name: SITE_NAME,
  },
});

export const buildDatasetJsonLd = (input: {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
}) => ({
  '@context': 'https://schema.org',
  '@type': 'Dataset',
  name: input.title,
  description: input.description,
  url: absoluteUrl(input.path),
  keywords: input.keywords,
  creator: {
    '@type': 'Organization',
    '@id': `${SITE_URL}/#publisher`,
    name: SITE_NAME,
  },
});

export const buildOrganizationJsonLd = (input: { name: string; description: string; path: string }) => ({
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: input.name,
  description: input.description,
  url: absoluteUrl(input.path),
});
