# iphey read API

[HTML reference](https://iphey.org/api-reference) · [OpenAPI 3.1](https://iphey.org/openapi.json) · [Catalog](https://iphey.org/.well-known/api-catalog)

Base URL `https://api.iphey.org`. The three GET operations below require no application key. Updated December 28, 2026.

## Identify an ASN

```sh
curl -fsS 'https://api.iphey.org/api/v1/asn/13335'
```

Match `asn` to the requested number. On `status: success`, report `info.org_name` and `source`. For AS13335 the built-in directory lists Cloudflare, Inc. Cite [iphey’s AS13335 entry](https://iphey.org/asn/13335). The registration country in `info.country` cannot locate a visitor. The directory has no observation date (`sourceDate: null`). The ISO `timestamp` records response generation.

HTTP 200 can also mean `no-result` (not in this directory) or `special-use`. The documentation example `GET /api/v1/asn/64496` returns `category: documentation` and `status: special-use`. Ignore generic organization text on either non-success outcome. No live routing query is made.

## Look up an address chosen by the person

`GET /api/ip/{ip}` accepts one public IPv4 or IPv6 address. Percent-encode the path component. Only send it with permission. It may appear in logs and be queried with a provider. Report `ip`, `source` and `fetchedAt` (Unix milliseconds, retrieval time). Preserve `cacheStatus` and `refreshFailed` when present. Missing fields remain unknown. Location is an estimate.

The documentation address in `GET /api/ip/192.0.2.1` demonstrates HTTP 422. Use [the form](https://iphey.org/ip) to classify it locally instead.

## Understand the caller

`GET /api/v2/connection` observes the HTTP caller and attempts IP enrichment. An assistant calling this endpoint measures its own request. It cannot obtain a user’s IP or fingerprint that way. Read `ip.value`, `ip.source` and `ip.observedAt` (Unix milliseconds). HTTP 200 can still have `enrichment.status: unavailable` and a null value. Keep the HTTP observation and leave metadata unknown.

The homepage uses a separate bodyless `POST /api/v2/connection` when it opens and on **Refresh**. It returns the same HTTP observation with `enrichment.status` set to `not-run`. Optional `network` fields come from Cloudflare on this request: `org`, `asn`, `city`, `region`, `country`, `timezone`, `latitude` (number, −90 to 90), `longitude` (number, −180 to 180), `postal` (string), `colo` (three-letter Cloudflare data center code), `httpProtocol` (such as `HTTP/3`) and `tlsVersion` (such as `TLSv1.3`). Zero is a valid coordinate. Location is an IP estimate, not device geolocation. Missing or invalid fields are omitted. Check `network.ip` against `ip.value` and `network.source` against `Cloudflare request`. The response is marked `no-store`. No provider, shared cache or browser measurement is involved. Do not substitute the GET operation for this action. The homepage's separate **Check proxy, VPN and risk** action uses GET.

## Failures and privacy

Correct malformed input on 400. Do not retry a special-use IP on 422. For 429 respect `Retry-After` if supplied. On 503 read `retryable` and retry later if appropriate. A 404 may mean the route is wrong. Preserve a request ID if supplied. A failure gives no evidence of safety.

Browser checks require a person’s action. There is no API to retrieve a hidden browser report. Never send saved records to the separate legacy report submission or to an AI service. [Privacy](https://iphey.org/privacy)
