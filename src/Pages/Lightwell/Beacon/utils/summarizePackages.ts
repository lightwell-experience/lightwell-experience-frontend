import { SEVERITIES } from '../constants';
import type { Severity, Vulnerability } from '../types';
import { sortVersionsDesc } from '../../Packages/utils/versions';
import { packageIdentity } from './addressedPackages';
import type { BeaconPackage } from 'services/Lightwell/BeaconApi';

const severityKey = {
  Critical: 'critical',
  Important: 'important',
  Moderate: 'moderate',
  Minor: 'low',
} as const;

// Used by Beacon's mock API. Live data is grouped by the server.
export function summarizePackages(vulnerabilities: Vulnerability[]): BeaconPackage[] {
  const packages = new Map<string, Vulnerability[]>();
  for (const vulnerability of vulnerabilities) {
    const key = packageIdentity(vulnerability);
    const group = packages.get(key) ?? [];
    group.push(vulnerability);
    packages.set(key, group);
  }

  return [...packages.values()].map((group) => {
    const { ecosystem, componentName, componentVersion } = group[0];
    const severities = new Map<string, Severity>();
    const statuses = new Map<string, Set<string>>();
    for (const { vulnerabilityId, severity, status } of group) {
      const previous = severities.get(vulnerabilityId);
      if (previous === undefined || SEVERITIES.indexOf(severity) < SEVERITIES.indexOf(previous)) {
        severities.set(vulnerabilityId, severity);
      }
      const ids = statuses.get(status) ?? new Set<string>();
      ids.add(vulnerabilityId);
      statuses.set(status, ids);
    }
    const severityCounts = { critical: 0, important: 0, moderate: 0, low: 0 };
    for (const severity of severities.values()) {
      severityCounts[severityKey[severity]]++;
    }
    return {
      ecosystem,
      componentName,
      componentVersion,
      vulnerabilityCount: severities.size,
      highestSeverity: SEVERITIES.find((severity) => severityCounts[severityKey[severity]]),
      severityCounts,
      statusCounts: Object.fromEntries([...statuses].map(([status, ids]) => [status, ids.size])),
      highestPublishedVersion: sortVersionsDesc(group.flatMap((v) => v.publishedVersions))[0],
    };
  });
}
