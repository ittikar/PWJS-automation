import { test, expect } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { LoginPage } from '../pages/loginpage.page';
import { DashboardPage } from '../pages/dashboardpage.page';
import { DealFormPage } from '../pages/dealformpage.page';
import { DealSearchPage } from '../pages/dealsearchpage.page';
import { generatePortfolioName } from '../utils/dataGenerator';
import { pickRandomFiles } from '../utils/dealForm';
import { resetDealResults, recordDealResult, assertAllAssetGroupsCovered, logCreatedDeals } from '../utils/dealResults';

const RESULTS_FILE = 'portfolioResults.json';

const LOGIN_URL = 'https://sit-ireland-dashboard.ittikar.com/login';

function portfolioCreateUrl(assetGroupSlug) {
  return `https://sit-ireland-dashboard.ittikar.com/deals/portfolios/create/details?assetGroup=${assetGroupSlug}`;
}

// The asset group's own portfolio listing, where the created deals should show up.
function portfolioListingUrl(assetGroupSlug) {
  return `https://sit-ireland-dashboard.ittikar.com/deals/${assetGroupSlug}/portfolios`;
}

// Login used to create the deals -- change the email/password in test-data/dealUser.json.
const ROOT_USER = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'test-data', 'dealUser.json'), 'utf8'));
const ASSET_GROUP_SLUGS = [
  'private-equity',
  'real-asset',
  'secondary-pre-ipo',
  'private-credit',
  'other-alternatives',
  'venture-capital',
];

async function createPortfolioPair(dealFormPage, slug) {
  // Portfolio 1: save as a draft.
  const draftName = generatePortfolioName();
  await dealFormPage.withPageRetry(portfolioCreateUrl(slug), async () => {
    await dealFormPage.fillDealDetails(draftName);
    await dealFormPage.saveAsDraft();
    await expect(dealFormPage.page.getByText('Your portfolio has been saved as a draft.')).toBeVisible({
      timeout: 15000,
    });
  });
  await dealFormPage.expectSavedInAssetGroup(slug);
  await dealFormPage.dismissConfirmationModal();

  // Portfolio 2: save (not as a draft), upload documents, and submit it fully.
  const submittedName = generatePortfolioName();
  await dealFormPage.withPageRetry(portfolioCreateUrl(slug), async () => {
    await dealFormPage.fillDealDetails(submittedName);
    await dealFormPage.saveAndContinue();
    await expect(dealFormPage.page).toHaveURL(/\/documents\?flow=create/, { timeout: 15000 });
  });
  await dealFormPage.expectSavedInAssetGroup(slug);

  await dealFormPage.reloadDataRoom();

  const files = pickRandomFiles(2);
  await dealFormPage.uploadFiles(files);
  await dealFormPage.waitForUploadsComplete(files);

  await dealFormPage.submit();

  await expect(dealFormPage.page.getByText('Submit portfolio?')).toBeVisible({ timeout: 10000 });
  await dealFormPage.dismissConfirmationModal();

  await expect(dealFormPage.page.getByText('Your portfolio has been submitted successfully.')).toBeVisible({
    timeout: 15000,
  });
  await dealFormPage.dismissConfirmationModal();

  return { draftName, submittedName };
}

test('TC-REG-134', async ({ page }) => {
  // This test does a single login followed by 6 full asset-group create+submit cycles, each
  // followed by a search of the listing to confirm both deals show up there (retried when a
  // deal isn't found yet), which comfortably exceeds the project's default test timeout.
  test.setTimeout(900000);

  const loginPage = new LoginPage(page);
  const dashboardPage = new DashboardPage(page);
  const dealFormPage = new DealFormPage(page);
  const dealSearchPage = new DealSearchPage(page);

  await loginPage.goto(LOGIN_URL);
  await loginPage.login(ROOT_USER.email, ROOT_USER.password);

  await dashboardPage.waitForLoad();
  await dashboardPage.dismissQuickTour();

  resetDealResults(RESULTS_FILE);

  for (const slug of ASSET_GROUP_SLUGS) {
    try {
      const { draftName, submittedName } = await createPortfolioPair(dealFormPage, slug);

      // The confirmation messages alone aren't proof: only count the pair as created once both
      // deals are actually listed under this asset group, with the expected draft/submitted status.
      const uiCheck = await dealSearchPage.verifyDealPair(portfolioListingUrl(slug), { draftName, submittedName });
      recordDealResult(RESULTS_FILE, slug, {
        dealType: 'portfolio',
        status: uiCheck.ok ? 'SUCCESS' : 'FAILED',
        draftName,
        submittedName,
        draftStatus: uiCheck.draftStatus,
        submittedStatus: uiCheck.submittedStatus,
        error: uiCheck.error,
      });
    } catch (err) {
      // Record the failure and keep going, so one asset group's problem doesn't prevent
      // the rest from being attempted; the final coverage check still reports it.
      recordDealResult(RESULTS_FILE, slug, { dealType: 'portfolio', status: 'FAILED', error: err.message });
    }
  }

  // Confirm a portfolio was actually created for every asset class, not just that the loop ran.
  assertAllAssetGroupsCovered(RESULTS_FILE, ASSET_GROUP_SLUGS);
  logCreatedDeals(RESULTS_FILE);
});
