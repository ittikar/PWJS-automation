import { test, expect } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { LoginPage } from '../pages/loginpage.page';
import { DashboardPage } from '../pages/dashboardpage.page';

const LOGIN_URL = 'https://sit-ireland-dashboard.ittikar.com/login';

// The same onboarded account the deal tests use -- change the email/password in test-data/dealUser.json.
const USER = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'test-data', 'dealUser.json'), 'utf8'));

test('(TC-REG-033) Login - welcome animation and dashboard', async ({ page }) => {
  test.setTimeout(120000);
  const loginPage = new LoginPage(page);
  const dashboardPage = new DashboardPage(page);

  await loginPage.goto(LOGIN_URL);
  await loginPage.login(USER.email, USER.password);
  await dashboardPage.waitForLoad();

  // Itti's welcome animation: animated greeting and mark, the introduction naming the
  // organisation, the three set-up steps, "All set. Welcome in.", then the home page.
  const welcome = await dashboardPage.verifyWelcomeAnimation();
  const firstName = welcome.greeting.replace(/^(Welcome back|Good to see you), /, '');
  console.log(`Welcome: "${welcome.greeting}", organisation "${welcome.organisation}", animations ${welcome.animations.join(', ')}`);

  // The greeting, organisation and account all belong to the user who signed in.
  await expect(dashboardPage.getUserEmailText(USER.email)).toBeVisible();
  console.log(`Signed in as ${USER.email} (from test-data/dealUser.json), shown on the dashboard`);
  await expect(page.getByText(new RegExp(`^${firstName}\\b`)).first(), 'greeted name matches the signed-in user').toBeVisible();
  await expect(page.getByText(welcome.organisation, { exact: true }).first(), 'organisation in the top bar').toBeVisible();

  // The welcome plays on sign-in only: reloading goes straight to the home page.
  await page.reload();
  await dashboardPage.waitForLoad();
  await expect(page.getByText('How can I help today?')).toBeVisible({ timeout: 30000 });
  await page.waitForTimeout(6000);
  await expect(page.getByText('All set. Welcome in.', { exact: true }), 'no welcome after a reload').toHaveCount(0);
});
