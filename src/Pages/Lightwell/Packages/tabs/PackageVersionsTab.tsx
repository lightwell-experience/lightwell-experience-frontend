import { Flex } from '@patternfly/react-core';
import { useMemo } from 'react';

import { LwDataView, type LwDataViewItem } from 'kit/components/assemblies';
import { LwTitle } from 'kit/components/primitives';
import { RepositoryPackageReleaseInfo } from '../../../../services/Content/ContentApi';
import { formatReleaseDate } from '../utils/format';
import { VERSION_COLUMNS } from './packageDetailColumns';

type PackageVersionsTabProps = {
  currentVersion: string;
  versions: string[];
  latestReleases: RepositoryPackageReleaseInfo[];
  onVersionSelect: (version: string) => void;
};

/** One version as a data-view record; `id` is the version itself. */
const toVersionRecord = (
  version: string,
  currentVersion: string,
  releaseDates: Map<string, string>,
): LwDataViewItem => ({
  id: version,
  version,
  selection: version === currentVersion ? 'selected' : undefined,
  date: releaseDates.get(version),
});

const PackageVersionsTab = ({
  currentVersion,
  versions,
  latestReleases,
  onVersionSelect,
}: PackageVersionsTabProps) => {
  const items = useMemo(() => {
    const releaseDates = new Map(
      latestReleases.map((release) => [release.version, formatReleaseDate(release.created_at)]),
    );
    return versions.map((version) => toVersionRecord(version, currentVersion, releaseDates));
  }, [versions, currentVersion, latestReleases]);

  return (
    <Flex direction={{ default: 'column' }} gap={{ default: 'gapMd' }}>
      <LwTitle headingLevel='h2' size='lg'>
        Available versions
      </LwTitle>
      <LwDataView
        aria-label='Available versions'
        ouiaId='lightwell-package-versions-table'
        // The tab sits inside the package detail card.
        isCardless
        columns={VERSION_COLUMNS}
        items={items}
        isItemSelectable={(item) => item.id !== currentVersion}
        onItemSelect={(item) => onVersionSelect(item.id)}
        emptyState={{ noData: { titleText: 'No versions available' } }}
      />
    </Flex>
  );
};

export default PackageVersionsTab;
