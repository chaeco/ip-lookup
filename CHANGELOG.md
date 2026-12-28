# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.0] - 2026-12-28

### Added

- Add four public provider adapters: `country.is`, `ipwho.is`, `ipquery.io`, and self-only `ident.me`.
- Add the optional `@chaeco/ip-lookup/iplocate` entry and the `supplement` plugin option to fill missing `country`, `countryCode`, `asn`, and `organization` fields from user-provided IPLocate MMDB files without overriding provider values.
- Add the `@chaeco/ip-lookup/iplocate/update` updater and `ip-lookup-update-iplocate` CLI with ETag conditional requests, MMDB validation, atomic replacement, and failure rollback to the previous file.

## [0.1.4] - 2026-12-19

### Fixed

- Include original TypeScript in the published JS source map for debugging.
- Keep independent provider rotation for self and explicit-IP lookups.
- Reject invalid input before network access and retry compatible providers when a response has no valid address.
- Mark project-site examples as synthetic and distinguish unavailable risk flags from false values.
- Identify outgoing requests with the project name instead of a stale version from a different brand.
- Align the lockfile with the package and reject mismatched tags before publishing. Check the real ESM tarball offline.

## [0.1.3] - 2026-08-20

### Fixed

- **CI/CD pipeline** — dropped Node 18 from test matrix (vitest v4 requires Node 20+), added `.prettierignore` for `.github/` and `website/` directories.
- **First npm release** — publish to npm via `release.yml` workflow.

## [0.1.2] - 2026-08-19

### Fixed

- **`dist/` now committed** — `.gitignore` previously had a bare `dist` rule that prevented the build output from being tracked. Consumers installing via `npm install github:chaeco/ip-lookup` now receive the published artifacts.

## [0.1.1] - 2026-08-19

### Changed

- **Build system → Rollup** — replaced `tsc` emit with a unified `rollup` bundle (single ESM `dist/index.js` + bundled `dist/index.d.ts`). Relative source imports no longer need a `.js` extension; `moduleResolution` is now `bundler`.

### Added

- **Project website** — `website/` landing page (unified Chaeco dark-terminal style) with live terminal demo, provider capability matrix, usage tabs, and install CTA.
- **GitHub Pages workflow** — `.github/workflows/pages.yml` deploys `website/` to GitHub Pages.

## [0.1.0] - 2026-08-19

### Added

- **IP lookup plugin** — `IpLookupPlugin` class with `lookupSelf()` / `lookupIp()` methods
- **Provider rotation** — automatic fallback to next compatible provider on failure, cursor-based round-robin
- **8 built-in providers** — ip.sb, ipwhois, freeipapi, DB-IP, GeoJS, ipapi.is, ipify, Cloudflare Trace
- **Unified result model** — `IpLookupResult` with IP, country, region, city, ISP, ASN, coordinates, proxy/VPN/Tor flags, and raw response
- **Custom provider support** — implement `IpLookupProvider` interface for custom data sources
- **Error handling** — `IpLookupError` with per-provider failure reasons
- **Coverage-gated tests** — 51 tests, 98% statement coverage, 90% thresholds
- **ESM-only build** — TypeScript 6, ES2022 target, NodeNext module resolution
