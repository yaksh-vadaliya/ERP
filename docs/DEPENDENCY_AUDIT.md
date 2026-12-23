# Dependency audit, 24 December 2026

`npm audit --omit=dev` went from 13 findings (1 critical, 9 high, 2 moderate, 1 low) to 0.

"Applied" means an attacker could reach the problem in this app, not only that the package was installed.

| Package | Applied to this app? | What was done |
| --- | --- | --- |
| `zod` 3.25.76 (high) | **Yes.** A signed-in user could send a 1 MB list of bad rows. One request created 1.4 million errors and used about 380 MB of memory. | Upgraded to 4.6.7 **and** gave every list a maximum length. The upgrade alone does not fix it: Zod only stops early when the list has a `.max()`. |
| `zod-to-ts` (high) | No. Listed only because it used `zod`. | Gone; Astro 7 does not use it. |
| `astro` 5.18.2 (critical, 13 advisories) | No. See below. | Upgraded to 7.5.3. |
| `sharp` (high) | No. It handles images during the build, and this site has no images for Astro to process. | Now 0.35.6, through Astro. |
| `svgo`, `css-select`, `css-what`, `domutils` (high and moderate) | No. Astro only runs `svgo` when SVG optimisation is turned on, and it is not. | `overrides` in the root `package.json`, because no `svgo` release uses the fixed versions yet. |
| `esbuild` (low) | No. Only its own development server on Windows is affected, and Astro does not use that server. | Now 0.28.2. |
| `prisma`, `@prisma/config`, `effect`, `deepmerge-ts` (high) | No. They only read our own Prisma configuration, from the command line. | Prisma stays on 6.19.3. `overrides` supply the fixed `effect` and `deepmerge-ts`. |

## Why the Astro advisories did not apply

The site is built to static files and served by nginx, so no Astro code runs when a visitor makes a request.

- **AVIF code execution (critical), image endpoint:** the site has no Astro images and does not use `@astrojs/node`.
- **Host header SSRF, `base` authorization bypass, server island replay:** these need a running Astro server, middleware or server islands.
- **The cross-site scripting advisories:** these need visitor input in `define:vars`, slot names, spread attributes, transition settings, dynamic tags or MDX. The pages use none of these; each one only places a React component in a layout.

## Why Prisma was not upgraded

Prisma 7 does not support MongoDB, and Prisma 8 lists it as Early Access. Remove the `@prisma/config` override when Prisma moves to a version that includes the fixes. Remove the `svgo` override when `svgo` depends on `css-select` 7 or later.

## Changes to know about

- **Updates and defaults:** in Zod 4, `.partial()` fills in default values, so changing a customer's name would have blanked their phone and GSTIN. Update schemas now use `partialForUpdate` in `packages/shared/src/schemas/partial.ts`. Do not use `.partial()` on a schema that has defaults.
- **List limits:** invoices, orders, receipts, credit notes and payments accept at most 1,000 rows. Give every new list a `.max()`; a unit test checks the shared schemas.
- **Identifiers:** Zod 4 rejects malformed UUIDs such as `00000000-0000-0000-0000-000000000001`. The identifiers Prisma creates are valid.
- **Error text:** the per-field `details` in API errors are worded differently, for example "Invalid input: expected string, received undefined" instead of "Required".
- **Node:** Astro 7 needs Node 22.23.4 or later. The Dockerfiles use `node:22-alpine`, so pull a current image before building.
- **Safari:** `cssTarget` in `apps/web/astro.config.mjs` keeps the `-webkit-backdrop-filter` prefix that the new build would otherwise drop.
- **`astro dev` under a coding agent:** Astro 7 moves the server to the background. Set `ASTRO_DEV_BACKGROUND=1` to keep it in the foreground, or stop it with `astro dev stop`.

## Not covered

- Development packages still have 3 findings (2 critical, 1 moderate) in `vitest` 3 and its packages `tinypool` and `@vitest/mocker`. They are not in the production audit. The fix is a major `vitest` upgrade.
- The integration and Playwright tests were not run, because no separate test database was available.
