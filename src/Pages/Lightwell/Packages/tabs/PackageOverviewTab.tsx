import {
  Button,
  ClipboardCopy,
  ClipboardCopyVariant,
  Content,
  Flex,
  Skeleton,
  Stack,
  StackItem,
  Title,
} from '@patternfly/react-core';
import { LwTabs } from 'kit/components/primitives';
import spacing from '@patternfly/react-styles/css/utilities/Spacing/spacing';
import React, { useMemo, useState } from 'react';

import ConnectRepositoryModal from '../../Repositories/components/ConnectRepositoryModal';
import { ConnectSnippetTab } from '../../Repositories/components/connectSnippets';
import {
  getMavenPackageUsageSnippetTabs,
  getNpmPackageUsageSnippetTabs,
  getPythonPackageUsageSnippetTabs,
} from '../components/packageDependencySnippets';
import LatestReleaseFixes from '../components/LatestReleaseFixes';
import { fixesCardHeight, fixesCardWidth } from '../components/FixesCard';
import { useLatestReleaseFixes } from '../hooks/useLatestReleaseFixes';
import { getPackageCoordinate } from '../utils/format';
import { getPackageByRepositoryDescription, toLightwellEcosystem } from '../../helpers';

type PackageOverviewTabProps = {
  isMaven: boolean;
  group: string;
  name: string;
  latestRelease: string;
  packageVersion: string;
  hasRelease: boolean;
  summary?: string;
  sourceUrl?: string;
  repository?: {
    uuid: string;
    name: string;
    published_distribution_url: string;
    content_type: string;
    security_level?: string;
  };
};

const PackageOverviewTab = ({
  isMaven,
  group,
  name,
  latestRelease,
  packageVersion,
  hasRelease,
  summary,
  sourceUrl = '',
  repository,
}: PackageOverviewTabProps) => {
  const tabs = useMemo(
    () =>
      repository?.content_type === 'npm'
        ? getNpmPackageUsageSnippetTabs({
            name: group && group !== '-' ? `${group}/${name}` : name,
            release: latestRelease,
            sourceUrl,
          })
        : isMaven
          ? getMavenPackageUsageSnippetTabs({
              group,
              name,
              release: latestRelease,
              sourceUrl,
            })
          : getPythonPackageUsageSnippetTabs({
              name,
              release: latestRelease,
              sourceUrl,
            }),
    [isMaven, group, name, latestRelease, sourceUrl, repository?.content_type],
  );

  const [activeTabKey, setActiveTabKey] = useState(tabs[0]?.eventKey ?? '');
  const [isConnectOpen, setIsConnectOpen] = useState(false);

  const showLatestReleaseFixes =
    hasRelease && Boolean(latestRelease) && repository?.security_level === 'remediated';

  const packageDescription = getPackageByRepositoryDescription(
    repository?.security_level,
    repository?.content_type ?? (isMaven ? 'maven' : 'python'),
  );

  const packageCoordinate = getPackageCoordinate({
    name,
    group,
    ecosystem: toLightwellEcosystem(repository?.content_type ?? (isMaven ? 'maven' : 'python')),
  });
  const showRenovate =
    isMaven &&
    (repository?.security_level === 'remediated' || repository?.security_level === 'predisclosure');
  const configureBuildToolText = isMaven
    ? showRenovate
      ? 'configure your build tool (Maven, Gradle, Artifactory, Nexus, or Renovate)'
      : 'configure your build tool (Maven, Gradle, Artifactory, or Nexus)'
    : repository?.content_type === 'npm'
      ? 'configure your package manager (npm or Yarn)'
      : 'configure your build tool (pip, Pipenv, Poetry, uv, Artifactory, or Nexus)';

  const { data: latestReleaseFixes, isLoading: isLoadingAdvisories } = useLatestReleaseFixes({
    repository: repository?.name,
    packageName: packageCoordinate,
    packageVersion,
    enabled: showLatestReleaseFixes && Boolean(packageCoordinate) && Boolean(packageVersion),
  });

  const renderTabPanel = (tab: ConnectSnippetTab) => (
    <Stack hasGutter className={spacing.ptSm}>
      {tab.snippets.map((snippet) => (
        <StackItem key={snippet.label}>
          <Content component='p'>{snippet.label}</Content>
          <ClipboardCopy
            isReadOnly
            isCode
            hoverTip='Copy'
            clickTip='Copied'
            variant={ClipboardCopyVariant.expansion}
            isExpanded
          >
            {snippet.code}
          </ClipboardCopy>
        </StackItem>
      ))}
    </Stack>
  );

  return (
    <Flex direction={{ default: 'column' }} gap={{ default: 'gapLg' }}>
      <Stack hasGutter>
        <Title headingLevel='h2' size='xl'>
          About this package
        </Title>
        <Content component='p' className={spacing.mb_0}>
          {summary ?? 'Package description not yet available.'}
        </Content>
        {packageDescription && <Content component='p'>{packageDescription}</Content>}
      </Stack>
      {showLatestReleaseFixes && (
        <>
          {isLoadingAdvisories && !latestReleaseFixes && (
            <Skeleton
              height={fixesCardHeight}
              width={fixesCardWidth}
              style={{ maxWidth: '100%' }}
              screenreaderText='Loading package advisories'
            />
          )}
          {latestReleaseFixes && (
            <Stack hasGutter>
              <LatestReleaseFixes
                total={latestReleaseFixes.total}
                counts={latestReleaseFixes.counts}
              />
            </Stack>
          )}
        </>
      )}
      <Stack hasGutter>
        <Title headingLevel='h2' size='xl'>
          How to use
        </Title>
        <Content>
          {repository ? (
            <span>
              First,{' '}
              <Button onClick={() => setIsConnectOpen(true)} variant='link' isInline>
                {configureBuildToolText}
              </Button>
              <ConnectRepositoryModal
                isOpen={isConnectOpen}
                onClose={() => setIsConnectOpen(false)}
                repository={{
                  uuid: repository.uuid,
                  name: repository.name,
                  published_distribution_url: sourceUrl,
                  content_type: repository.content_type,
                  security_level: repository.security_level,
                }}
              />{' '}
              to use this repository.
            </span>
          ) : (
            <span>{`First, ${configureBuildToolText} to use this repository.`}</span>
          )}
        </Content>
        <LwTabs
          activeKey={activeTabKey}
          onSelect={(key) => setActiveTabKey(key as string)}
          aria-label='Package dependency snippets'
          ouiaId='lightwell-package-dependency-tabs'
          items={tabs.map((tab) => ({
            eventKey: tab.eventKey,
            title: tab.title,
            ouiaId: `lightwell-dependency-tab-${tab.eventKey}`,
            content: renderTabPanel(tab),
          }))}
        />
      </Stack>
    </Flex>
  );
};

export default PackageOverviewTab;
