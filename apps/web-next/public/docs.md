# How to use iphey

[HTML guide](https://iphey.org/docs) · Updated December 28, 2026

## See your public IP

Open [My IP](https://iphey.org/) with JavaScript enabled to see your public IP. One bodyless POST to `/api/v2/connection` returns the address and available approximate location, network, HTTP protocol and TLS details from the same Cloudflare request. Basic browser properties are read locally. No provider lookup, active browser probe or application storage write runs on arrival. **Hide** conceals the address and network values. Change networks and choose **Refresh** to compare two observations in page memory. A failed refresh leaves a dated result. **Check proxy, VPN and risk** may send the IP of a new GET request to an IP data provider.

## Check the browser in front of you

Open [Browser checks](https://iphey.org/#interactive-analysis) on the device in question. Review the selected checks and choose **Run check**. The server observes the caller’s HTTP exit and can use providers for IP information. If an assistant makes the request, this is the assistant’s connection. A remote request cannot run the person’s browser probes.

Browser properties remain in the tab unless saved or exported. Active WebRTC contacts a STUN server and exposes a network address to it. Enable it only if wanted. Optional AI explanation is a separate action. DNS resolvers and independent IPv4 and IPv6 paths are outside this check.

## Look up a specific network

- [IP lookup](https://iphey.org/ip.md) takes one address. A URL with an address can appear in logs and history. For a local example, type 192.0.2.1 into the form.
- [ASN lookup](https://iphey.org/asn) searches a built-in directory. [AS13335](https://iphey.org/asn/13335) shows a complete example without JavaScript. A country in the directory is a registration country.
- [Read API](https://iphey.org/api-reference.md) covers the HTTP caller, an explicitly supplied IP and an ASN. The legacy report submission has no role in retrieving browser records.

## Compare and recover

Save a baseline, change one setting, then run and save the same checks. Use [Compare](https://iphey.org/compare.md) in the same browser. Opening history runs no new test. If storage is unavailable, export before leaving the tab. The default export omits measured values and free-text details. A technical export requires a selection for each new check. Copying an IP lookup includes the full address.

A blocked check may reflect a deliberate privacy setting. Keep that setting if intended. Retry a timeout under the same conditions. A stale result retains its original retrieval time. A missing value, an empty WebRTC result or a difference between two addresses cannot establish a leak or prove anonymity.

[Data handling and deletion](https://iphey.org/privacy) · [OpenAPI](https://iphey.org/openapi.json)
