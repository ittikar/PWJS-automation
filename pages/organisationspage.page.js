import { expect } from '@playwright/test';

export class OrganisationsPage {
  constructor(page) {
    this.page = page;

    this.rootRoleBadge = page.getByText('ROOT · READ-WRITE');
    this.notOnboardedBadge = page.getByText('NOT ONBOARDED');
    this.addOrganisationBtn = page.getByRole('button', { name: 'Add Organisation' });
  }

  async goto(url) {
    await this.page.goto(url);
  }

  // The "Add organisation" form (/organisation/create), opened from the header's organisation menu.
  async expectCreateFormShown() {
    await expect(this.page.getByRole('heading', { name: 'Add organisation', exact: true })).toBeVisible();
    await expect(this.page.getByText('Single family', { exact: true })).toBeVisible();
    await expect(this.page.getByText('Multi family', { exact: true })).toBeVisible();
    for (const field of [/Organisation legal name/, /Organisation number or code/, /Tax ID/]) {
      await expect(this.page.getByRole('textbox', { name: field }), `${field} field`).toBeVisible();
    }
    await expect(this.page.getByText('Country', { exact: false }).first()).toBeVisible();
    await expect(this.page.getByText('Data residency', { exact: false }).first()).toBeVisible();
    await expect(this.page.getByRole('button', { name: 'Add organisation', exact: true })).toBeVisible();
  }

  // Leaves the form without creating anything.
  async cancelCreate() {
    await this.page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await this.page.waitForURL(url => url.pathname !== '/organisation/create', { timeout: 15000 });
  }
}
