import { chart_color_purple_100 } from '@patternfly/react-tokens/dist/esm/chart_color_purple_100';
import { chart_color_purple_300 } from '@patternfly/react-tokens/dist/esm/chart_color_purple_300';
import { getLwStatus } from 'kit/components/components.config';
import type { CoverageMatchStatus } from 'services/Lightwell/CoverageReportsApi';
import { LIGHTWELL_ECOSYSTEM_KEY_BY_LABEL } from '../utils/ecosystem';

// Shared

// No-match bars paint from the status registry (components.config.ts).
export const UNMATCHED_FILL = getLwStatus('none').paint?.var ?? '';

// Bar chart

export const ECOSYSTEM_BAR_LEGEND_SWATCH_SIZE = 12;
export const ECOSYSTEM_CHART_MIN_WIDTH = 500;
export const ECOSYSTEM_CHART_PADDING = { bottom: 65, left: 100, right: 20, top: 10 };
export const ECOSYSTEM_CHART_DOMAIN_PADDING = { x: [15, 15] as [number, number] };

export const CATEGORY_AXIS_STYLE = { tickLabels: { fontSize: 14 } };
export const COUNT_AXIS_STYLE = {
  tickLabels: { fontSize: 14 },
  axisLabel: { fontSize: 14, padding: 50 },
};

// Applied to unknown ecosystems with no backend mapping (no token is defined for them in LIGHTWELL_ECOSYSTEMS):
// https://github.com/content-services/content-sources-backend/blob/fea90711c14c715cae6ad9b13cfb397e3d2807a2/pkg/coverage/parser/parser.go#L11
const ECOSYSTEM_BAR_FALLBACK_COLORS = {
  exact: chart_color_purple_300.var,
  partial: chart_color_purple_100.var,
};

export const getEcosystemMatchColor = (
  ecosystem: string,
  matchStatus: Exclude<CoverageMatchStatus, 'none'>,
): string => {
  const key = LIGHTWELL_ECOSYSTEM_KEY_BY_LABEL.get(ecosystem);
  if (!key) return ECOSYSTEM_BAR_FALLBACK_COLORS[matchStatus];
  return `var(--lw-color-${key}-${matchStatus})`;
};
