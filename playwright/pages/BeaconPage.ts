import { expect, type Locator, type Page } from '@playwright/test';

import { closeGenericPopupsIfExist } from '../helpers/popups';

/**
 * Page object for Beacon.
 */
export class BeaconPage {
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  get heading(): Locator {
    return this.page.getByRole('heading').and(this.page.getByTestId('lightwell-beacon-header'));
  }

  get notFoundHeading(): Locator {
    return this.page.getByRole('heading', { name: "We couldn't find that page" });
  }

  get customerSelectToggle(): Locator {
    return this.page.getByTestId('customer-id-select-toggle');
  }

  get table(): Locator {
    return this.page.getByRole('grid', { name: 'Vulnerability tracking table' });
  }

  get navigation(): Locator {
    return this.page.getByRole('navigation', { name: 'Lightwell navigation' });
  }

  get beaconNavLink(): Locator {
    return this.navigation.getByRole('link', { name: 'Beacon', exact: true });
  }

  async goto(): Promise<void> {
    await closeGenericPopupsIfExist(this.page);
    await this.page.goto('/lightwell/beacon');
  }

  async expectDenied(): Promise<void> {
    await expect(this.navigation).toBeVisible();
    await expect(this.beaconNavLink).toHaveCount(0);
    await expect(this.notFoundHeading).toBeVisible();
    await expect(this.heading).toHaveCount(0);
  }

  async expectLoaded(): Promise<void> {
    await expect(this.heading).toContainText('Beacon');
  }

  /**
   * Beacon before a customer is chosen: static copy only.
   * Does not open the customer menu. A single-customer account auto-selects and will fail here.
   */
  async expectCustomerPrompt(): Promise<void> {
    await expect(this.beaconNavLink).toBeVisible();
    await expect(this.heading).toContainText('Beacon');
    await expect(
      this.page.getByText(
        'Track your Lightwell submissions from initial review to fix availability.',
      ),
    ).toBeVisible();

    await this.page.getByRole('button', { name: 'SLA help' }).click();
    const policy = this.page.getByRole('dialog');
    await expect(policy).toContainText('Service Level Agreement policy');
    await expect(policy).toContainText('Submit findings at any time.');
    await expect(policy).toContainText('Triaged within 48 hours');
    await expect(policy).toContainText('Your severity sets the default order. Adjust at any time.');
    await expect(policy).toContainText(
      'Applied after a patched artifact is published to the repository or Lightwell Network.',
    );

    await expect(
      this.page.getByRole('heading', { name: 'Which customer would you like to view?' }),
    ).toBeVisible();
    await expect(
      this.page.getByText('Select a customer ID to view their Lightwell submissions.'),
    ).toBeVisible();
  }

  /**
   * Header time is `MM-DD-YYYY HH:mm` in the browser's local zone (`formatDateTime`).
   * The displayed minute drops seconds, so the parsed age can be up to a minute high.
   */
  async expectLastUpdatedWithin(maxAgeMs: number): Promise<void> {
    const label = this.page.locator('.lw-c-page-title-stack').getByText(/Last updated:/);
    await expect(label).toBeVisible();
    const text = await label.innerText();
    const match = text.match(/Last updated:\s*(\d{2})-(\d{2})-(\d{4})\s+(\d{2}):(\d{2})/);
    expect(match, `Could not parse Last updated from "${text}"`).not.toBeNull();

    const [, month, day, year, hour, minute] = match!;
    const updatedAt = new Date(
      Number(year),
      Number(month) - 1,
      Number(day),
      Number(hour),
      Number(minute),
    );
    const ageMs = Date.now() - updatedAt.getTime();
    // The page drops seconds, and the runner clock can lead the browser by a little.
    expect(ageMs).toBeGreaterThanOrEqual(-60_000);
    expect(ageMs).toBeLessThan(maxAgeMs);
  }

  async selectCustomer(): Promise<void> {
    await this.page.getByRole('button', { name: 'Select customer ID' }).click();
    await this.page.getByRole('menuitem').first().click();
  }

  async expectTableHasContent(): Promise<void> {
    await expect(this.table).toBeVisible();
    // Header row + at least one data row
    await expect(this.table.getByRole('row').nth(1)).toBeVisible();
  }
}
