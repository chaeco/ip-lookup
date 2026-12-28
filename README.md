# @chaeco/ip-lookup

Look up the current public IP or a specific IPv4/IPv6 address through one Node.js API. Twelve public provider adapters share a result type, while each lookup mode keeps its own rotation. An optional IPLocate offline supplement can fill missing country and network fields after a successful lookup. Missing facts stay unknown.

[![npm](https://img.shields.io/npm/v/@chaeco/ip-lookup.svg)](https://www.npmjs.com/package/@chaeco/ip-lookup) [![MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

**[简体中文](./README.zh-CN.md) · [Docs site](https://chaeco.github.io/ip-lookup/en/) · [Changelog](./CHANGELOG.md)**

[Install](#installation) · [Quick start](#quick-start) · [API](#api) · [Built-in providers](#built-in-providers) · [Offline supplement](#offline-supplement) · [Custom provider](#custom-providers) · [Development](#development)

<details open>
<summary><strong>Architecture · from lookup to a normalized result</strong></summary>

```mermaid
flowchart LR
  Self["lookupSelf()"] --> Cursor
  Ip["lookupIp(ip) / lookup(ip)"] --> Validate{"Valid IPv4 or IPv6?"}
  Validate -->|No| Invalid["TypeError; no request"]
  Validate -->|Yes| Cursor["Filter providers by mode; start at that mode's cursor"]
  Cursor --> Request["Request one provider and parse its response"]
  Request --> Check{"Returned a valid IP?"}
  Check -->|Yes| Success["Return normalized fields + source; advance mode cursor"]
  Check -->|Request or parse failed| Next{"Another compatible provider?"}
  Next -->|Yes| Request
  Next -->|No| Error["IpLookupError with failure reasons"]
```

One compatible provider is tried at a time. The first valid result wins; results from different providers are **not** merged. An optional [offline supplement](#offline-supplement) can fill fields that remain missing after the winning provider returns; it never overrides provider values. `lookup()` without an argument takes the self path.

</details>

## Installation

```bash
npm install @chaeco/ip-lookup
```

Node.js 18+ · ESM import · TypeScript declarations included · Axios runtime dependency; the optional `./iplocate` entry also uses `mmdb-lib`.

## Quick start

```ts
import { createIpLookupPlugin, IpLookupError } from '@chaeco/ip-lookup'

const lookup = createIpLookupPlugin()

try {
  const current = await lookup.lookupSelf()
  console.log(current.ip, current.provider)
  const result = await lookup.lookupIp('8.8.8.8')
  console.log(result.country ?? 'unknown', result.isProxy ?? 'unknown')
} catch (error) {
  if (error instanceof IpLookupError) {
    console.error(error.reasons)
  } else {
    throw error
  }
}
```

These calls reach public providers. The [documentation example](https://chaeco.github.io/ip-lookup/en/#demo) instead uses reserved documentation IPs and sends no lookup requests.

## API

<details>
<summary><strong>Factory, instance methods, and options</strong></summary>

### `createIpLookupPlugin(options?)`

Returns an `IpLookupPlugin`. You can also use `new IpLookupPlugin(options?)`.

| Option       | Type                          | Default            | Meaning                                                                                   |
| ------------ | ----------------------------- | ------------------ | ----------------------------------------------------------------------------------------- |
| `timeout`    | `number`                      | `8000`             | Milliseconds per provider request, **not** the total time across providers                |
| `startIndex` | `number`                      | `0`                | Starting cursor within each compatible list; a safe integer wraps within the list         |
| `providers`  | `readonly IpLookupProvider[]` | `defaultProviders` | Replaces the built-ins, in the order supplied                                             |
| `supplement` | `IpLookupSupplement`          | none               | Optional post-lookup enricher; only fills missing fields, never overrides provider values |

### `plugin.lookupSelf()`

Look up the public IP seen by the remote provider.

### `plugin.lookupIp(ip: string)`

Look up the supplied IPv4 or IPv6 address, after trimming and syntax validation. Both methods return `Promise<IpLookupResult>`. `plugin.lookup(ip?)` selects the same paths.

Runtime exports: `IpLookupPlugin`, `IpLookupError`, `createIpLookupPlugin`, `defaultProviders`. Type exports: `IpLookupResult`, `IpLookupProvider`, `IpLookupOptions`, `IpLookupContext`, `IpLookupMode`, `IpLookupSupplement`, `ProviderResponseType`.

</details>

<details>
<summary><strong>Result fields and how to read unknown values</strong></summary>

### `IpLookupResult`

| Fields                                                 | Type       | Meaning                                                  |
| ------------------------------------------------------ | ---------- | -------------------------------------------------------- |
| `ip`, `provider`                                       | `string`   | Returned address and provider identifier                 |
| `raw`                                                  | `unknown`  | Original provider response; treat it as external data    |
| `country`, `countryCode`, `region`, `city`, `timezone` | `string?`  | Optional geographic context                              |
| `isp`, `organization`, `asn`                           | `string?`  | Optional network data; ASN omits the `AS` prefix         |
| `latitude`, `longitude`                                | `number?`  | Optional approximate coordinates                         |
| `isProxy`, `isVpn`, `isTor`                            | `boolean?` | Optional provider assessments, not a complete risk check |

A field can be missing or `undefined`. Explicit `false` is a provider answer; missing means unknown. Do not turn it into `false` or use it as the sole security decision. Location is an estimate, not a device location.

</details>

<details>
<summary><strong>Errors, retries, and privacy</strong></summary>

### Error Handling

Invalid address syntax rejects with `TypeError` before any request. Unsupported lookup modes or exhaustion of the compatible list reject with `IpLookupError`; `reasons` records failed attempts in order (or explains that there is no compatible provider). Failover happens on a failed request, failed parse, or an invalid returned IP. Missing optional metadata alone does not trigger failover.

An explicit address is sent to each provider attempted; self lookups expose the caller's public egress address to that provider. Review your provider's terms, quotas, retention policy and data handling before use. Do not log raw provider responses by default.

</details>

## Built-in Providers

<details>
<summary><strong>All twelve adapters and supported modes</strong></summary>

| Provider         | Current IP | Specific IP | Response |
| ---------------- | ---------- | ----------- | -------- |
| ip.sb            | Yes        | Yes         | JSON     |
| ipwhois          | Yes        | Yes         | JSON     |
| freeipapi        | Yes        | Yes         | JSON     |
| DB-IP            | Yes        | Yes         | JSON     |
| GeoJS            | No         | Yes         | JSON     |
| ipapi.is         | Yes        | Yes         | JSON     |
| ipify            | Yes        | No          | JSON     |
| Cloudflare Trace | Yes        | No          | Text     |
| country.is       | Yes        | Yes         | JSON     |
| ipwho.is         | Yes        | Yes         | JSON     |
| ipquery.io       | Yes        | Yes         | JSON     |
| ident.me         | Yes        | No          | JSON     |

Coverage, quotas, availability, and optional fields vary by provider. Both modes advance independent cursors only after a success.

</details>

## Offline Supplement

<details>
<summary><strong>Fill missing country and network fields from local IPLocate databases</strong></summary>

The optional `@chaeco/ip-lookup/iplocate` entry reads user-provided MMDB files from the free [IPLocate.io databases](https://github.com/iplocate/ip-address-databases). The files are not included in this package, and the lookup path never downloads them. The data is updated daily upstream and licensed CC BY-SA 4.0; attribution with a link to [IPLocate.io](https://www.iplocate.io) (for example, "IP address data powered by IPLocate.io") is required where the data is used.

Download the files manually (the repository stores them with Git LFS, so use `media.githubusercontent.com`; `raw.githubusercontent.com` returns only the LFS pointer) or use the [updater](#updating-the-databases) below:

```bash
curl -L -o ip-to-country.mmdb https://media.githubusercontent.com/media/iplocate/ip-address-databases/main/ip-to-country/ip-to-country.mmdb
curl -L -o ip-to-asn.mmdb https://media.githubusercontent.com/media/iplocate/ip-address-databases/main/ip-to-asn/ip-to-asn.mmdb
```

```ts
import { createIpLookupPlugin } from '@chaeco/ip-lookup'
import { iplocateSupplement } from '@chaeco/ip-lookup/iplocate'

const lookup = createIpLookupPlugin({
  supplement: iplocateSupplement({
    countryPath: './ip-to-country.mmdb',
    asnPath: './ip-to-asn.mmdb',
  }),
})
```

After a network provider returns a valid IP (including in `lookupSelf()`), the supplement fills only missing `country`, `countryCode`, `asn`, and `organization` fields. It never overrides fields returned by the provider and keeps `provider`, `ip`, and `raw` unchanged. The databases contain no city, region, coordinates, timezone, or proxy/VPN/Tor flags. Pass either path alone if you only need one database; loading or reading a missing or invalid file throws.

### Updating the databases

The query path stays offline; run the optional updater explicitly from a scheduler or deployment script:

```bash
npx ip-lookup-update-iplocate --dir ./data
```

```ts
import { updateIplocateDatabases } from '@chaeco/ip-lookup/iplocate/update'

const results = await updateIplocateDatabases({ directory: './data' })
```

The updater sends a conditional request using the ETag saved in `ip-to-*.mmdb.etag`. On `304 Not Modified` it leaves the file untouched. Otherwise it downloads to a temporary file, validates the MMDB file with `mmdb-lib`, and atomically renames it over the old file; download or validation failures keep the previous file. Options: `directory` (defaults to the current directory), `country` / `asn` to select databases, `timeout` (default 600000 ms), and `baseUrl` for a mirror. The CLI also accepts `--only country|asn`, `--timeout`, `--base-url`, and `--help`. Restart the process or recreate the plugin after an update so it loads the new files.

</details>

## Custom Providers

<details>
<summary><strong>Implement the typed adapter contract</strong></summary>

This is an illustrative endpoint; replace `example.com` with a service you control. Configure the provider URL yourself rather than accepting arbitrary destinations from callers.

```ts
import { createIpLookupPlugin } from '@chaeco/ip-lookup'
import type { IpLookupProvider } from '@chaeco/ip-lookup'

const provider: IpLookupProvider = {
  name: 'internal',
  modes: ['ip'],
  responseType: 'json',
  buildUrl: ({ ip }) => {
    const url = new URL('https://example.com/ip')
    url.searchParams.set('address', ip ?? '')
    return url.toString()
  },
  parse: (raw) => {
    const data = raw as { ip?: string; country?: string }
    return { ip: data.ip ?? '', country: data.country, provider: 'internal', raw }
  },
}

const lookup = createIpLookupPlugin({ providers: [provider], timeout: 3000 })
```

</details>

## Development

<details>
<summary><strong>Local quality and package checks</strong></summary>

```bash
npm ci
npm run format:check
npm run typecheck
npm run lint
npm test
npm run build
npm run check:release
npm run check:package
npm run check:website
```

Provider and supplement tests use mocks; Pages loads no public provider. [MIT license](./LICENSE).

</details>
