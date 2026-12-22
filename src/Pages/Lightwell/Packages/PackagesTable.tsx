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
  isLightwellPackagesSortBy,
  lightwellPackagesSortQuery,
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

type PackageRecordOptions = {
  isPythonWithFixes: boolean;
  isNpm: boolean;
  isValidated: boolean;
  ecosystem: ReturnType<typeof toLightwellEcosystem>;
};

/**
 * One API package as a data-view record: display values by column key. Validated
 * versions and every latest release copy their install coordinate.
 */
const toPackageRecord = (
  pkg: RepositoryPackageItem,
  { isPythonWithFixes, isNpm, isValidated, ecosystem }: PackageRecordOptions,
): LwDataViewItem => {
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

  const coordinate = { name: pkg.name, group: pkg.group, ecosystem };
  const copyEntry = (version: string) => ({
    text: version,
    copy: formatReleaseCopyText(coordinate, version),
  });

  return {
    id: `${pkg.group}-${pkg.name}`,
    name: getPackageCoordinate(coordinate),
    packageName: pkg.name,
    groupId: pkg.group,
    versions: isValidated ? sortedVersions.map(copyEntry) : sortedVersions,
    releases: latestReleasePerVersion.map((release) =>
      copyEntry(toLightwellRelease({ version: release.version, release: release.release })),
    ),
    last_updated: latestCreatedAt ?? '',
  };
};

const DROP_LAST_CHROME_SEGMENT_OPTIONS = { dropLastChromeSegment: true };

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

  const { data: packagesData, isLoading: isPackagesLoading, isPlaceholderData } = apiPackagesQuery;

  const isPythonWithFixes =
    repository?.content_type === 'python' && hasBackportedFixes(repository?.security_level);
  const isNpm = repository?.content_type === 'npm';
  const isValidated = repository?.security_level === 'validated';
  const ecosystem = toLightwellEcosystem(repository?.content_type);

  const { items, packageCount } = useMemo(() => {
    const options = { isPythonWithFixes, isNpm, isValidated, ecosystem };
    if (useMock) {
      const mockPackages = getMockLightwellPackages(repoUUID, debouncedSearch);
      const offset = (page - 1) * perPage;
      return {
        items: mockPackages
          .slice(offset, offset + perPage)
          .map((pkg) => toPackageRecord(pkg, options)),
        packageCount: mockPackages.length,
      };
    }
    return {
      items: (packagesData?.results ?? []).map((pkg) => toPackageRecord(pkg, options)),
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
    isNpm,
    isValidated,
    ecosystem,
  ]);

  const isRemediated = repository?.security_level === 'remediated';
  const isPredisclosure = repository?.security_level === 'predisclosure';
  const isMaven = repository?.content_type === 'maven';
  // A stable catalog: `LwDataView` rebuilds its rows when `columns` changes identity.
  const columns = useMemo(
    () => getPackageColumns({ showReleaseColumn: isRemediated || isPredisclosure }),
    [isRemediated, isPredisclosure],
  );

  const rootPath = useLightwellRootPath();
  const appBreadcrumbsEnabled = useFlag('platform.chrome.app-breadcrumbs');
  const repositoryName = repository
    ? formatRepositoryName(repository.content_type, repository.security_level, repository.name)
    : '';

  const breadcrumbs = useMemo(
    () => [
      { pathname: rootPath, title: 'Lightwell Repositories' },
      { pathname: `${rootPath}/${repoSlug}`, title: repositoryName },
    ],
    [rootPath, repoSlug, repositoryName],
  );

  useRemoteHook({
    scope: 'chrome',
    module: './breadcrumbs/useReplaceBreadcrumbs',
    args: appBreadcrumbsEnabled ? [breadcrumbs, DROP_LAST_CHROME_SEGMENT_OPTIONS] : [[]],
  });

  if (isError) throw error;

  if (!isResolvingRepository && (!repository || !repoUUID)) {
    return <LightwellNotFound />;
  }

  if (!useMock && apiPackagesQuery.isError) throw apiPackagesQuery.error;

  const onPerPageSelect = (_: unknown, newPerPage: number, newPage: number) => {
    localStorage.setItem(lightwellPkgsPerPageKey, newPerPage.toString());
    setPerPage(newPerPage);
    setPage(newPage);
  };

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
            <BreadcrumbItem isActive>{repositoryName}</BreadcrumbItem>
          </Breadcrumb>
        </PageBreadcrumb>
      )}
      <LwPageHeader>
        <PageChromeSlots>
          <PageChromeSlot>
            <PageTitleStack
              isLoading={isResolvingRepository}
              title={repositoryName}
              icon={getEcosystemIcon(repository?.content_type)}
              labels={
                isTechPreviewRepository ? (
                  <LwLabel status='techPreview' popover={techPreviewPopoverContent}>
                    {TECH_PREVIEW_LABEL_TEXT}
                  </LwLabel>
                ) : undefined
              }
              description={
                repository
                  ? getRepositoryDescription(repository.content_type, repository.security_level)
                  : undefined
              }
              ouiaId='lightwell-packages-header'
            />
            {repository ? (
              <PageChromeSlotFooter>
                <LwButtonGroup>
                  <LwButton
                    onClick={() => setIsConnectOpen(true)}
                    variant='secondary'
                    icon={<CodeIcon />}
                  >
                    Connect
                  </LwButton>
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
            ) : null}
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
          isLoading={isResolvingRepository || (!useMock && isPackagesLoading)}
          isPlaceholderData={!useMock && isPlaceholderData}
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
            if (key && isLightwellPackagesSortBy(key)) onSort(key, direction);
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
      {repository ? (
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
      ) : null}
    </>
  );
};

export default PackagesTable;
