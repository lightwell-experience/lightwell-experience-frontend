import type { LwDataViewColumn } from 'kit/components/assemblies';

/**
 * Repository view column catalog (D31). Each `key` names a record field. `name` and
 * `last_updated` are also the API sort fields, so the controlled `sort` key is the URL
 * param as-is. Versions and latest releases are `list` cells: the first entry, then the
 * rest when the row is expanded (one toggle per row); entries carrying `copy` render as
 * copy labels. Latest release shows only on repositories with backported fixes.
 */
export const getPackageColumns = ({
  showReleaseColumn,
}: {
  showReleaseColumn: boolean;
}): LwDataViewColumn[] => [
  { key: 'name', header: 'Package', cell: { type: 'link' }, props: { isSortable: true } },
  { key: 'versions', header: 'Version', cell: { type: 'list' } },
  {
    key: 'releases',
    header: 'Latest release',
    cell: { type: 'list' },
    isShown: showReleaseColumn,
  },
  {
    key: 'last_updated',
    header: 'Last updated',
    cell: { type: 'timestamp' },
    props: { isSortable: true, defaultSortDirection: 'desc' },
  },
];
