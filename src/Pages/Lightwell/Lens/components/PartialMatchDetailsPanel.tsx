import {
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  LabelColor,
} from '@patternfly/react-core';

import { LwContent, LwLabel, LwList, LwTitle } from 'kit/components/primitives';
import { matchLabelStyle } from '../charts/chartTheme';
import type {
  CoverageMatchSegment,
  CoverageReportPackage,
} from 'services/Lightwell/CoverageReportsApi';
import { COVERAGE_DISPLAY_MATCH_LABEL, getCoverageDisplayMatch } from '../utils/matchSegments';

export const PARTIAL_MATCH_DRAWER_TITLE_ID = 'lightwell-partial-match-drawer-title';

// How the nearest higher catalog version agrees with the manifest version.
const MATCH_SEGMENT_DESCRIPTION: Record<CoverageMatchSegment, string> = {
  patch: 'Matches to the patch level — only the final version component differs.',
  minor: 'Matches to the minor level — same major and minor version, different patch.',
  major: 'Matches to the major level — only the major version agrees.',
  'major-higher': 'The catalog only has this package at a lower major version.',
  'major-lower': 'The catalog only has this package at a higher major version.',
  none: 'No shared version line with a higher catalog version.',
};

type PartialMatchDetailsProps = {
  pkg: CoverageReportPackage;
};

export const PartialMatchDrawerHead = ({ pkg }: PartialMatchDetailsProps) => {
  const displayMatch = getCoverageDisplayMatch(pkg);

  return (
    <div className='lightwell-partial-match-drawer-title'>
      <LwTitle id={PARTIAL_MATCH_DRAWER_TITLE_ID} tabIndex={-1} headingLevel='h2' size='lg'>
        {pkg.name}
      </LwTitle>
      <LwLabel isCompact color={LabelColor.grey} variant='outline'>
        {pkg.ecosystem}
      </LwLabel>
      <LwLabel isCompact style={matchLabelStyle(displayMatch)}>
        {COVERAGE_DISPLAY_MATCH_LABEL[displayMatch]}
      </LwLabel>
    </div>
  );
};

const PartialMatchDetailsPanel = ({ pkg }: PartialMatchDetailsProps) => {
  const availableVersions = pkg.lightwell_versions ?? [];
  const nearest = pkg.nearest_higher_version;
  const segment = pkg.match_segment ?? 'none';

  return (
    <DescriptionList isCompact>
      <DescriptionListGroup>
        <DescriptionListTerm>Your version</DescriptionListTerm>
        <DescriptionListDescription>
          {pkg.version || 'No version specified'}
        </DescriptionListDescription>
      </DescriptionListGroup>

      <DescriptionListGroup>
        <DescriptionListTerm>Nearest higher version in Lightwell</DescriptionListTerm>
        <DescriptionListDescription>
          {nearest ? nearest : 'No higher version available in the catalog.'}
        </DescriptionListDescription>
      </DescriptionListGroup>

      <DescriptionListGroup>
        <DescriptionListTerm>How it compares</DescriptionListTerm>
        <DescriptionListDescription>
          {MATCH_SEGMENT_DESCRIPTION[segment]}
        </DescriptionListDescription>
      </DescriptionListGroup>

      <DescriptionListGroup>
        <DescriptionListTerm>Available in Lightwell</DescriptionListTerm>
        <DescriptionListDescription>
          {availableVersions.length > 0 ? (
            <LwList
              isPlain
              items={availableVersions.map((version) => ({ id: version, children: version }))}
            />
          ) : (
            <LwContent component='p'>No catalog versions found for this package.</LwContent>
          )}
        </DescriptionListDescription>
      </DescriptionListGroup>
    </DescriptionList>
  );
};

export default PartialMatchDetailsPanel;
