import { Flex } from '@patternfly/react-core';
import { useMemo } from 'react';

import { LwDataView, type LwDataViewItem } from 'kit/components/assemblies';
import { RepositoryPackageReleaseInfo } from '../../../../services/Content/ContentApi';
import PackageVersionTitle from '../components/PackageVersionTitle';
import type { PackageCoordinate } from '../types';
import { formatReleaseCopyText, formatReleaseDate } from '../utils/format';
import { lightwellReleaseNum, toLightwellRelease } from '../utils/versions';
import { RELEASE_COLUMNS } from './packageDetailColumns';

type PackageReleasesTabProps = {
  version: string;
  builds: RepositoryPackageReleaseInfo[];
  packageCoordinate: PackageCoordinate;
  isLoading?: boolean;
};

/** One build as a data-view record: the release copies its install coordinate. */
const toReleaseRecord = (
  build: RepositoryPackageReleaseInfo,
  packageCoordinate: PackageCoordinate,
  isLatest: boolean,
): LwDataViewItem => {
  const release = toLightwellRelease(build);
  return {
    id: release,
    release: { text: release, copy: formatReleaseCopyText(packageCoordinate, release) },
    releaseStatus: isLatest ? 'latest' : undefined,
    date: formatReleaseDate(build.created_at),
  };
};

const PackageReleasesTab = ({
  version,
  builds,
  packageCoordinate,
  isLoading = false,
}: PackageReleasesTabProps) => {
  const items = useMemo(
    () =>
      builds
        .filter((build) => !!build.release)
        .sort((a, b) => lightwellReleaseNum(b.release) - lightwellReleaseNum(a.release))
        .map((build, index) => toReleaseRecord(build, packageCoordinate, index === 0)),
    [builds, packageCoordinate],
  );

  return (
    <Flex direction={{ default: 'column' }} gap={{ default: 'gapMd' }}>
      <PackageVersionTitle name={packageCoordinate.name} version={version} descriptor='Releases' />
      <LwDataView
        aria-label={`Releases for ${version}`}
        ouiaId='lightwell-package-releases-table'
        // The tab sits inside the package detail card.
        isCardless
        columns={RELEASE_COLUMNS}
        items={items}
        isLoading={isLoading}
        emptyState={{
          noData: {
            titleText: 'No releases for this version',
            bodyText:
              'Lightwell has not published a release for this version yet. Select a different version to see its releases.',
          },
        }}
      />
    </Flex>
  );
};

export default PackageReleasesTab;
