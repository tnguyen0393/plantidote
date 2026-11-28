# Plantidote

A plant personality quiz. Eleven picture questions, six live types, and up to five indoor plants that pass the hard filters. Each pick is labeled easy, moderate, or challenging. The site is a static Next.js export for Cloudflare Pages.

## Scripts

```bash
npm ci
npm test
npm run lint
npm run typecheck
npm run build
```

`npm run build` writes the static site to `out/`. No extra step is required. Node 22.

## Deploy

The Cloudflare Pages project `plantidote` is Git-connected (production branch `main`, previews for other branches). Pages runs `npm run build` and publishes `out/`.

To deploy the `out/` directory by hand:

```bash
npx wrangler pages deploy out --project-name plantidote
```

`wrangler.toml` only names the project and the output directory.

## Quiz

Answers travel in the `a` query on `/result/<type>/`, so a result link can be reloaded or shared. Runtime scoring is `src/lib/scorer-v4.ts`, a port of `reference/python/v4/scorer_v4.py` (quiz spec v4.0.0). Hard safety filters still call `src/lib/scorer.ts`, the v3.1 port. `npm test` runs the TypeScript suites, including the v4 golden cases and the v3.1 cases in `tests/expected.json`, then the v4 Python reference tests. Regenerate the v3.1 file with `python3 scripts/generate-expected.py`.

## Fonts and photos

Fraunces and Nunito Sans are self-hosted from `public/fonts/` under the SIL Open Font License (`OFL-Fraunces.txt`, `OFL-NunitoSans.txt`). Art and font provenance is `public/art/LICENSES.md`. Plant photos keep their author, license link, and source link on every page that shows them.

## Docs

- `docs/data-contracts.md` — plants, scoring, affiliate slot, routes
- `docs/design-tokens.md` — palette and contrast ratios
