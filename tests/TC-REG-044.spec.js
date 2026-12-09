import { test, expect } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { LoginPage } from '../pages/loginpage.page';
import { DashboardPage } from '../pages/dashboardpage.page';
import { OrganisationsPage } from '../pages/organisationspage.page';

const LOGIN_URL = 'https://sit-ireland-dashboard.ittikar.com/login';

// A registered account whose organisation is not onboarded yet -- change it in test-data/newUser.json.
const USER = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'test-data', 'newUser.json'), 'utf8'));

test('TC-REG-044, TC-REG-051, TC-REG-054', async ({ page }) => {
  test.setTimeout(180000);
  const loginPage = new LoginPage(page);
  const dashboardPage = new DashboardPage(page);
  const organisationsPage = new OrganisationsPage(page);

  await loginPage.goto(LOGIN_URL);
  await loginPage.login(USER.email, USER.password);

  await dashboardPage.waitForLoad();
  await dashboardPage.dismissQuickTour();

  // Deal creation is blocked until onboarding is complete.
  await expect(dashboardPage.dealsUnlockBanner).toBeVisible();

  // Onboarding options are offered to the new user.
  await expect(dashboardPage.selfServiceOnboardingBtn).toBeVisible();
  await expect(dashboardPage.assistedOnboardingBtn).toBeVisible();

  // Route 1: "Search screens" -> Organisations. The user is the ROOT user of their
  // organisation, and it is not yet onboarded.
  await dashboardPage.openViaSearch('Organisations');
  await expect(organisationsPage.rootRoleBadge).toBeVisible();
  await expect(organisationsPage.notOnboardedBadge.first()).toBeVisible();
  await expect(organisationsPage.addOrganisationBtn).toBeVisible();

  // The organisation menu in the header: the user's organisation (Not onboarded, ROOT), Create
  // organisation and Manage organisations. Users is only offered once the organisation is onboarded.
  await dashboardPage.goHome();
  const menuItems = await dashboardPage.openOrgMenu();
  const current = menuItems[0];
  expect(current, 'current organisation in the menu').toMatch(/Not onboarded/i);
  expect(current).toMatch(/ROOT/);
  expect(menuItems).toEqual(expect.arrayContaining(['Create organisation', 'Manage organisations']));
  expect(menuItems, 'no Users before onboarding').not.toContain('Users');
  await page.keyboard.press('Escape');

  // Route 2: organisation menu -> Manage organisations: the same Organisations page.
  await dashboardPage.openViaOrgMenu('Manage organisations');
  await expect(organisationsPage.rootRoleBadge).toBeVisible();
  await expect(organisationsPage.notOnboardedBadge.first()).toBeVisible();

  // Organisation menu -> Create organisation: the "Add organisation" form opens with its fields.
  // It is cancelled, not submitted: a second, un-onboarded organisation would send every later
  // login of this account to the organisation selector.
  await dashboardPage.goHome();
  await dashboardPage.openViaOrgMenu('Create organisation');
  await organisationsPage.expectCreateFormShown();
  await organisationsPage.cancelCreate();
});
