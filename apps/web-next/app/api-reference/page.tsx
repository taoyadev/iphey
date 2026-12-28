import Link from 'next/link';
import { PageLayout } from '@/components/Layout/PageLayout';
import { buildPageMetadata } from '@/lib/seo';
import { API_URL } from '@/lib/site';
import { buildAsnAnalysis } from '../../../../src/utils/asnAnalysis';
export const metadata = buildPageMetadata({
  title: 'API reference',
  description: 'Observation, IP, ASN and legacy report contracts for the iphey Worker.',
  path: '/api-reference',
});
const endpoints = [
  [
    'POST',
    '/api/v2/connection',
    'Opening the homepage and Refresh use an empty request body. Returns the HTTP caller and optional network fields from the same Cloudflare request: org, asn, city, region, country, timezone, latitude (−90 to 90), longitude (−180 to 180), postal (string), colo (three-letter Cloudflare data center code), httpProtocol (such as HTTP/3) and tlsVersion (such as TLSv1.3). Coordinates are numbers, including zero, and estimate the IP location, not device geolocation. Missing or invalid fields are omitted. No provider lookup or shared cache access. Enrichment is marked not-run. The read-only OpenAPI catalog describes the three GET operations.',
  ],
  [
    'GET',
    '/api/v2/connection',
    'Check proxy, VPN and risk uses GET. The HTTP exit belongs to the caller. An assistant sees its own exit. IP enrichment can contact providers. If it fails, HTTP 200 can still contain an observed ip.value with enrichment.status set to unavailable.',
  ],
  [
    'GET',
    '/api/ip/:ip',
    'One validated public IPv4 or IPv6 address. Returns normalized provider data. Missing fields are omitted. Special-use addresses are rejected without querying providers.',
  ],
  [
    'GET',
    '/api/v1/asn/:asn',
    'Strict ASN input (13335 or AS13335). Built-in directory only. Unknown entries return status no-result; sourceDate is null.',
  ],
  [
    'POST',
    '/api/v1/report',
    'Separate legacy submission. This does not retrieve a saved result. Never submit a local record as part of a lookup. Legacy clients supply fingerprint.userAgent plus measured Canvas and Audio hashes and a WebGL renderer, using nested objects or the legacy canvasFingerprint, audioFingerprint and webglRenderer fields. An ip is optional when the request IP is available. Missing measurements are not fabricated. This processes supplied fingerprint fields on the Worker. It is not a statistical uniqueness test. Missing risk evidence returns unavailable instead of a fabricated score.',
  ],
  ['GET', '/api/health', 'Worker reachability only; not a guarantee of provider health.'],
  [
    'GET',
    '/api/v1/services/status',
    'Instance observation status and last successful lookup time. This read does not actively validate upstream services.',
  ],
];
export default function APIPage() {
  const example = buildAsnAnalysis(13335);
  return (
    <PageLayout>
      <h1 className="text-4xl font-semibold">IP and ASN API reference</h1>
      <p>
        Read from <code className="break-all">{API_URL}</code> without a key. The three documented GET operations cannot
        run a browser fingerprint test or open a saved report.
      </p>
      <nav className="flex flex-wrap gap-5 text-accent underline" aria-label="Machine-readable documentation">
        <a href="/openapi.json">OpenAPI 3.1</a>
        <a href="/api-reference.md">Markdown reference</a>
        <a href="/.well-known/api-catalog">API catalog</a>
        <a href="/llms.txt">Assistant guide</a>
      </nav>
      <section id="asn" className="space-y-3 rounded-2xl border border-white/10 bg-surface/60 p-5">
        <h2 className="text-2xl font-semibold">Which organization is listed for AS13335?</h2>
        <pre className="overflow-x-auto rounded-lg bg-background p-4">{`curl -fsS '${API_URL}/api/v1/asn/13335'`}</pre>
        <p>
          For <code>status=success</code>, read <code>info.org_name</code>. The directory lists {example.info.org_name}{' '}
          for AS{example.asn}. The registration country ({example.info.country}) cannot locate a user.
        </p>
        <p>
          Cite the{' '}
          <Link href="/asn/13335" className="text-accent underline">
            AS13335 entry
          </Link>{' '}
          and name the source <code>{example.source}</code>. The source date is unknown. The response timestamp only
          records when the reply was generated.
        </p>
        <p>
          HTTP 200 with <code>no-result</code> means the directory has no entry. AS64496 returns{' '}
          <code>special-use</code> for documentation. Neither result identifies an operator.
        </p>
      </section>
      <p>
        For a local IP example, enter <code>192.0.2.1</code> in{' '}
        <Link href="/ip" className="text-accent underline">
          IP lookup
        </Link>
        . This documentation address is classified locally. Sending it to <code>/api/ip/192.0.2.1</code> returns 422.
        Only submit a public address with permission. To inspect a user’s own browser, have them{' '}
        <Link href="/" className="text-accent underline">
          run a check
        </Link>{' '}
        on that device.
      </p>
      <div className="space-y-5">
        {endpoints.map(([method, path, description]) => (
          <section key={method + path} className="space-y-3 rounded-xl border border-white/10 p-5">
            <h2 className="break-all font-mono text-lg">
              {method} {path}
            </h2>
            <p>{description}</p>
          </section>
        ))}
      </div>
      <section className="space-y-3">
        <h2 className="text-2xl font-semibold">Limits, errors and cache</h2>
        <p>
          Fix malformed input before retrying a 400. Special-use IP queries return 422, oversized request bodies 413,
          unavailable providers 503, and unknown API routes 404. Request bodies are limited to 64 KiB. Read the error
          code and request ID where supplied; internal provider error bodies are not a public contract.
        </p>
        <p>
          Each uncached IP lookup attempts at most three configured providers, once each, with a shared 7.5-second
          provider deadline. The browser uses an eight-second total request budget and does not automatically restart
          cancelled checks. In-flight sharing is instance-local. Cache freshness and failed refreshes are explicit; a
          cached result retains its original fetchedAt.
        </p>
        <p>
          For HTTP 429, wait for Retry-After when present. For a 503, use retryable when supplied and retry later. A
          missing result leaves the requested facts unknown. Legacy enhanced risk endpoints can be unavailable when
          providers have not supplied a risk score.
        </p>
      </section>
      <p className="text-sm text-slate-400">
        Reference updated <time dateTime="2026-12-28">December 28, 2026</time>.
      </p>
    </PageLayout>
  );
}
