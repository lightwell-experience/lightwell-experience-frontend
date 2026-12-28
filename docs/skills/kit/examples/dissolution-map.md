# Dissolution map — non-destructive migration

Companion to [examples.md](../examples.md), [perspective.md](../perspective.md),
and [beacon-header-kit-roots.md](beacon-header-kit-roots.md).

## Why two PRs (or two phases)

Kit-root migrations prove the **correct approach** by **replacing usages**, not by
deleting the old surface in the same change set.

| Phase            | What lands                                                                                          | Reviewer can validate                                                 |
| ---------------- | --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| **1 — Migrate**  | New kit roots + **page / app** call sites compose them; old domain files stay on disk **unchanged** | Behavior + approach; diff is kit + pages, not domain surgery          |
| **2 — Dissolve** | Delete unused domain shells + orphan CSS only                                                       | Net removal with **only** organization / consistency / dead-code wins |

Deleting already-built product components in the migrate PR makes review harder:
reviewers must re-learn what was removed while also judging the new kit path.
**Leave litter until a sweep** whose sole job is dissolution.

**Do not edit** unused domain component files in the migrate PR — not even to add
`UNUSED` banners. Kit + page rewiring is enough proof; the inventory below is the
checklist for the dissolve sweep.

## Rules

1. **Replace usages first** — pages/assemblies point at kit roots.
2. **Do not delete** unused domain files or product CSS in the migrate PR.
3. **Do not modify** unused domain TS/TSX shells in the migrate PR (no kit swaps,
   no `UNUSED` JSDoc on those files). Track them here instead.
4. **SCSS orphans** may get a short `UNUSED` comment above the rule block (styles
   are not product components).
5. **Dissolve later** — one sweep removes only entries on this map.
6. **HCC / chrome product shells that still own real behavior stay** until a
   dedicated migrate (e.g. `ExportMenu` PDF/export) — do not half-rewrite them
   as kit wrappers in this PR. Pure chrome with no special behavior is
   **composed on the page** from kit roots (`LwMenu`, `LwAlert`, …).

## Current inventory (Beacon / Lightwell kit-root migrate)

Empty. The Beacon sweep (LWLP-6227, LWLP-4401) removed every row; see **Dissolved**.
Add new leftovers here as migrate PRs create them.

### Dissolved

| Removed                                                                                                                                             | Successor                                                                                              | Ticket    |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | --------- |
| `src/Pages/Lightwell/Repositories/components/EmptyTableState.tsx` (+ test)                                                                          | `LwDataView emptyState={{ noData: { icon, titleText, children } }}`, composed on the Repositories page | LWLP-6223 |
| `getSecurityLevelLabelStatus` (`src/Pages/Lightwell/helpers.ts`)                                                                                    | `statusLabel` column type (status registry)                                                            | LWLP-6223 |
| `src/Pages/Lightwell/RemediatedDataWarning.tsx`                                                                                                     | `LwAlert`                                                                                              | LWLP-6227 |
| `Beacon/components/{SlaInfoPopover,PipelineView,StatusCard,CustomerIdSelect}.tsx`                                                                   | `LwPopover` + circle `LwButton` + `LwList`; `LwMetricsStepper`; Beacon page `LwMenu`                   | LWLP-6227 |
| `Beacon/components/VulnerabilityTable.tsx` (+ test)                                                                                                 | Beacon page `LwDataView` + `LwDrawer`                                                                  | LWLP-6227 |
| `styles/lightwell-beacon.scss` → `.lightwell-beacon-layout`, `.lightwell-beacon-table-area*`, `.lightwell-filter-panel*`, `.lightwell-filter-count` | `LwDrawer` / `LwDataView`                                                                              | LWLP-4401 |
| `styles/lightwell-beacon.scss` → `.lightwell-help-btn`, `.lightwell-pipeline*`, `.lightwell-status-card*`, `.lightwell-stat-*`                      | Removed earlier; rows retired in this sweep                                                            | LWLP-4401 |

`getEcosystemIcon` (`helpers.ts`) duplicates `componentsConfig.ecosystem` and is still live in Packages (`PackagesTable`, `PackageDetails`, `AdvisoryRemediationsTab`) — dissolves when those move to the registry.

### Live until callers convert

Domain shells that still earn their place because several callers share them. They are
not litter yet: leave them in place, convert callers one at a time, and delete the
file when the last caller is gone.

| Shell                                                                    | Callers left                                                                                                  | Successor                                                                                                          | Dissolves when                                                                                                                                                                                            |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/Pages/Lightwell/Repositories/components/ConnectRepositoryModal.tsx` | `RepositoriesTable` (from the `connect` cell action), `PackagesTable`, `PackageDetails`, `PackageOverviewTab` | `LwModal` + `ConnectRepositoryContent`; table rows open it through an `LwDataView` cell action (`opens: 'dialog'`) | No callers remain. LWLP-6223 made it controlled (`isOpen` / `onClose`), so it no longer re-implements open state or clones its trigger; it holds only the shared title, content and modal size / position |

### Not on this map (still live)

| Keep                                                  | Why                                                                  |
| ----------------------------------------------------- | -------------------------------------------------------------------- |
| `ExportMenu`                                          | HCC/chrome export + PDF — leave alone until that feature is migrated |
| Kit primitives / assemblies introduced in migrate PRs | The destination, not litter                                          |

## Marker pattern (SCSS only in migrate PRs)

```scss
/* UNUSED — successor: <kit root / call-site pattern>.
 * Slated for dissolution sweep. See kit/examples/dissolution-map.md */
```

When dissolving: delete the file/rules, drop the row from this table, and confirm no remaining imports / class references.
