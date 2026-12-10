import type { LwStatus } from 'kit/components/components.config';
import type {
  CompletedCoverageReport,
  EcosystemCoveragePercentages,
} from 'services/Lightwell/CoverageReportsApi';
import { CVE_SEVERITY_KEYS } from './cveSeverity';

/** Units for the match charts' tooltips and legends. */
export const PACKAGE_UNIT = { one: 'package', other: 'packages' };
export const CVE_UNIT = { one: 'CVE', other: 'CVEs' };

/** One metric — feeds an `LwMetricsCard` item and a donut slice alike. */
type MatchMetric = { status: LwStatus; label?: string; value: number; tooltip?: string };

const MATCH_COPY = {
  exact: { label: 'Exact match', tooltip: 'Package name and version found in the catalog.' },
  partial: {
    label: 'Partial match',
    tooltip: 'Package name found in the catalog, but your specific version is not.',
  },
  none: {
    label: 'No match',
    tooltip:
      'Package name is not found in the catalog, or belongs to an unsupported ecosystem. These packages are automatically logged for future catalog consideration.',
  },
};

const PARTIAL_LEVEL_TOOLTIPS = {
  patch: 'Catalog version matches down to the patch version; only the 4th component differs.',
  minor: 'Catalog version matches the major and minor version, but the patch differs.',
  major: 'Catalog version matches only the major version.',
  differentMajor: 'No higher catalog version shares the major.',
};

type MatchCounts = Pick<CompletedCoverageReport, 'exact_matches' | 'partial_matches' | 'total'>;

export const getMatchedPackagePercentage = ({
  exact_matches,
  partial_matches,
  total,
}: MatchCounts): number =>
  total > 0 ? Math.round(((exact_matches + partial_matches) / total) * 100) : 0;

// Partial-match breakdown, keyed by the kit's level statuses.
export type PartialBreakdownCounts = {
  major: number;
  minor: number;
  patch: number;
  differentMajor: number;
};

const PARTIAL_LEVELS = ['major', 'minor', 'patch', 'differentMajor'] as const;

/**
 * Share of an ecosystem with no shared major line: `none` plus the backend's
 * `major_higher` / `major_lower` buckets, all shown as "None (different major)".
 */
export const getDifferentMajorPercentage = (pct: EcosystemCoveragePercentages): number =>
  pct.none + pct.major_higher + pct.major_lower;

/**
 * Distributes `target` across buckets proportional to `weights`, rounding so the
 * integers sum *exactly* to `target` (largest-remainder / Hamilton). Returns an
 * all-zero array (same length as `weights`) when the weights sum to 0 or target <= 0.
 */
export const largestRemainder = (weights: number[], target: number): number[] => {
  const result = weights.map(() => 0);
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0);
  if (weightSum <= 0 || target <= 0) {
    return result;
  }

  const ideal = weights.map((weight, index) => {
    const value = (weight / weightSum) * target;
    const floor = Math.floor(value);
    return { index, floor, remainder: value - floor };
  });

  ideal.forEach(({ index, floor }) => {
    result[index] = floor;
  });

  let leftover = target - ideal.reduce((sum, { floor }) => sum + floor, 0);
  const byRemainderDesc = [...ideal].sort((a, b) => b.remainder - a.remainder);
  for (let i = 0; leftover > 0; i += 1, leftover -= 1) {
    result[byRemainderDesc[i % byRemainderDesc.length].index] += 1;
  }
  return result;
};

/**
 * Distributes `target` across the four partial levels proportional to `weights`,
 * rounding so the four integers sum *exactly* to `target` (largest-remainder).
 */
const distributeExact = (
  weights: PartialBreakdownCounts,
  target: number,
): PartialBreakdownCounts => {
  const distributed = largestRemainder(
    PARTIAL_LEVELS.map((level) => weights[level]),
    target,
  );
  const result: PartialBreakdownCounts = { major: 0, minor: 0, patch: 0, differentMajor: 0 };
  PARTIAL_LEVELS.forEach((level, index) => {
    result[level] = distributed[index];
  });
  return result;
};

/**
 * Report-wide partial-match breakdown, derived from per-ecosystem
 * `ecosystem_coverage_percentages` (× each ecosystem's total) and scaled to sum
 * exactly to `partial_matches`. Returns null when the percentages are absent.
 */
export const getPartialBreakdownCounts = (
  report: CompletedCoverageReport,
): PartialBreakdownCounts | null => {
  const percentages = report.ecosystem_coverage_percentages;
  if (!percentages || percentages.length === 0) {
    return null;
  }

  const totalByEcosystem = new Map(
    report.ecosystem_coverage_summary.map((eco) => [eco.ecosystem, eco.total]),
  );

  const weights: PartialBreakdownCounts = { major: 0, minor: 0, patch: 0, differentMajor: 0 };
  for (const pct of percentages) {
    const total = totalByEcosystem.get(pct.ecosystem) ?? 0;
    weights.major += (pct.major / 100) * total;
    weights.minor += (pct.minor / 100) * total;
    weights.patch += (pct.patch / 100) * total;
    weights.differentMajor += (getDifferentMajorPercentage(pct) / 100) * total;
  }

  return distributeExact(weights, report.partial_matches);
};

// Patch → Minor → Major → Different major: Patch sits at the Exact↔Partial boundary and
// Different major borders the No-match arc.
export const PARTIAL_RING_ORDER = ['patch', 'minor', 'major', 'differentMajor'] as const;

/** Exact / partial / no match, with domain labels and tooltips. */
export const getMatchCounts = (report: CompletedCoverageReport): MatchMetric[] => [
  { status: 'exact', value: report.exact_matches, ...MATCH_COPY.exact },
  { status: 'partial', value: report.partial_matches, ...MATCH_COPY.partial },
  { status: 'none', value: report.unmatched, ...MATCH_COPY.none },
];

/** The partial breakdown by level, in ring order. Empty when the report has no percentages. */
export const getPartialCounts = (report: CompletedCoverageReport): MatchMetric[] => {
  const breakdown = getPartialBreakdownCounts(report);
  return breakdown
    ? PARTIAL_RING_ORDER.map((level) => ({
        status: level,
        value: breakdown[level],
        tooltip: PARTIAL_LEVEL_TOOLTIPS[level],
      }))
    : [];
};

/** Fixed CVEs by severity, most severe first. */
export const getCveCounts = (report: CompletedCoverageReport): MatchMetric[] =>
  CVE_SEVERITY_KEYS.map((key) => ({ status: key, value: report.cve_summary[key] }));
