import axios from 'axios';

import {
  getBeaconGlobalStatistics,
  getBeaconStatus,
  getBeaconPackages,
  getBeaconPackageVulnerabilities,
  getLtwlsuptTicketIds,
  getVulnerabilities,
  mapLightwellVulnerability,
  type LightwellVulnerabilityCollectionResponse,
  type LightwellVulnerabilityResponse,
} from './BeaconApi';

const baseVulnerability: LightwellVulnerabilityResponse = {
  uuid: '00000000-0000-4000-8000-000000000001',
  vulnerability_id: 'LWL-2026-4401',
  purl: 'pkg:maven/org.apache.logging.log4j/log4j-core@2.17.1',
  component_name: 'log4j-core',
  package: 'log4j-core',
  component_version: '2.17.1',
  published_versions: [],
  title: 'JNDI injection via crafted log message',
  cwe: 'CWE-917',
  description: 'Remote code execution through JNDI lookup in log messages',
  severity: 'Critical',
  cvss: 9.8,
  cvss_vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H',
  exploit_tested: true,
  reproducer_included: true,
  customer_priority: 'Priority 1',
  status: 'Submitted',
  ecosystem: 'java',
  submitted_date: '2026-08-16T00:00:00Z',
  last_updated: '2026-08-17T08:17:00Z',
  age_days: 2,
  duplicate: false,
  ltwlsupt_ticket_ids: ['batch-2', 'batch-3'],
};

describe('mapLightwellVulnerability', () => {
  it('maps API fields to the beacon vulnerability shape', () => {
    const mapped = mapLightwellVulnerability(baseVulnerability);

    expect(mapped).toMatchObject({
      uuid: baseVulnerability.uuid,
      vulnerabilityId: 'LWL-2026-4401',
      vulnerabilityKey: '',
      componentName: 'log4j-core',
      severity: 'Critical',
      ecosystem: 'java',
      submittedDate: '08-16-2026',
      lastUpdated: '08-17-2026 08:17',
      ltwlsupt_ticket_ids: ['batch-2', 'batch-3'],
      ltwlsupt_ticket_id: 'batch-2',
      publishedVersions: [],
    });
  });

  it('maps the Jira vulnerability key', () => {
    const mapped = mapLightwellVulnerability({
      ...baseVulnerability,
      vulnerability_key: ' LTWL-5717 ',
    });

    expect(mapped.vulnerabilityKey).toBe('LTWL-5717');
  });

  it('maps a closure reason when the API sends one', () => {
    const mapped = mapLightwellVulnerability({
      ...baseVulnerability,
      status: 'Unremediated',
      resolution_reason: 'The vulnerable component is not present in this package.',
    });

    expect(mapped.status).toBe('Unremediated');
    expect(mapped.resolutionReason).toBe(
      'The vulnerable component is not present in this package.',
    );
  });

  it('omits a blank closure reason', () => {
    const mapped = mapLightwellVulnerability({
      ...baseVulnerability,
      resolution_reason: '   ',
    });

    expect(mapped.resolutionReason).toBeUndefined();
  });

  it("maps a duplicate onto its canonical tracker and that tracker's Jira status", () => {
    const mapped = mapLightwellVulnerability({
      ...baseVulnerability,
      status: 'Unremediated',
      resolution_reason: 'Duplicate',
      duplicate: true,
      duplicate_of: ' LTWL-5717 ',
      duplicate_of_status: ' Validation ',
    });

    expect(mapped.duplicate).toBe(true);
    expect(mapped.duplicateOf).toBe('LTWL-5717');
    expect(mapped.duplicateOfStatus).toBe('Validation');
    expect(mapped.resolutionReason).toBe('Duplicate');
  });

  it('maps On Hold reasons in the order the API sends them', () => {
    const mapped = mapLightwellVulnerability({
      ...baseVulnerability,
      status: 'On Hold',
      on_hold_reasons: ['Combined build failed', 'Source code unavailable'],
    });

    expect(mapped.status).toBe('On Hold');
    expect(mapped.onHoldReasons).toEqual(['Combined build failed', 'Source code unavailable']);
  });

  it('trims On Hold reasons and drops blanks and repeats', () => {
    const mapped = mapLightwellVulnerability({
      ...baseVulnerability,
      status: 'On Hold',
      on_hold_reasons: [
        '  Source code unavailable ',
        '',
        '   ',
        'Source code unavailable',
        'Combined build failed',
      ],
    });

    expect(mapped.onHoldReasons).toEqual(['Source code unavailable', 'Combined build failed']);
  });

  it('omits On Hold reasons when the API sends none', () => {
    expect(mapLightwellVulnerability(baseVulnerability).onHoldReasons).toBeUndefined();
    expect(
      mapLightwellVulnerability({ ...baseVulnerability, on_hold_reasons: [] }).onHoldReasons,
    ).toBeUndefined();
    expect(
      mapLightwellVulnerability({ ...baseVulnerability, on_hold_reasons: ['', '  '] })
        .onHoldReasons,
    ).toBeUndefined();
  });

  it('keeps the Red Hat severity value from the API', () => {
    const mapped = mapLightwellVulnerability({
      ...baseVulnerability,
      severity: 'Low',
    });

    expect(mapped.severity).toBe('Low');
  });

  it('maps published_versions and defaults a missing array to empty', () => {
    expect(
      mapLightwellVulnerability({
        ...baseVulnerability,
        published_versions: ['1.10.1.rhlw-00002', '1.10.0.rhlw-00001'],
      }).publishedVersions,
    ).toEqual(['1.10.1.rhlw-00002', '1.10.0.rhlw-00001']);

    expect(
      mapLightwellVulnerability({
        ...baseVulnerability,
        published_versions: undefined as unknown as string[],
      }).publishedVersions,
    ).toEqual([]);
  });
});

describe('getBeaconStatus', () => {
  it('returns the last processed time as a 24-hour timestamp', async () => {
    const get = jest.spyOn(axios, 'get').mockResolvedValue({
      data: { last_processed_at: '2026-10-02T08:00:00Z' },
    });

    await expect(getBeaconStatus()).resolves.toBe('10-02-2026 08:00');
    expect(get).toHaveBeenCalledWith('/api/content-sources/v1/lightwell/beacon/status/');

    get.mockRestore();
  });

  it('returns null until the first successful sync', async () => {
    const get = jest.spyOn(axios, 'get').mockResolvedValue({ data: {} });

    await expect(getBeaconStatus()).resolves.toBeNull();

    get.mockRestore();
  });
});

describe('getLtwlsuptTicketIds', () => {
  it('returns support ticket IDs from the API response', async () => {
    const get = jest.spyOn(axios, 'get').mockResolvedValue({
      data: { data: ['batch-1', 'batch-2'] },
    });

    await expect(getLtwlsuptTicketIds('CID-01')).resolves.toEqual(['batch-1', 'batch-2']);
    expect(get).toHaveBeenCalledWith(
      '/api/content-sources/v1/lightwell/beacon/vulnerabilities/ltwlsupt-ticket-ids/?customer_id=CID-01',
    );

    get.mockRestore();
  });
});

describe('getBeaconGlobalStatistics', () => {
  const statistics = {
    total_vulnerabilities: [{ month: 11, global_count: 40, cid_count: 5 }],
    shared_vulnerabilities: [{ month: 11, cid_count: 2 }],
    shared_packages: [{ month: 11, cid_count: 1 }],
  };

  it('requests the customer by `cid` and returns the body unchanged', async () => {
    const get = jest.spyOn(axios, 'get').mockResolvedValue({ data: statistics });
    const { signal } = new AbortController();

    await expect(getBeaconGlobalStatistics('CID-01', signal)).resolves.toEqual(statistics);
    expect(get).toHaveBeenCalledWith(
      '/api/content-sources/v1/lightwell/beacon/global_statistics/?cid=CID-01',
      { signal },
    );

    get.mockRestore();
  });

  it('reads a series missing from the body as empty instead of throwing later', async () => {
    const get = jest.spyOn(axios, 'get').mockResolvedValue({
      data: { total_vulnerabilities: statistics.total_vulnerabilities },
    });

    await expect(getBeaconGlobalStatistics('CID-01')).resolves.toEqual({
      total_vulnerabilities: statistics.total_vulnerabilities,
      shared_vulnerabilities: [],
      shared_packages: [],
    });

    get.mockRestore();
  });

  it('lets request failures reach the query so it can raise the error toast', async () => {
    const get = jest.spyOn(axios, 'get').mockRejectedValue(new Error('Network Error'));

    await expect(getBeaconGlobalStatistics('CID-01')).rejects.toThrow('Network Error');

    get.mockRestore();
  });
});

describe('getVulnerabilities', () => {
  const collection = (
    data: LightwellVulnerabilityResponse[],
    count: number,
    offset: number,
  ): LightwellVulnerabilityCollectionResponse => ({
    data,
    meta: {
      count,
      limit: 200,
      offset,
      critical_count: 0,
      status_counts: {},
    },
  });

  it('fetches every filtered page when pagination is omitted', async () => {
    const first = { ...baseVulnerability, uuid: 'vuln-1', vulnerability_id: 'LWL-1' };
    const second = { ...baseVulnerability, uuid: 'vuln-2', vulnerability_id: 'LWL-2' };
    const get = jest
      .spyOn(axios, 'get')
      .mockResolvedValueOnce({ data: collection([first], 2, 0) })
      .mockResolvedValueOnce({ data: collection([second], 2, 1) });

    const result = await getVulnerabilities('CID-01', { severities: ['Critical'] });

    expect(get).toHaveBeenNthCalledWith(
      1,
      '/api/content-sources/v1/lightwell/beacon/vulnerabilities/?customer_id=CID-01&limit=200&offset=0&severity=Critical',
    );
    expect(get).toHaveBeenNthCalledWith(
      2,
      '/api/content-sources/v1/lightwell/beacon/vulnerabilities/?customer_id=CID-01&limit=200&offset=1&severity=Critical',
    );
    expect(result.vulnerabilities.map((v) => v.vulnerabilityId)).toEqual(['LWL-1', 'LWL-2']);
    expect(result.meta.count).toBe(2);

    get.mockRestore();
  });

  it('keeps the sort on every page when pagination is omitted', async () => {
    const get = jest
      .spyOn(axios, 'get')
      .mockResolvedValueOnce({ data: collection([baseVulnerability], 2, 0) })
      .mockResolvedValueOnce({ data: collection([baseVulnerability], 2, 1) });

    await getVulnerabilities('CID-01', undefined, undefined, {
      sortBy: 'cvss',
      direction: 'desc',
    });

    expect(get).toHaveBeenNthCalledWith(
      1,
      '/api/content-sources/v1/lightwell/beacon/vulnerabilities/?customer_id=CID-01&limit=200&offset=0&sort_by=cvss:desc',
    );
    expect(get).toHaveBeenNthCalledWith(
      2,
      '/api/content-sources/v1/lightwell/beacon/vulnerabilities/?customer_id=CID-01&limit=200&offset=1&sort_by=cvss:desc',
    );

    get.mockRestore();
  });

  it('fetches a single page when pagination is provided', async () => {
    const get = jest.spyOn(axios, 'get').mockResolvedValue({
      data: collection([baseVulnerability], 40, 20),
    });

    const result = await getVulnerabilities('CID-01', undefined, { limit: 20, offset: 20 });

    expect(get).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledWith(
      '/api/content-sources/v1/lightwell/beacon/vulnerabilities/?customer_id=CID-01&limit=20&offset=20',
    );
    expect(result.vulnerabilities).toHaveLength(1);

    get.mockRestore();
  });

  it('sends the sort field and direction as sort_by', async () => {
    const get = jest.spyOn(axios, 'get').mockResolvedValue({
      data: collection([baseVulnerability], 1, 0),
    });

    await getVulnerabilities(
      'CID-01',
      undefined,
      { limit: 20, offset: 0 },
      { sortBy: 'last_updated', direction: 'asc' },
    );

    expect(get).toHaveBeenCalledWith(
      '/api/content-sources/v1/lightwell/beacon/vulnerabilities/?customer_id=CID-01&limit=20&offset=0&sort_by=last_updated:asc',
    );

    get.mockRestore();
  });
});

describe('Beacon package endpoints', () => {
  const summary = {
    vulnerability_count: 3,
    highest_severity: 'Low',
    status_counts: { 'Lightwell Network': 3 },
    highest_published_version: '1.2+rhlw.1',
  };

  it('sends list filters and pagination and maps package and vulnerability totals separately', async () => {
    const get = jest.spyOn(axios, 'get').mockResolvedValue({
      data: {
        data: [
          {
            ...summary,
            ecosystem: 'javascript',
            component_name: '@scope/pkg',
            component_version: '1.2',
            severity_counts: { Critical: 0, Important: 0, Moderate: 0, Low: 3 },
          },
        ],
        meta: {
          count: 50,
          vulnerability_summary: {
            count: 140,
            critical_count: 4,
            status_counts: { 'Lightwell Network': 140 },
          },
        },
      },
    });

    try {
      const result = await getBeaconPackages(
        'customer&1',
        {
          search: '@scope/pkg + patch',
          severities: ['Low'],
          statuses: ['Lightwell Network'],
          ltwlsuptTicketIds: ['LTWLSUPT-42'],
          flags: ['duplicate'],
        },
        { limit: 10, offset: 20 },
        true,
      );
      const url = new URL(get.mock.calls[0][0], 'https://example.test');
      expect(url.pathname).toBe('/api/content-sources/v1/lightwell/beacon/packages/');
      expect(Object.fromEntries(url.searchParams)).toEqual({
        customer_id: 'customer&1',
        search: '@scope/pkg + patch',
        severity: 'Low',
        status: 'Lightwell Network',
        ltwlsupt_ticket_id: 'LTWLSUPT-42',
        flag: 'duplicate',
        limit: '10',
        offset: '20',
        all_addressed: 'true',
      });
      expect(result).toMatchObject({
        count: 50,
        summary: { count: 140, criticalCount: 4, statusCounts: { 'Lightwell Network': 140 } },
        packages: [
          {
            componentName: '@scope/pkg',
            highestSeverity: 'Low',
            highestPublishedVersion: '1.2+rhlw.1',
            severityCounts: { critical: 0, important: 0, moderate: 0, low: 3 },
          },
        ],
      });
    } finally {
      get.mockRestore();
    }
  });

  it('preserves exact package identity including an empty version and uses the detail metadata', async () => {
    const get = jest.spyOn(axios, 'get').mockResolvedValue({
      data: {
        data: [
          {
            uuid: 'record-1',
            vulnerability_id: 'CVE-2026-1234',
            severity: 'Low',
            status: 'On Hold',
            last_updated: '2026-08-17T08:17:00Z',
            published_versions: [],
            resolution_reason: ' Awaiting input ',
            on_hold_reasons: [' Waiting for input '],
            duplicate: true,
            duplicate_of: ' LTWL-5717 ',
            duplicate_of_status: ' Validation ',
          },
        ],
        meta: { ...summary, count: 4 },
      },
    });

    try {
      const result = await getBeaconPackageVulnerabilities(
        'customer',
        {
          ecosystem: '',
          componentName: '@scope/pkg&name',
          componentVersion: '',
        },
        { limit: 1, offset: 2 },
      );
      const url = new URL(get.mock.calls[0][0], 'https://example.test');
      expect(url.pathname).toBe(
        '/api/content-sources/v1/lightwell/beacon/packages/vulnerabilities/',
      );
      expect(Object.fromEntries(url.searchParams)).toEqual({
        customer_id: 'customer',
        ecosystem: '',
        component_name: '@scope/pkg&name',
        component_version: '',
        limit: '1',
        offset: '2',
      });
      expect(result).toMatchObject({
        count: 4,
        summary: { vulnerabilityCount: 3, highestPublishedVersion: '1.2+rhlw.1' },
        vulnerabilities: [
          {
            vulnerabilityId: 'CVE-2026-1234',
            severity: 'Low',
            lastUpdated: '08-17-2026 08:17',
            resolutionReason: 'Awaiting input',
            onHoldReasons: ['Waiting for input'],
            duplicate: true,
            duplicateOf: 'LTWL-5717',
            duplicateOfStatus: 'Validation',
          },
        ],
      });
    } finally {
      get.mockRestore();
    }
  });
});
