# Vesper Download Portal

Official web download portal for **Vesper** — an offline-first worship presentation and choir rehearsal platform.

- **Android Application Repository:** https://github.com/kzen390-debug/vesper
- **Website Repository:** https://github.com/kzen390-debug/vesper-downloads
- **Hosting:** Vercel (static frontend in `public/` + serverless release endpoint in `api/latest-release.js`)

## How Automatic Releases Work

1. When a new stable release is published in `kzen390-debug/vesper`, GitHub exposes it at `https://api.github.com/repos/kzen390-debug/vesper/releases/latest`.
2. `/api/latest-release` fetches the latest stable release (excluding drafts and prereleases), rejects debug/unsigned APKs, prefers `Vesper-latest.apk` when present, parses `SHA256SUMS.txt` when published, and caches the JSON response at Vercel's edge (`s-maxage=300, stale-while-revalidate=600`).
3. No APK binaries are stored in this repository, and no manual version edits or redeployments are needed when a new Vesper release is published.

## Project Structure

- `public/index.html` — Semantic, accessible portal markup with SEO & Open Graph metadata.
- `public/styles.css` — Mobile-first responsive styling (dark charcoal, warm ivory, muted gold).
- `public/app.js` — Fetches `/api/latest-release`, binds direct APK download links, copies SHA-256 checksums, and handles loading/error/unavailable states gracefully.
- `public/favicon.svg` — Minimalist Vesper emblem.
- `api/latest-release.js` — Vercel Serverless Function for dynamic GitHub Releases integration.
- `vercel.json` — Security headers (`HSTS`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`) and API edge caching.
- `tests/release-logic.test.mjs` — Zero-dependency Node unit tests (`npm test`).

## Local Validation

```bash
npm test
```

## Deployment & Maintenance

- Connected to Vercel from the `main` branch for automatic production deployments and pull-request preview deployments.
- No secrets or environment variables are required for public GitHub Releases access.
