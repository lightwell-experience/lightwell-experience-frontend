# Startup loading

How Lightwell loads inside the console shell, who owns each loading surface, and
what is left to optimize. Work tracked in LWLP-5991
(app PR #101, chrome PR #3843).

## Sequence

1. Chrome shell boots (sso config → fed-modules → user → feature flags → entitlements).
2. Chrome loads the Lightwell remote entry and vendor chunks.
3. Chrome renders its fallback: `AppPlaceholder` before auth, then the layout's
   `ScalprumComponent` fallback while the remote mounts.
4. `LightwellLayout` mounts the masthead, horizontal subnav, and breadcrumbs.
5. The remote mounts; `StartupGate` shows the app skeleton while permissions resolve.
6. Repositories data and notification preferences are already prefetched; content paints.

## Ownership

- **Chrome** (`insights-chrome`) owns the shell and in-layout fallbacks. Apps opt in via
  `src/app-config/` (`AppConfig { bundleId, loading: { shell, content }, page }`).
  Bundles without an entry keep the generic spinner.
  - `shell` is used by `AppPlaceholder` and the route Suspense fallback.
  - `content` is used inside the mounted layout, after the real subnav/breadcrumbs.
- **App** (`lightwell-experience-frontend`) owns `StartupSkeleton` (rendered by
  `StartupGate`), data prefetching, and the parallel terms check.

## Skeleton contract

The chrome fallback and the app skeleton share geometry so the hand-off is invisible:

- Shell variant reserves the subnav (45px) and breadcrumb row (33px).
- Header: title 240×36, description lines at y 352/376, action 150×37 at y 432,
  64px padding; header block 305px tall.
- Card: glass surface, 5 columns (`1fr 15% 15% 10% 10%`), 51px header row,
  104px body rows, card at y 557 with height 747 for six rows.
- These values live in chrome's `src/app-config/lightwell.tsx`; the app mirrors them
  in `StartupSkeleton`. Keep them in sync when either changes.

Chrome's layout, header, and breadcrumb styles are imported eagerly from
`src/styles/eager.ts` so the first paint is styled; the layout itself is a lazy chunk.

## Startup work in the app

- `StartupGate` waits for permissions, prefetches the repositories list and the
  notification preferences/subscriptions, then renders the table.
- Terms check starts immediately (`useTermsRequired()`) and runs in parallel with
  features/RBAC; `TermsGuard` only gates when the toggle is on.
- Notification queries use `staleTime: 30s` so the prefetched data is not refetched on
  mount. Mutations invalidate, so this does not delay saved changes.
- Icons are imported per file (`@patternfly/react-icons/dist/esm/icons/<name>`). App code
  compiles to CommonJS, so barrel imports could not be tree-shaken; the barrel alone shipped
  ~3,000 icon modules. An ESLint rule keeps the barrel out. This cut the shared vendor chunk
  from 937 KB to 110 KB gzip and RootApp's initial JS from ~1.25 MB to ~0.43 MB gzip.

## Styling note

App SCSS is prefixed with `.lightwellExperience` by `sassPrefix`, but chrome's Lightwell
layout never renders that class. App stylesheets outside `src/kit` therefore do not apply
inside chrome. Chrome-bound styles must live in `src/kit` (scoped to
`html.lightwell-v1-theme`), in chrome, or as inline/co-located styles that do not rely on
the prefix.

## Compatibility

- Additive in both directions: new chrome + old remote gets the configured fallback
  (old spinner otherwise); new remote + old chrome behaves as before.
- Breadcrumb defaults reproduce the replaced PF utilities exactly; the reserved row height
  is opt-in per page class.
- Lightwell page-shell values are duplicated from the app's
  `patternfly-base-overrides.css` so first paint matches the final layout. Remove the app
  copy once the chrome version carrying them is universal.

## Known opportunities (verified, not yet done)

- `@patternfly/react-core` is imported from its barrel while the app compiles to CommonJS,
  so every component module ships (~105 KB gzip chunk, ~400 modules). The systemic fix is
  ESM output (`module: ESNext`), which is blocked on
  `@redhat-cloud-services/tsc-transform-imports` failing under ESNext.
- PDF exposes (`BeaconPdfEntry`, `CoveragePdfEntry`) share chart chunks with the app, so
  victory (~323 KB) and PDF chunks load on every app start. Isolating them into their own
  build/remote removes that.
- Kessel chain is serial: features → workspace → checks (~0.7–1.2 s). Caching features
  across reloads lets RBAC start immediately.
- Chrome's Lightwell nav evaluates each item with its own `/features/` request (5 identical
  calls, queued up to ~2 s). Deduplicate or cache.
- Chrome shell boot chain (~1.7 s) is serial and shell-owned.

Measured on an authenticated stage reload: layout shift 0.068 → ~0.0003; terms off the
critical path (~0.2–0.3 s; dev timings vary); notification columns ready with the table.
