import type { ComponentType, CSSProperties, ReactNode } from 'react';
import { Icon } from '@patternfly/react-core';

import { getLwStatus } from 'kit/components/components.config';
import type { CveCount, CveRange } from 'services/Lightwell/CoverageReportsApi';

// CVE severity keys match the backend's CveCount buckets, ordered most to least severe.
export type CveSeverity = keyof CveCount;

/** The backend's CveCount buckets, most to least severe. Their look is in the status registry. */
export const CVE_SEVERITY_KEYS: CveSeverity[] = ['critical', 'important', 'moderate', 'low'];

/** @deprecated Beacon only. Lens reads the status registry (`getLwStatus`, `LwIcon status`). */
export type CveSeverityMeta = {
  key: CveSeverity;
  label: string;
  icon: ComponentType<{ style?: CSSProperties }>;
  color: string;
};

/** @deprecated Beacon only. Lens reads the status registry (`getLwStatus`, `LwIcon status`). */
export const CVE_SEVERITIES: CveSeverityMeta[] = CVE_SEVERITY_KEYS.map((key) => {
  const { label, icon, paint } = getLwStatus(key);
  return {
    key,
    label: label ?? key,
    icon: icon as ComponentType<{ style?: CSSProperties }>,
    color: paint?.var ?? '',
  };
});

/** @deprecated Beacon only. Lens uses `<LwIcon status={severity} size='sm' />`. */
export const renderCveSeverityIcon = (
  meta: CveSeverityMeta,
  size: 'sm' | 'md' = 'sm',
): ReactNode => {
  const SeverityIcon = meta.icon;
  return (
    <Icon size={size}>
      <SeverityIcon style={{ color: meta.color }} />
    </Icon>
  );
};

export const getTotalCveCount = (counts: CveCount): number =>
  CVE_SEVERITY_KEYS.reduce((total, key) => total + counts[key], 0);

// Renders the CVSS score window (e.g. "5.4–9.8"); an em dash when the package has no CVEs.
export const formatCvssRange = (range: CveRange | undefined): string =>
  range ? `${range.low.toFixed(1)}–${range.high.toFixed(1)}` : '—';
