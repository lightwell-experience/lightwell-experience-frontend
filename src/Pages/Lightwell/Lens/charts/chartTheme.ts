import { chart_donut_label_subtitle_Fill } from '@patternfly/react-tokens/dist/esm/chart_donut_label_subtitle_Fill';
import { chart_donut_label_title_Fill } from '@patternfly/react-tokens/dist/esm/chart_donut_label_title_Fill';
import { chart_global_FontSize_2xl } from '@patternfly/react-tokens/dist/esm/chart_global_FontSize_2xl';
import { chart_global_FontSize_sm } from '@patternfly/react-tokens/dist/esm/chart_global_FontSize_sm';
import { t_global_font_weight_body_default } from '@patternfly/react-tokens/dist/esm/t_global_font_weight_body_default';
import type { CSSProperties } from 'react';

import { componentsConfig } from 'kit/components/components.config';
import { lightwellConfig } from 'kit/lightwell.config';
import { LIGHTWELL_ECOSYSTEM_KEY_BY_LABEL } from '../utils/ecosystem';
import {
  COVERAGE_DISPLAY_MATCHES,
  COVERAGE_DISPLAY_MATCH_STATUS,
  type CoverageDisplayMatch,
} from '../utils/matchSegments';

// Shared

// Segment colours come from the kit status registry, so the table's match label and
// the charts can't drift apart.
export const MATCH_STATUS_COLORS = Object.fromEntries(
  COVERAGE_DISPLAY_MATCHES.map((id) => [
    id,
    componentsConfig.status[COVERAGE_DISPLAY_MATCH_STATUS[id]].paint?.background ?? '',
  ]),
) as Record<CoverageDisplayMatch, string>;

export const UNMATCHED_FILL = MATCH_STATUS_COLORS.none;

export type MatchStatusColorKey = keyof typeof MATCH_STATUS_COLORS;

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
type EcosystemMatchShade = Exclude<CoverageDisplayMatch, 'none'>;

export const getEcosystemMatchColor = (
  ecosystem: string,
  matchStatus: EcosystemMatchShade,
): string => {
  const key = LIGHTWELL_ECOSYSTEM_KEY_BY_LABEL.get(ecosystem);
  if (!key) return lightwellConfig.colors.matchStatusFallback[matchStatus];
  return `var(--lw-color-${key}-${matchStatus})`;
};

// Donut chart. Same order as COVERAGE_DISPLAY_MATCHES.

export const DONUT_COLOR_SCALE = COVERAGE_DISPLAY_MATCHES.map((id) => MATCH_STATUS_COLORS[id]);

export const DONUT_TITLE_AND_SUBTITLE_STYLE: CSSProperties[] = [
  {
    fill: chart_donut_label_title_Fill.var,
    fontSize: chart_global_FontSize_2xl.value,
    fontWeight: t_global_font_weight_body_default.var,
  },
  {
    fill: chart_donut_label_subtitle_Fill.var,
    fontSize: chart_global_FontSize_sm.value,
  },
];
