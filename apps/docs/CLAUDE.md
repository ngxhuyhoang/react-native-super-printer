# CLAUDE.md — `apps/docs`

This file provides guidance to Claude Code when working with files under `apps/docs/`. See the root
`CLAUDE.md` for repo-wide architecture and commands.

## Commands

`yarn workspace @super-printer/docs run dev` (defaults to port 3000 — pass `-p <port>` via
`yarn workspace @super-printer/docs run next dev -p <port>`, or `cd apps/docs && yarn next dev -p <port>`, if
that's taken), `yarn workspace @super-printer/docs run build`, `yarn workspace @super-printer/docs run
typecheck` (runs the `fumadocs-mdx` codegen + `next typegen` first, not a plain `tsc`).

## Architecture

Scaffolded with `create-fumadocs-app` (Next.js App Router + `fumadocs-mdx` + `fumadocs-ui`, the last currently
resolved via an `npm:` alias to `@fumadocs/base-ui` — don't "fix" that alias, it's intentional upstream).
Private, unpublished, not part of the `@super-printer/*` library dependency graph.

- Content lives in `apps/docs/content/docs/**/*.mdx`. Navigation/grouping is controlled by a `meta.json` per
  folder (`{"title": "...", "pages": ["---Separator---", "index", ...]}`) — omit it and Fumadocs falls back to
  filesystem/frontmatter ordering, which is rarely what you want.
- **One top-level content folder per `@super-printer/*` package** (e.g. `content/docs/core/`), each with its own
  `meta.json` using `---Guide---` / `---API Reference---` separators. Add a new folder + a `content/docs/meta.json`
  entry when a new package ships real functionality — don't pre-create folders for packages that don't exist yet.
- Fumadocs has **no built-in generator that turns a package's exported TS types into reference pages** (that
  association with TypeDoc is a common misconception) — only `fumadocs-typescript`'s `AutoTypeTable` component,
  which renders a single type as a table *inside* a page you still hand-write. API reference pages here are
  hand-authored MDX, not generated.
- `yarn build`/`yarn typecheck` at the root already cover `apps/docs` (it's a normal workspace member with
  `build`/`typecheck` scripts); `turbo.json` has a `@super-printer/docs#build` override for `.next/**` output
  since the global `build` task's default `outputs: ["lib/**"]` doesn't apply to it.

**i18n (English default + Vietnamese)**: every route lives under `app/[lang]/...`
(`fumadocs-core/i18n`'s `defineI18n` in `lib/i18n.ts`, `languages: ['en', 'vi']`). Translated MDX pages are
`<name>.mdx` (English, no suffix) + `<name>.vi.mdx` (Vietnamese) in the *same* folder. `meta.json` **is**
locale-suffixed the same way (`content/docs/sunmi/meta.json` + `meta.vi.json`), so adding or renaming a page
means editing **both** — miss the `.vi` one and the page silently vanishes from the Vietnamese sidebar. UI chrome (search, pagination, "edit on
GitHub", ...) is translated via `lib/translations/vi.ts`, wired in `lib/layout.shared.tsx` as
`i18n.translations().extend(uiTranslations()).add({ vi })` — do **not** pass the raw `i18n`/`translations`
objects as props into a layout component (`BaseLayoutProps.i18n`, etc.): they carry a `translations`
*function*, and passing a function into a Client Component prop crashes the build with "Functions cannot be
passed directly to Client Components." Only `i18nProvider(translations, lang)`'s *resolved* output is safe to
pass across that boundary.

**Known dev-only console error — do not chase it.** Switching language in the UI (`/en` → `/vi`, a *client-side*
navigation) logs `Encountered a script tag while rendering React component` once. Root cause is upstream and
not ours: `[lang]` is a segment of the *root* layout, so changing it remounts `RootProvider` on the client;
`next-themes` renders its anti-FOUC theme script as `React.createElement("script", …)`, and React 19 logs this
whenever such a tag is *created* client-side (`createInstance` in `react-dom-client.development.js`). Verified
harmless: the script is correctly in the SSR HTML on a real page load, exactly one copy exists in the DOM
afterwards, and the theme toggle + i18n both still work across the switch. It is **development-only** (the
`console.error` lives in react-dom's `.development.js`; production react-dom has no such warning). There is no
fix available: `next-themes` is a transitive dep of `@fumadocs/base-ui`, `0.4.6` (Mar 2025) is the newest
release and is unfixed, and the latest `@fumadocs/base-ui` still requires `^0.4.6`. Tracked upstream at
[next-themes#387](https://github.com/pacocoursey/next-themes/issues/387) /
[#385](https://github.com/pacocoursey/next-themes/issues/385) (same error hits shadcn-ui and heroui). Don't
suppress it and don't patch the dep for this — revisit only if `next-themes` ships a fix or fumadocs drops it.

`proxy.ts` combines the i18n middleware (`createI18nMiddleware`) with the pre-existing markdown
content-negotiation rewrite (`.md` suffix / `Accept: text/markdown` → the `/llms.mdx/docs/[lang]/...` content
route). Its `matcher` **must** exclude `/og`, `/llms.mdx`, `/llms.txt`, `/llms-full.txt` (alongside `/api`,
`/_next`) — those routes have their own `[lang]` dynamic segment (or are locale-agnostic) and get corrupted if
the generic i18n middleware also runs on them (it misreads `og`/`llms.mdx` as an unrecognized locale and
redirects/rewrites incorrectly — this was a real bug caught by curling every route after adding i18n, not by
typecheck or build, since Next only prerenders the *default* static params).
