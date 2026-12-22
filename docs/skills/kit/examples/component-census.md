# Component census — kit conversion targets (LWLP-4396)

Companion to [dissolution-map.md](dissolution-map.md) and the
[data-view ROADMAP](../../../../src/kit/components/assemblies/data-view/ROADMAP.md).
This lists what is left between the app and "pages are configuration". For each
remaining target it gives the kit unit to use, whether that unit exists yet, and
what the target is waiting on.

**Snapshot:** `main` at `872eb5d` (2026-12-22, #120 merged). In-flight PRs are noted where
they change a row. Counts come from a script over `src/` that skips tests and
`src/kit/`, so treat them as approximate.

**Reading the tiers:**

- **Exists**: the kit unit is on `main`.
- **Donor**: the unit is built on the LWLP-6508 branch. Port it; don't rebuild it.
- **New**: no unit exists yet. Each one needs at least 2 consumers before it earns a kit unit.

---

## 1. Tables (phase 1, LWLP-5891)

| Surface                | File                                                                                          | State                                                    | Ticket                                                                       |
| ---------------------- | --------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Beacon vulnerabilities | `Beacon/Beacon.tsx`                                                                           | Done (`LwDataView`)                                      | —                                                                            |
| Submission packages    | `Submissions/components/SubmissionPackagesTable.tsx`                                          | Done                                                     | —                                                                            |
| Repositories list      | `Repositories/RepositoriesTable.tsx`                                                          | Done (#120)                                              | LWLP-6223                                                                    |
| Repository view        | `Packages/PackagesTable.tsx`                                                                  | PR #127                                                  | LWLP-7918                                                                    |
| Package detail tabs    | `Packages/tabs/Package{Versions,Releases,Remediations}Tab.tsx`, `AdvisoryRemediationsTab.tsx` | Raw `Table`                                              | LWLP-7919                                                                    |
| Submissions list       | `Submissions/components/SubmissionsTable.tsx`                                                 | Raw `Table`, `SkeletonTable`, `WarningModal`             | LWLP-6225 (Jira says Review, but `main` is unconverted)                      |
| Lens package coverage  | `Lens/components/PackageCoverageTable.tsx`                                                    | Raw `DataView` and filters; the donor has the conversion | LWLP-6224                                                                    |
| Lens tracked files     | `Lens/components/TrackedFilesTable.tsx`                                                       | New in PR #111, already on `LwDataView`                  | —                                                                            |
| PDF tables             | `Beacon/pdf/BeaconPdfTemplate.tsx`, `Lens/pdf/CoveragePdfTemplate.tsx`                        | Raw `Table`                                              | **Out of scope.** These render through crc-pdf-generator; revisit separately |

## 2. Kit gaps, by number of consumers

| Capability                                                    | Raw PF today                                      | Consumers                                                                                                                              | Tier                                                           | Kit target                                                                             | Ticket                |
| ------------------------------------------------------------- | ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- | -------------------------------------------------------------------------------------- | --------------------- |
| Description list                                              | `DescriptionList*`                                | 6: Beacon, `PackageSidebar`, `AdvisoryOSVTab`, `AdvisoryOverviewTab`, `AdvisoryDetailsSkeleton`, `PartialMatchDetailsPanel`            | Donor                                                          | `LwDescriptionList` + `LwValue type`; drawer `panelDetails`                            | LWLP-7959             |
| Drawer overlay                                                | `Backdrop`, `DrawerHead`, `DrawerPanelContent`, … | 4: `AdvisoryDetailsDrawer`, `AdvisoryDetailsPanel`, `SubmissionDrawer`, `PartialMatchDrawer`                                           | Donor (overlay mode, standard panel)                           | `LwDrawer` slots                                                                       | LWLP-6805             |
| Loading spinner                                               | `Spinner`, `Bullseye`                             | 7: `Loader`, `Submissions`, `SubmissionDetails`, `UploadSuccessStep`, `AnalysisProgress`, `NotificationPreferencesModal`, `ExportMenu` | Exists for body loading (`LwLoaded`); inline busy state is new | `LwLoaded`; `LwButton isBusy` / `LwMenu isBusy` for inline cases                       | LWLP-7963             |
| Timestamp (relative, with exact time)                         | `Timestamp` + dayjs                               | 3: `PackagesTable` (#127 replaces it), `PackageSidebar`, `RelativeTimestamp` (new in #111)                                             | Exists in #127 (`timestamp` cell); donor `LwValue`             | Column `type: 'timestamp'`; `LwValue type='timestamp'`                                 | LWLP-7918 / LWLP-7919 |
| File upload                                                   | `MultipleFileUpload*`, `HelperText*`              | 2: `components/FileUploadCard`, `Lens/components/ManifestUploadCard`                                                                   | New                                                            | `LwFileUpload` (primitive)                                                             | LWLP-7960             |
| Bar chart                                                     | `Chart`, `ChartBar`, `ChartAxis`, `ChartTooltip`  | 2: `Lens/charts/EcosystemBarChart`, `Submissions/components/SubmissionEcosystemChart`                                                  | New, in the metrics family                                     | `LwMetricsBarChart`                                                                    | LWLP-7961             |
| Donut chart                                                   | `ChartDonut`, `ChartLabel`                        | 1: `Lens/charts/MatchDonutChart`                                                                                                       | Exists (`LwMetricsDonutChart`)                                 | Replace usage                                                                          | LWLP-6224 / 6226      |
| Confirm modal                                                 | `WarningModal`                                    | 3: `SubmissionsTable`, `SubmissionDetails`, `UploadSuccessStep`                                                                        | Exists (`LwModal`)                                             | `LwModal` with a confirm variant once 2 call sites agree                               | LWLP-6226             |
| Breadcrumb                                                    | `PageBreadcrumb`, `Breadcrumb*`                   | 2: `PackagesTable`, `PackageDetails`                                                                                                   | New                                                            | `LwPageHeader` breadcrumb slot                                                         | LWLP-7962             |
| Label group with overflow                                     | `LabelGroup` + `Popover`                          | `PublishedVersions` (about 4 callers)                                                                                                  | New                                                            | `LwLabelGroup`                                                                         | LWLP-5813             |
| Icon and count cluster                                        | page CSS                                          | Beacon                                                                                                                                 | New                                                            | `LwIconGroup`                                                                          | LWLP-5811             |
| Truncate, Divider, ExpandableSection, Radio, `FormHelperText` | 1–2 each                                          | `CoverageReport`, `PackageDetails`, `AnalysisProgress`, `SubmissionDetails`, `PackageSidebar`, `NotificationPreferencesContent`        | Wait                                                           | Leave raw until a second consumer appears (Divider and Switch are scoped in LWLP-4228) | LWLP-4228             |

## 3. Page-local shells that duplicate the kit

Replace their usages, then dissolve each shell under the
[dissolution-map](dissolution-map.md) rules.

| Shell                                                                                                                                            | About this many callers | Successor                                                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------- | ------------------------------------------------------------------------------ |
| `Pages/Lightwell/components/LightwellEmptyState.tsx`                                                                                             | 6                       | `LwEmptyState` (root only; Footer and Actions stay as call-site children)      |
| `components/EmptyTableState/EmptyTableState.tsx`                                                                                                 | 2                       | `LwDataView emptyState`, or `LwEmptyState` outside tables                      |
| `components/EmptyTableDataView/EmptyTableDataView.tsx`                                                                                           | 1                       | `LwDataView emptyState`                                                        |
| `Pages/Lightwell/components/TermsGuard.tsx` (EmptyState tree)                                                                                    | —                       | Keeps its gate logic; renders `LwEmptyState`                                   |
| `components/Loader/index.tsx`, `components/StartupSkeleton.tsx`, `Packages/components/PackageDetailsSkeleton.tsx`, `AdvisoryDetailsSkeleton.tsx` | 3 / 3 / 1 / 1           | `LwLoaded` (default `LwSkeleton`); the chrome stays mounted                    |
| `Packages/components/CopyLabel.tsx`                                                                                                              | 5                       | `LwLabel copy` (#127); remaining callers convert in LWLP-7919                  |
| `components/Hide/Hide.tsx`                                                                                                                       | 3                       | Column `isShown` (#127 removes one caller); review the other two in LWLP-7919  |
| `Hooks/tables/useTableActiveState.ts`, `usePaginationLocalStorage.ts`                                                                            | 1 / 2                   | `LwDataView` derives the state; check after LWLP-6225                          |
| `components/ExportMenu.tsx` plus Beacon and Lens shells                                                                                          | 2                       | **Keep.** They do HCC export and PDF work (dissolution map, "Not on this map") |

### Kit config that holds product copy

- **`componentsConfig.alert`** sets the `LwAlert` default `title` to "This data is
  sensitive. Do not share or capture screenshots." So a bare `<LwAlert />` on
  the repository view renders product copy that lives in the kit. Product copy
  should stay with the product, and new kit units start from PF defaults. Fix: move
  the sensitive-data alert's copy to the call sites (or a small domain constant)
  and leave `alert` config empty. Follow-up; it predates the table work.

## 4. Styling debt

These clear on their own as files convert. Nothing here needs a dedicated
ticket except the stragglers listed under section 5.

- **JSS (`react-jss`), 11 files.** Most belong to Packages (7918 and 7919) and the
  Submissions drawer and details. The rest are `components/EmptyTableState`,
  `components/Loader`, and `components/UrlWithLinkIcon`. Once these reach zero, the
  `react-jss` dependency can go.
- **PF utility classes (`pf-v6-u-*`), 21 files.** About half sit in Packages and
  Lens and go with their conversions. The page-level ones (`StartupSkeleton`,
  `LightwellDemoContext`, `NotificationPreferencesModal`,
  `ConnectRepositoryContent`) are small LWLP-6226 follow-ups.
- **PF `Flex` / `Stack` / `Grid` inside page components, about 34 files.** Assessed
  per conversion. PF layout stays where it arranges landmark sections and goes
  where it arranges a component's own insides (SKILL, "PF layout scope").

## 5. Removable now (phase 3, independent of the stack)

Each group is a small PR off `main`. Every one was checked for importers, and
for peer dependencies where a package is involved.

| Group                                | Items                                                                                                                                                                                         | Ticket          |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| Dead Beacon shells (dissolution map) | `RemediatedDataWarning.tsx`, `Beacon/components/{SlaInfoPopover,PipelineView,StatusCard,CustomerIdSelect}.tsx`, `VulnerabilityTable.tsx` and its test                                         | LWLP-6227: #129 |
| Beacon orphan CSS (dissolution map)  | `styles/lightwell-beacon.scss`: `.lightwell-beacon-layout`, `-table-area`, `.lightwell-filter-panel*`, `.lightwell-filter-count`, plus the help-button, pipeline, status-card and stat rules  | LWLP-4401: #129 |
| Unused dependency                    | `@patternfly/react-catalog-view-extension`: no component is used anywhere; its only reference is a CSS import in `LightwellApp.tsx`. Remove the import and the package, then verify the build | LWLP-6227: #130 |
| Test-only file                       | `Pages/Lightwell/components/LightwellPageHeader.tsx` (replaced by `LwPageHeader`; only its test imports it)                                                                                   | LWLP-6227: #130 |
| Abandoned Lens metrics blocks        | `Lens/components/{CoverageSummaryBlock,EcosystemBreakdownBlock,MatchSummaryStats}.tsx` (the Lens redesign was abandoned)                                                                      | LWLP-6227: #130 |

**Keep, despite having no imports:** `victory` (it supplies the `victory-*` peers
of `@patternfly/react-charts`), `react-intl` (a direct runtime need, added in
`e00d04a`), and `react-content-loader`, `unleash-proxy-client` and
`@patternfly/react-drag-drop` (peers of frontend-components, the unleash React
client and component-groups respectively).

## 6. Waits on conversions

| Item                                                                                  | Unblocks when                                                                                                   |
| ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `Packages/components/CopyLabel.tsx`, `components/EmptyTableState/EmptyTableState.tsx` | LWLP-7919 converts the last callers                                                                             |
| `RelativeTimestamp.tsx` (#111)                                                        | LWLP-7919 moves `PackageSidebar` to `LwValue type='timestamp'`. Raise it on #111 now so it isn't copied further |
| `react-jss` dependency                                                                | The last JSS file converts (section 4)                                                                          |
| `useTableActiveState`                                                                 | Submissions list (LWLP-6225)                                                                                    |

## 7. Coordination: PR #111 (xbhouse)

#111 overlaps the stack in three places. None of these block it; they just set
the merge order.

- **`Packages/PackagesTable.tsx`.** #111 swaps the inline `Timestamp` for
  `RelativeTimestamp`; #127 rewrites the page and uses the kit `timestamp`
  column. Whichever merges second resolves the conflict, and the kit column
  should win.
- **`primitives/label/label.tsx`.** #111 adds a `coverageImproved` status (it
  follows the status registry, so that's fine); #127 adds `copy`. These are
  separate hunks and should auto-merge.
- **`data-view.tsx`.** #111 changes when focus moves to the empty state; #127
  changes sort and expansion. Separate regions.

## 8. Proposed order

1. **Now, in parallel with the stack:** the section 5 removals: #129 (Beacon
   sweep, LWLP-6227 and LWLP-4401) and #130 (unused dependency and page header).
2. **Port from the donor:** `LwDescriptionList` and `LwValue` (LWLP-7959; unblocks
   6 consumers and LWLP-7919), then the `LwDrawer` overlay (LWLP-6805,
   4 consumers).
3. **Tables:** LWLP-7919 (on #127), then the Submissions list (LWLP-6225),
   then Lens coverage (LWLP-6224, from the donor).
4. **New units, once their consumers convert:** `LwFileUpload` (LWLP-7960),
   `LwMetricsBarChart` (LWLP-7961), the `LwPageHeader` breadcrumb slot (LWLP-7962), then LWLP-5813 and
   LWLP-5811.
5. **After all of the above:** LWLP-6226 stragglers (utility classes, single-use
   PF), spinner and busy consolidation (LWLP-7963), dropping `react-jss`, then the refined demo (LWLP-4399) on the settled API.
