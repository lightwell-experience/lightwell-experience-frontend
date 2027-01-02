# Example — build new: a list page and a kit unit from kit roots

Worked trace of **building new UI** with Kit. Companion to
[migrate-repositories-data-view.md](migrate-repositories-data-view.md) (the other way Kit
gets used). Rules live in [SKILL.md](../SKILL.md); this file shows the order of work.

New UI has no "before". Start from the kit, not from a similar page: outline the return,
configure roots, hydrate from data. If a root can't do what the page needs, extend the kit
first (part 2).

## Part 1 — a new list page

Every block below is quoted from a live call site, so the APIs are current.

### 1. Outline the return

One header, one body assembly. Write it before the data wiring
([return-as-spec](../SKILL.md#return-as-spec)).

```tsx
// RepositoriesTable.tsx
return (
  <>
    <LwPageHeader>
      <PageChromeSlots>
        <PageChromeSlot>
          <PageTitleStack title='Repositories' description='…' ouiaId='lightwell-header' />
        </PageChromeSlot>
      </PageChromeSlots>
    </LwPageHeader>
    <PageSection hasBodyWrapper={false}>
      <LwDataView columns={columns} items={items} isLoading={isLoading} /* … */ />
    </PageSection>
  </>
);
```

A plain title stack can use the slot shortcut instead:
`<LwPageHeader title='…' description='…' />` ([KitDemo.tsx](../../../../src/Pages/Lightwell/KitDemo/KitDemo.tsx)).

### 2. Columns: registry names first

Columns that already read the same everywhere live in `componentsConfig.columns`
([components.config.ts](../../../../src/kit/components/components.config.ts)). List them by name.
Write a spec only for what is new to this page, in a `<domain>Columns.ts` next to the page.

```ts
// repositoryColumns.ts
[
  {
    key: 'repository',
    header: 'Repository',
    cell: { type: 'link', detail: 'description', icon: 'contentType' },
  },
  'ecosystem',
  'securityLevel',
  'packages',
  'versions',
];
```

A spec used by a second page goes into the registry, not into a copy.

### 3. Records: raw data under column names

Records are flat. Values stay as the data names them (`securityLevel: security_level`);
the status registry turns `'remediated'` into the label. No JSX in records.

```tsx
// RepositoriesTable.tsx
items = repositories.map(({ uuid, content_type, security_level, package_count }) => ({
  id: uuid,
  ecosystem: getEcosystemFromContentType(content_type),
  securityLevel: security_level,
  packages: package_count,
}));
```

### 4. Loading, empty, error

| State             | Root                                                                   | Live call site                        |
| ----------------- | ---------------------------------------------------------------------- | ------------------------------------- |
| Table loading     | `LwDataView isLoading` (skeleton rows; toolbar and header stay)        | `RepositoriesTable.tsx`               |
| Non-table loading | `LwLoaded isLoaded={!isLoading} fallback={<LwSkeleton … />}` in place  | `Beacon.tsx` status summary donut     |
| Empty             | `emptyState={{ noData }}` (true empty) / `hasActiveFilters` (filtered) | `RepositoriesTable.tsx`, `Beacon.tsx` |
| Query error       | `if (isError) throw error;`, caught by `ErrorPage` in `LightwellApp`   | `RepositoriesTable.tsx`               |

```tsx
// Beacon.tsx — chrome stays mounted; only the body swaps
<LwLoaded
  isLoaded={!isLoading}
  fallback={
    <LwSkeleton
      width={`${SUMMARY_DONUT_SIZE}px`}
      height={`${SUMMARY_DONUT_SIZE}px`}
      screenreaderText='Loading status summary'
    />
  }
>
  <LwMetricsDonutChart /* … */ />
</LwLoaded>
```

### 5. Interaction: by key

Row clicks, cell actions and toggles report back with the record and the column key:
`onItemSelect(item, key)`, `onItemToggle(item, checked)`. The page maps them to navigation,
dialogs and mutations.

### What the page does not write

`Table` / `Thead` / `Tr` / `Td`, `Pagination`, `SkeletonTable`, column widths, `Flex` inside
cells, `spacing.*` / `pf-v6-u-*`, `createUseStyles`, an early-return spinner. If you
reach for one, the kit either already owns it or is missing it (part 2).

## Part 2 — a new kit unit: `LwLabelGroup`

Built for the [Kit demo](../../../../src/Pages/Lightwell/KitDemo/KitDemo.tsx) (LWLP-4399).
Source: [label-group.tsx](../../../../src/kit/components/primitives/label-group/label-group.tsx).

| Step                   | Decision                                                                                                                                                                                                 |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CHECK FIRST            | No kit unit groups labels. PF `LabelGroup` exists and already lays out and collapses ("N more", inline expand).                                                                                          |
| Which PF host, by name | [Label group](https://www.patternfly.org/components/label#label-group), not a custom flex row.                                                                                                           |
| Tier                   | One PF host → **primitive** (`primitives/label-group/`). Grouping or layout does not make an assembly.                                                                                                   |
| Defaults               | Empty `componentsConfig.labelGroup`. PF default pattern only.                                                                                                                                            |
| Subtract PF            | `overflowVariant="inline"` (default) passes straight through.                                                                                                                                            |
| Fill the gap           | `overflowVariant="popover"`: visible labels stay in the group; the rest sit behind an overflow `LwLabel` (PF `variant="overflow"`) in `addLabelControl`, opening an `LwPopover`. Same host, no unit CSS. |
| Rule 0                 | Logic wrap only. `lw-c-label-group` merges onto the `LabelGroup` root in both modes.                                                                                                                     |
| Consumers              | The demo, plus the shape `Beacon/components/PublishedVersions.tsx` hand-rolls today (PF `LabelGroup` + overflow `Label` + `Popover`). It is the next call site to re-point.                              |

```tsx
<LwLabelGroup numLabels={2} overflowVariant='popover'>
  <LwLabel status='validated' />
  <LwLabel status='techPreview' />
  <LwLabel status='remediated' />
  <LwLabel status='predisclosure' />
</LwLabelGroup>
```

Primitives skip the assembly doc tax (README + ROADMAP); a new **assembly** would write
those first ([assembly docs](../SKILL.md#assembly-docs-required-before-code)).
