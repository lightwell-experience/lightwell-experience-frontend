# Example — migrate: Repositories table → `LwDataView`

Worked trace of **migrating existing UI** onto kit roots. Companion to
[build-new.md](build-new.md) (the other way Kit gets used) and
[dissolution-map.md](dissolution-map.md).

**Source:** commit `872eb5d` (LWLP-6223). Before: `git show 872eb5d^:src/Pages/Lightwell/Repositories/RepositoriesTable.tsx`.
After: [RepositoriesTable.tsx](../../../../src/Pages/Lightwell/Repositories/RepositoriesTable.tsx)
plus [repositoryColumns.ts](../../../../src/Pages/Lightwell/Repositories/repositoryColumns.ts).
The page went from 492 to 300 lines, with no page cell renderers left.

## Order of work

1. **Inventory the page.** List every job the old page did by hand (table below).
2. **Finish the assembly first.** Each job with no kit owner landed in `LwDataView` /
   `componentsConfig` in the same change, before the page re-pointed: column model,
   cell actions, control cells, status registry, `emptyState.noData`. See
   [assembly completeness](../perspective.md#assembly-completeness--hydrate-dont-implement).
3. **Re-point the page.** Once the assembly does everything, the page diff is mechanical:
   it maps data to records and lists columns.
4. **Map leftovers.** `EmptyTableState` and `getSecurityLevelLabelStatus` had no callers left
   and moved to _Dissolved_. `ConnectRepositoryModal` still has other callers, so it moved to
   _Live until callers convert_ ([dissolution-map.md](dissolution-map.md)).

## Job map

| Job                    | Before (page owned it)                                                                                                   | After (kit owns it; page configures it)                                                                         |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| Table shell            | `Grid` → `Stack` → `LwCard` → `Table` / `Thead` / `Tbody` / `Tr` / `Td`                                                  | `<LwDataView columns items />`                                                                                  |
| Column headers + help  | `columnHeaders[]` with `width: 15`, `DescriptionList` tooltip JSX                                                        | Registry columns by name (`'securityLevel'`, …); help is data in `componentsConfig.columns`; no widths          |
| Repository cell        | `Flex` > `Icon` + link `LwButton` + `LwLabel techPreview` + `Content small` + clickable `Label` wrapped in a modal shell | One column spec: `cell: { type: 'link', detail, icon, status, popover, action }`                                |
| Security level         | `getSecurityLevelLabelStatus()` + `capitalize()` → `<LwLabel status>`                                                    | `statusLabel` cell type; record holds the raw `security_level`; status registry supplies look and text          |
| Email alerts           | Raw `Switch` + per-row `LwSkeleton` + disabled logic                                                                     | Control cell `{ kind: 'switch', isBusy, isDisabled, disabled: 'emailAlertsPending' }` + `onItemToggle`          |
| Pagination             | `page` state, `slice()`, two `Pagination`s, `<Hide hide={count < 10}>`                                                   | `pagination={{ perPage, onPerPageSelect }}`; the assembly pages and hides itself when one page fits             |
| Loading                | `<Hide hide={!isLoading}>` + `SkeletonTable` in a second card                                                            | `isLoading`; shell stays mounted                                                                                |
| Empty (no entitlement) | `EmptyTableState` component                                                                                              | `emptyState={{ noData: membersOnlyEmptyState }}` (icon, title, footer links)                                    |
| Connect modal          | Modal shell cloned its `Label` trigger and owned open state                                                              | Cell `action` (`opens: 'dialog'`) → `onItemSelect(item, 'connect')`; modal is controlled (`isOpen` / `onClose`) |
| Styling                | `createUseStyles`, `spacing.*`, `text.fontWeightBold`                                                                    | None on the page                                                                                                |

## After — what the page still writes

Records: raw data under column names (excerpt).

```tsx
const items = useMemo(
  () =>
    sortedRepositories.map((repository) => {
      const { uuid, name, content_type, security_level, package_count, version_count } = repository;
      const displayName = formatRepositoryName(content_type, security_level, name);
      return {
        id: uuid,
        repository: displayName,
        description: getRepositoryDescription(content_type, security_level),
        contentType: content_type,
        ecosystem: getEcosystemFromContentType(content_type),
        securityLevel: security_level,
        packages: package_count,
        versions: version_count ?? 0,
        connectLabel: `Connect to ${displayName}`,
        // …tech preview + email alert fields
      };
    }),
  [sortedRepositories, isDemo, isRepoSubscribed, pendingEventType],
);
```

Columns: registry names plus page specs (`repositoryColumns.ts`, excerpt).

```ts
export const getRepositoryColumns = ({
  showEmailAlerts,
  isEmailAlertsBusy,
  isEmailAlertsDisabled,
}) => [
  {
    key: 'repository',
    header: 'Repository',
    cell: {
      type: 'link',
      detail: 'description',
      icon: 'contentType',
      status: 'techPreview',
      popover: 'techPreviewPopover',
      action: {
        key: 'connect',
        kind: 'button',
        label: 'connectLabel',
        opens: 'dialog',
        icon: CodeIcon,
      },
    },
  },
  'ecosystem',
  'securityLevel',
  'packages',
  'versions',
  {
    key: 'emailAlerts',
    header: 'Email alerts',
    cell: { control: { kind: 'switch' /* … */ } },
    isShown: showEmailAlerts,
  },
];
```

The return: one header, one assembly.

```tsx
<PageSection hasBodyWrapper={false}>
  <LwDataView
    aria-label='Lightwell repositories table'
    ouiaId='lightwell-repositories-table'
    columns={columns}
    items={items}
    isResident
    isLoading={isLoading}
    pagination={{ perPage, onPerPageSelect }}
    emptyState={{ noData: membersOnlyEmptyState }}
    onItemSelect={onItemSelect}
    onItemToggle={onItemToggle}
  />
  {connectRepository ? (
    <ConnectRepositoryModal
      isOpen
      onClose={() => setConnectRepository(undefined)}
      repository={connectRepository}
    />
  ) : null}
</PageSection>
```

## Takeaways

- Data hooks, breadcrumbs, notification prefs and modals stayed as they were. Only
  presentation moved.
- Beacon and Submissions took a mechanical rename in the same commit (the column model's
  `header`). Expect that when an assembly API grows; keep those edits mechanical.
- The next page to migrate starts from the same registry: `'ecosystem'`, `'securityLevel'`,
  `'packages'`, `'versions'` already read the same everywhere.
