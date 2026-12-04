/**
 * Beacon access: only Clearinghouse users see Beacon in the submenu and can open it.
 * Clearinghouse stays on the customer prompt. Production also checks that
 * the header "Last updated" time is less than 3 hours old.
 */

import { test } from '@playwright/test';

import { users } from '../../helpers/auth';
import { BeaconPage } from '../../pages/BeaconPage';

const isProd = process.env.PROD === 'true';
const THREE_HOURS_MS = 3 * 60 * 60 * 1000;

test.describe('Beacon access', () => {
  for (const { name, storageState } of users.filter((u) => u.key !== 'clearinghouse')) {
    test.describe(name, () => {
      test.use({ storageState });

      test(`${name} user cannot access Beacon`, async ({ page }) => {
        const beaconPage = new BeaconPage(page);

        await beaconPage.goto();
        await beaconPage.expectDenied();
      });
    });
  }

  const clearinghouse = users.find((user) => user.key === 'clearinghouse')!;

  test.describe(clearinghouse.name, () => {
    test.use({
      storageState: clearinghouse.storageState,
      // Opening Beacon fetches customer ids. Keep them out of prod recordings.
      ...(isProd
        ? { trace: 'off' as const, screenshot: 'off' as const, video: 'off' as const }
        : {}),
    });

    test('Clearinghouse user can open Beacon', async ({ page }) => {
      const beaconPage = new BeaconPage(page);

      await beaconPage.goto();
      await beaconPage.expectCustomerPrompt();
    });

    test('Beacon data was updated within the last 3 hours', async ({ page }) => {
      test.skip(!isProd, 'Last updated freshness is checked in production only');

      const beaconPage = new BeaconPage(page);

      await beaconPage.goto();
      await beaconPage.expectLastUpdatedWithin(THREE_HOURS_MS);
    });
  });
});
