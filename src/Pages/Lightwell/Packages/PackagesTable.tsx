import {
  AlertActionCloseButton,
  Breadcrumb,
  BreadcrumbItem,
  PageBreadcrumb,
  PageSection,
} from '@patternfly/react-core';
import { useRemoteHook } from '@scalprum/react-core';
import { useFlag } from '@unleash/proxy-client-react';
import { CodeIcon } from '@patternfly/react-icons/dist/esm/icons/code-icon';
import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useLightwellRepositoryPackagesQuery } from 'services/Content/ContentQueries';
import { RepositoryPackageItem } from 'services/Content/ContentApi';
import { getMockLightwellPackages } from '../mockPackages';
import {
  formatDistributionUrl,
  formatPythonDisplayUrl,
  formatRepositoryName,
  getEcosystemIcon,
  getRepositoryDescription,
  hasBackportedFixes,
  toLightwellEcosystem,
  isTechPreviewContentType,
} from '../helpers';
import {
  LIGHTWELL_USE_MOCK,
  lightwellPkgsPerPageKey,
  TECH_PREVIEW_DESCRIPTION,
  TECH_PREVIEW_LABEL_TEXT,
  TECH_PREVIEW_TITLE,
} from '../constants';
import { techPreviewLearnMoreLink, techPreviewPopoverContent } from '../techPreview';
import Loader from 'components/Loader';
import LightwellNotFound from '../components/LightwellNotFound';
import ConnectRepositoryModal from '../Repositories/components/ConnectRepositoryModal';
import { formatReleaseCopyText, getPackageCoordinate } from './utils/format';
import {
  compareReleasesDesc,
  pythonLightwellRelease,
  sortVersionsDesc,
  sortNpmVersionsDesc,
  stripLightwellVersionSuffix,
  toLightwellRelease,
} from './utils/versions';
import useLightwellRepository from '../../../Hooks/Lightwell/useLightwellRepository';
import { useLightwellNavigateTo } from '../../../Hooks/Lightwell/navigation/useLightwellNavigateTo';
import { useLightwellRootPath } from '../../../Hooks/Lightwell/navigation/useLightwellRootPath';
import { useLightwellPackagesParams } from '../../../Hooks/Lightwell/useLightwellPackagesParams';
import {
  lightwellPackagesSortQuery,
  type LightwellPackagesSortBy,
} from '../../../Hooks/Lightwell/lightwellPackagesParams';
import {
  LwButtonGroup,
  LwDataView,
  type LwDataViewItem,
  LwPageHeader,
  PageChromeSlot,
  PageChromeSlotFooter,
  PageChromeSlots,
  PageTitleStack,
} from 'kit/components/assemblies';
import { LwAlert, LwButton, LwClipboardCopy, LwLabel } from 'kit/components/primitives';
import { useTechPreviewAlertDismissal } from './hooks/useTechPreviewAlertDismissal';
import { getPackageColumns } from './packageColumns';

type MappedRelease = {
  version: string;
  release: string;
};

type MappedPackage = {
  group_id: string;
  name: string;
  versions: string[];
  latest_releases: MappedRelease[];
  last_updated: string;
};

const mapRepositoryPackage = (
  pkg: RepositoryPackageItem,
  isPythonWithFixes: boolean,
  isNpm: boolean,
): MappedPackage => {
  const latestCreatedAt = pkg.latest_releases
    .map((release) => release.created_at)
    .sort()
    .at(-1);

  const sortedReleases = pkg.latest_releases
    .map((release) =>
      isPythonWithFixes
        ? {
            ...release,
            version: stripLightwellVersionSuffix(release.version),
            release: release.release || pythonLightwellRelease(release.version),
          }
        : release,
    )
    .sort(compareReleasesDesc);

  const seenVersions = new Set<string>();
  const latestReleasePerVersion = sortedReleases.filter((release) => {
    if (seenVersions.has(release.version)) return false;
    seenVersions.add(release.version);
    return true;
  });

  const releaseVersions = latestReleasePerVersion.map((release) => release.version);
  const rawVersions = isPythonWithFixes
    ? [...new Set(pkg.versions.map(stripLightwellVersionSuffix))]
    : pkg.versions;

  // npm ranks by SemVer precedence. Maven and Python keep release order when releases
  // exist, and fall back to the dotted-numeric comparator when they do not.
  const sortedVersions = isNpm
    ? sortNpmVersionsDesc(releaseVersions.length > 0 ? releaseVersions : rawVersions)
    : releaseVersions.length > 0
      ? releaseVersions
      : sortVersionsDesc(rawVersions);

  return {
    group_id: pkg.group,
    name: pkg.name,
    versions: sortedVersions,
    latest_releases: latestReleasePerVersion.map((release) => ({
      version: release.version,
      release: release.release,
    })),
    last_updated: latestCreatedAt ?? '',
  };
};

const DROP_LAST_CHROME_SEGMENT_OPTIONS = { dropLastChromeSegment: true };

const isSortField = (key: string | undefined): key is LightwellPackagesSortBy =>
  key === 'name' || key === 'last_updated';

const PackagesTable = () => {
  const { repoName: repoSlug = '' } = useParams();
  const { navigateTo } = useLightwellNavigateTo();
  const {
    searchQuery,
    setSearchQuery,
    debouncedSearch,
    page,
    setPage,
    onSetPage,
    packagesParams,
    sortBy,
    sortDirection,
    onSort,
  } = useLightwellPackagesParams();

  const storedPerPage = Number(localStorage.getItem(lightwellPkgsPerPageKey)) || 20;
  const [perPage, setPerPage] = useState(storedPerPage);

  const [isConnectOpen, setIsConnectOpen] = useState(false);
  const useMock = LIGHTWELL_USE_MOCK;

  const {
    repository,
    repoUUID,
    isLoading: isResolvingRepository,
    isError,
    error,
  } = useLightwellRepository(repoSlug);

  const isTechPreviewRepository = isTechPreviewContentType(repository?.content_type);
  const techPreviewAlert = useTechPreviewAlertDismissal(isTechPreviewRepository);

  const apiPackagesQuery = useLightwellRepositoryPackagesQuery(
    repoUUID,
    page,
    perPage,
    debouncedSearch,
    lightwellPackagesSortQuery(sortBy, sortDirection),
    !!repoUUID && !useMock,
  );

  const {
    data: packagesData,
    isLoading: isPackagesLoading,
    isFetching: isPackagesFetching,
    isPlaceholderData,
  } = apiPackagesQuery;

  const isPythonWithFixes =
    repository?.content_type === 'python' && hasBackportedFixes(repository?.security_level);

  const { packages, packageCount } = useMemo(() => {
    if (useMock) {
      const mockPackages = getMockLightwellPackages(repoUUID, debouncedSearch);
      const offset = (page - 1) * perPage;
      return {
        packages: mockPackages
          .slice(offset, offset + perPage)
          .map((pkg) =>
            mapRepositoryPackage(pkg, isPythonWithFixes, repository?.content_type === 'npm'),
          ),
        packageCount: mockPackages.length,
      };
    }

    const results = packagesData?.results ?? [];
    return {
      packages: results.map((pkg) =>
        mapRepositoryPackage(pkg, isPythonWithFixes, repository?.content_type === 'npm'),
      ),
      packageCount: packagesData?.total ?? 0,
    };
  }, [
    useMock,
    repoUUID,
    debouncedSearch,
    page,
    perPage,
    packagesData,
    isPythonWithFixes,
    repository?.content_type,
  ]);

  const ecosystem = toLightwellEcosystem(repository?.content_type);
  const isValidated = repository?.security_level === 'validated';

  // Records for the data view: display values by column key. Validated versions and
  // every latest release copy their install coordinate.
  const items: LwDataViewItem[] = useMemo(
    () =>
      packages.map(({ name, group_id, versions, latest_releases, last_updated }) => {
        const coordinate = { name, group: group_id, ecosystem };
        const copyEntry = (version: string) => ({
          text: version,
          copy: formatReleaseCopyText(coordinate, version),
        });
        return {
          id: `${group_id}-${name}`,
          name: getPackageCoordinate(coordinate),
          packageName: name,
          groupId: group_id,
          versions: isValidated ? versions.map(copyEntry) : versions,
          releases: latest_releases.map((release) => copyEntry(toLightwellRelease(release))),
          last_updated,
        };
      }),
    [packages, ecosystem, isValidated],
  );

  const rootPath = useLightwellRootPath();
  const appBreadcrumbsEnabled = useFlag('platform.chrome.app-breadcrumbs');
  const breadcrumbRepoName = repository
    ? formatRepositoryName(repository.content_type, repository.security_level, repository.name)
    : '';

  const breadcrumbs = useMemo(
    () => [
      { pathname: rootPath, title: 'Lightwell Repositories' },
      { pathname: `${rootPath}/${repoSlug}`, title: breadcrumbRepoName },
    ],
    [rootPath, repoSlug, breadcrumbRepoName],
  );

  useRemoteHook({
    scope: 'chrome',
    module: './breadcrumbs/useReplaceBreadcrumbs',
    args: appBreadcrumbsEnabled ? [breadcrumbs, DROP_LAST_CHROME_SEGMENT_OPTIONS] : [[]],
  });

  // First load, or a refetch with nothing to keep on screen. Search and page changes
  // that already have rows stay mounted so the page does not jump.
  const isLoading =
    !useMock &&
    (isPackagesLoading || (isPackagesFetching && isPlaceholderData && packageCount === 0));

  if (isResolvingRepository) {
    return <Loader />;
  }

  if (isError) throw error;

  if (!repository || !repoUUID) {
    return <LightwellNotFound />;
  }

  if (!useMock && apiPackagesQuery.isError) throw apiPackagesQuery.error;

  const onPerPageSelect = (_: unknown, newPerPage: number, newPage: number) => {
    localStorage.setItem(lightwellPkgsPerPageKey, newPerPage.toString());
    setPerPage(newPerPage);
    setPage(newPage);
  };

  const repositoryName = formatRepositoryName(
    repository.content_type,
    repository.security_level,
    repository.name,
  );
  const isRemediated = repository.security_level === 'remediated';
  const isPredisclosure = repository.security_level === 'predisclosure';
  const isMaven = repository.content_type === 'maven';
  const isNpm = repository.content_type === 'npm';
  const columns = getPackageColumns({ showReleaseColumn: isRemediated || isPredisclosure });
  const searchLabel = isMaven
    ? 'Filter by name or group ID'
    : isNpm
      ? 'Filter by name or scope'
      : 'Filter by name';

  const onItemSelect = (item: LwDataViewItem) => {
    const groupId = String(item.groupId);
    navigateTo('packageDetails', {
      repoSlug,
      packageName: String(item.packageName),
      groupId: isMaven || (isNpm && groupId !== '-') ? groupId : undefined,
      packagesParams,
    });
  };

  return (
    <>
      {!appBreadcrumbsEnabled && (
        <PageBreadcrumb isWidthLimited>
          <Breadcrumb ouiaId='lightwell-packages-breadcrumb'>
            <BreadcrumbItem component='button' onClick={() => navigateTo('repositories')}>
              Lightwell Repositories
            </BreadcrumbItem>
            <BreadcrumbItem isActive>{breadcrumbRepoName}</BreadcrumbItem>
          </Breadcrumb>
        </PageBreadcrumb>
      )}
      <LwPageHeader>
        <PageChromeSlots>
          <PageChromeSlot>
            <PageTitleStack
              title={repositoryName}
              icon={getEcosystemIcon(repository?.content_type)}
              labels={
                isTechPreviewRepository ? (
                  <LwLabel status='techPreview' popover={techPreviewPopoverContent}>
                    {TECH_PREVIEW_LABEL_TEXT}
                  </LwLabel>
                ) : undefined
              }
              description={getRepositoryDescription(
                repository.content_type,
                repository.security_level,
              )}
              ouiaId='lightwell-packages-header'
            />
            <PageChromeSlotFooter>
              <LwButtonGroup>
                <LwButton
                  onClick={() => setIsConnectOpen(true)}
                  variant='secondary'
                  icon={<CodeIcon />}
                >
                  Connect
                </LwButton>
                <ConnectRepositoryModal
                  isOpen={isConnectOpen}
                  onClose={() => setIsConnectOpen(false)}
                  repository={{
                    uuid: repository.uuid,
                    name: repository.name,
                    published_distribution_url: formatDistributionUrl(
                      repository.published_distribution_url || '',
                    ),
                    content_type: repository.content_type,
                    security_level: repository.security_level,
                  }}
                />
                <LwClipboardCopy isCode>
                  {repository.content_type === 'python'
                    ? formatPythonDisplayUrl(repository.published_distribution_url || '')
                    : formatDistributionUrl(repository.published_distribution_url || '')}
                </LwClipboardCopy>
              </LwButtonGroup>
              {isTechPreviewRepository && !techPreviewAlert.isDismissed && (
                <LwAlert
                  variant='info'
                  actionClose={<AlertActionCloseButton onClose={techPreviewAlert.dismiss} />}
                  title={TECH_PREVIEW_TITLE}
                  actionLinks={techPreviewLearnMoreLink}
                >
                  {TECH_PREVIEW_DESCRIPTION}
                </LwAlert>
              )}
              {(isRemediated || isPredisclosure) && <LwAlert />}
            </PageChromeSlotFooter>
          </PageChromeSlot>
        </PageChromeSlots>
      </LwPageHeader>

      <PageSection hasBodyWrapper={false}>
        <LwDataView
          aria-label='Lightwell packages table'
          ouiaId='lightwell-packages-table'
          containerOuiaId='lightwell-packages-page'
          columns={columns}
          items={items}
          isLoading={isLoading}
          search={{
            value: searchQuery,
            onChange: setSearchQuery,
            onClear: () => setSearchQuery(''),
            placeholder: searchLabel,
            ariaLabel: searchLabel,
          }}
          pagination={{ itemCount: packageCount, page, perPage, onSetPage, onPerPageSelect }}
          sort={{ key: sortBy, direction: sortDirection }}
          onSortChange={(_index, direction, key) => {
            if (isSortField(key)) onSort(key, direction);
          }}
          emptyState={{
            hasActiveFilters: searchQuery !== '',
            onClearFilters: () => setSearchQuery(''),
            noData: {
              titleText: 'No packages',
              bodyText: 'No packages available yet in this repository.',
            },
          }}
          onItemSelect={onItemSelect}
        />
      </PageSection>
    </>
  );
};

export default PackagesTable;
