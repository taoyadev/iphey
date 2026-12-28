# iphey – What is my IP?

[Open iphey](https://iphey.org/) · Guide updated December 28, 2026

Open the homepage with JavaScript enabled to see **Your IP address** (IPv4 or IPv6). One bodyless POST to `/api/v2/connection` reads the address and available approximate location, network, HTTP protocol and TLS details from Cloudflare for that request. Basic browser properties are read locally and stay in the page. No provider lookup, active browser probe or application storage write runs on arrival. **Copy IP** copies only the address. **Hide** conceals address and network values.

Switch networks or VPNs, then choose **Refresh**. The previous successful observation and its time stay in this tab for comparison. **Check proxy, VPN and risk** makes a separate GET request that may send its IP to a provider.

| Question                                 | Where to start                                                                                          |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| What is known about an address I choose? | [Look up one IP](https://iphey.org/ip)                                                                  |
| Which operator is listed for AS13335?    | [Read the directory entry](https://iphey.org/asn/13335.md)                                              |
| What does this browser expose?           | [Open browser checks](https://iphey.org/#interactive-analysis), select a scope and choose **Run check** |
| What changed between two saved checks?   | [Compare on this device](https://iphey.org/compare.md)                                                  |

An assistant’s request measures its own connection. [Read the guide](https://iphey.org/docs.md) or [use the read API](https://iphey.org/api-reference.md).
