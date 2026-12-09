# Ittikar Regression Test Suite

This document describes what each Playwright test in `tests/` does: the accounts and data it uses, every action it takes in the app, what it checks, and what it writes back for later tests.

All tests run against the SIT environment: `https://sit-ireland-dashboard.ittikar.com`.

## Contents

1. [How the suite fits together](#1-how-the-suite-fits-together)
2. [Running the tests](#2-running-the-tests)
3. [Accounts and test data files](#3-accounts-and-test-data-files)
4. [Test cases](#4-test-cases)
   - [TC-REG-033: Log in and check the welcome animation](#tc-reg-033-log-in-and-check-the-welcome-animation)
   - [TC-REG-044: New user's dashboard and organisations](#tc-reg-044-new-users-dashboard-and-organisations)
   - [TC-REG-111: Invite Normal and Admin users](#tc-reg-111-invite-normal-and-admin-users)
   - [TC-REG-134: Create portfolios in every asset group](#tc-reg-134-create-portfolios-in-every-asset-group)
   - [TC-REG-146: Create opportunities in every asset group](#tc-reg-146-create-opportunities-in-every-asset-group)
   - [TC-REG-168: Create club deals in every asset group](#tc-reg-168-create-club-deals-in-every-asset-group)
   - [TC-REG-203: Run due diligence on published deals](#tc-reg-203-run-due-diligence-on-published-deals)
   - [TC-REG-217: Request and approve club deal data rooms](#tc-reg-217-request-and-approve-club-deal-data-rooms)
5. [Page objects and helpers](#5-page-objects-and-helpers)
6. [App behaviour the tests work around](#6-app-behaviour-the-tests-work-around)
7. [Known issues and open items](#7-known-issues-and-open-items)
8. [API tests (`api-tests/`)](#8-api-tests-api-tests)

---

## 1. How the suite fits together

The tests fall into two independent chains.

**New-user test.** TC-REG-044 checks a not-yet-onboarded user's dashboard, using the account in `test-data/newUser.json`. It isn't in `npm run suite`. In December 2026 two tests were **deleted**, because SIT no longer has any signup in the UI: the home page and `/login` offer only Sign In, and `/signup` redirects home.
- TC-REG-001 (signup with an emailed code).
- TC-REG-074 (self-service onboarding: AUM details and company verification), which needed a freshly signed-up account each time.

**Login.** TC-REG-033 logs in with the same onboarded account the deal tests use (`test-data/dealUser.json`) and checks the welcome animation. It doesn't depend on a signup.

**Deal chain.** These tests use a fixed, already-onboarded account (see [Accounts](#3-accounts-and-test-data-files)).

```
TC-REG-134  portfolios      ┐
TC-REG-146  opportunities   ├─► deals become Published once due diligence is approved
TC-REG-168  club deals      ┘
     │
     ├─► TC-REG-203  runs due diligence on Published portfolios and opportunities
     └─► TC-REG-217  requests club deal data rooms from a second account, owner approves
```

TC-REG-111 (inviting users) is standalone.

**API tests.** `api-tests/` covers the same features by calling the backend directly, without a browser, using the deal-chain accounts. See [section 8](#8-api-tests-api-tests).

There are six asset groups: Private Equity, Real Asset, Secondary & Pre-IPO, Private Credit, Other Alternatives and **Venture Capital**. The app added Venture Capital in November 2026. Every UI deal test (134, 146, 168, 203, 217) and the API tests cover all six.

## 2. Running the tests

Run tests that share an account **one at a time** (`--workers=1`). The Playwright config runs tests in parallel by default, and two tests logged in to the same account at once interfere with each other.

| What | Command |
|---|---|
| New-user test | `npx playwright test tests/TC-REG-044.spec.js --project=chromium` |
| Deal chain | `npx playwright test tests/TC-REG-134.spec.js tests/TC-REG-146.spec.js tests/TC-REG-168.spec.js tests/TC-REG-203.spec.js tests/TC-REG-217.spec.js --project=chromium --workers=1` |
| One test, visible browser | `npx playwright test tests/TC-REG-217.spec.js --project=chromium --headed` |
| `npm run suite` | The main regression run: **033 → 111 → 134 → 146 → 168 → 203 → 217**, headed, one at a time, no retries. Login with the welcome animation, inviting users (via Search screens and the organisation menu), deal creation in every asset group (portfolios, opportunities, club deals with a participant), due diligence and data room requests. It leaves out only the new user's dashboard and organisations test (044). It needs nobody at the machine. Takes about 30–40 minutes. |
| `npm run suite:full` | Every `.spec.js` file in `tests/`, in file-name order (033 → 044 → 111 → 134 → 146 → 168 → 203 → 217). A new spec file is picked up automatically. |
| `npm run smoke` | All eight tests, headed, one worker, one retry. |
| `npm run api` | Runs every API test in `api-tests/` (no browser), one at a time. About 4–5 minutes. See [section 8](#8-api-tests-api-tests). |
| HTML report | `npx playwright show-report` |

Files run in alphabetical order with one worker, so the commands above keep the chains in sequence.

**Typical durations:** TC-REG-134 and TC-REG-146 take about 2½ minutes each, TC-REG-168 about 10 minutes, TC-REG-203 about 1½ minutes and TC-REG-217 about 5 minutes.

## 3. Accounts and test data files

### Accounts

| Account | Organisation | Used by | Where it's set |
|---|---|---|---|
| Not-onboarded account (currently `user17949193583345675@yopmail.com`) | Atlas Capital | 044 | `newUser.json` (originally created by the now-deleted TC-REG-001) |
| `sasottijotro-8363@yopmail.com` | (Root user) | 111 | Hard-coded in `TC-REG-111.spec.js` |
| Main test account (currently `brakeiquaudaubu-1977@yopmail.com`) | Brakeiquaudaubu Pvt Ltd | 033, 134, 146, 168, 203, owner in 217, and the API tests | `test-data/dealUser.json` |
| Data room requester (currently `youyejoufrola-9251@yopmail.com`) | Youyejoufrola Pvt Ltd | Requester in 217, API-001, API-007 and API-008 | `test-data/dataRoomRequester.json` |

To switch the deal tests to another account, edit the email and password in `test-data/dealUser.json`. The account must be onboarded, or it can't create deals. In TC-REG-217 the requester must belong to a **different organisation** from the owner; the test stops immediately if both files hold the same email.

### Files in `test-data/`

| File | Read or written | Purpose |
|---|---|---|
| `newUser.json` | Read by 044 | A registered account whose organisation isn't onboarded: email, password, name, organisation. Replace it to test with another account. |
| `dealUser.json` | Read by 033, 134, 146, 168, 203, 217 and the API tests | The one main test account: TC-REG-033 logs in and checks the welcome animation with it, and the deal tests create deals with it. |
| `dataRoomRequester.json` | Read by 217 and the API tests | Data room requester login. |
| `kybData.json` | Read by 168 and API-005 | What to enter in the company verification (Sumsub) widget: residence option, entity type, the document file for each document type, and the beneficiary's details. The beneficiary includes gender, tax residence and address, which only the club deal participant's form asks for. Also `participant`: the club deal participant's company name prefix, country (India) and registration number prefix, which a 6-digit stamp completes as a valid CIN. |
| `portfolioResults.json` | Written by 134 | Per asset group: draft name, submitted name, statuses seen in the UI, and the error if any. |
| `opportunityResults.json` | Written by 146 | Same, for opportunities. |
| `clubDealResults.json` | Written by 168 | Same, for club deals, plus the deal with a participant: its name and status, the participant company, Sumsub applicant ID and participant status. |
| `dueDiligenceResults.json` | Written by 203 | Per deal type and asset group: the deal due diligence was started on, or why it was skipped or failed. |
| `dataRoomRequestResults.json` | Written by 217 | Per asset group: the club deal whose data room was requested and approved, or why it was skipped or failed. |

The `dataroom/` folder holds sample PDF files. The deal tests (UI and API) upload two of them at random to each submitted deal's data room.

---

## 4. Test cases

### TC-REG-033: Log in and check the welcome animation

**File:** `tests/TC-REG-033.spec.js` · **Account:** `dealUser.json` · **Timeout:** 2 min

**Purpose:** a user can log in, sees Itti's welcome animation, and lands on their own dashboard.

**The welcome animation** plays straight after every sign-in, not after a page reload. It lasts about 10 seconds:
1. The Itti mark appears, animated, with the greeting **"Welcome back, &lt;first name&gt;"** (or "Good to see you, &lt;first name&gt;"), revealed with a wipe.
2. A card says "I'm Itti, your AI assistant on Ittikar." and "Setting up **&lt;organisation&gt;** for you."
3. Three steps run in turn, each ending in a chip: Verifying your organisation… → **Organisation verified**, Tailoring your dashboard… → **Dashboard tailored**, Preparing your suggestions… → **Suggestions ready**.
4. **"All set. Welcome in."** Then the card collapses, and the greeting stays as the home page's heading, above "How can I help today?".

**Actions:**
1. Log in with the account in `dealUser.json`. If it belongs to more than one organisation, pick the first onboarded one.
2. Wait for the dashboard (`/itti`) and follow the welcome animation (`DashboardPage.verifyWelcomeAnimation`).
3. Reload the page.

**Checks:**
- The greeting appears and has a CSS animation running (`greetingWipe`).
- The Itti mark is animated (`ittiWordWipe`).
- Itti's introduction appears and names an organisation.
- All three step chips and "All set. Welcome in." appear.
- The card then collapses (fades to opacity 0), and the greeting and "How can I help today?" stay.
- The greeted first name, the organisation and the user's email all appear on the dashboard (sidebar and top bar).
- After the reload, the dashboard loads **without** the welcome animation.

The terminal shows what was seen, for example: `Welcome: "Welcome back, Youyejou", organisation "Youyejoufrola Pvt Ltd", animations greetingWipe, ittiWordWipe`.

### TC-REG-044: New user's dashboard and organisations

**File:** `tests/TC-REG-044.spec.js` · **Also covers:** TC-REG-051, TC-REG-054 · **Account:** `test-data/newUser.json` · **Timeout:** 3 min

**Purpose:** a new, not-yet-onboarded user sees the right restrictions and options, and can reach the organisation screens both ways the app offers: **Search screens** and the **organisation menu** in the header.

**Actions:**
1. Log in as the latest signed-up user and wait for the dashboard. The Quick tour prompt is dismissed whenever it appears.
2. **Search screens** (top of the sidebar): type "Organisations" and pick the match.
3. Back to Home, then open the **organisation menu** (the organisation name at the top left of the header).
4. **Organisation menu → Manage organisations.**
5. Back to Home, then **Organisation menu → Create organisation**. Check the form, then click **Cancel**. Nothing is created: a second organisation that isn't onboarded would send every later login of this account to the organisation selector, which only picks onboarded ones.

**Checks:**
- The "Deals unlock once you're onboarded" banner is shown.
- Both **Self-Service Onboarding** and **Assisted Onboarding** are offered.
- Through search, `/organisation` opens with the **Organisations** heading. The user has the **ROOT · READ-WRITE** role, the organisation is **NOT ONBOARDED**, and **Add Organisation** is offered.
- The organisation menu lists:
  - the user's organisation, marked **Not onboarded · ROOT**;
  - **Create organisation** and **Manage organisations**;
  - but **not Users**, which only appears once the organisation is onboarded.
- Manage organisations opens the same Organisations page, with the same badges.
- Create organisation opens `/organisation/create`, headed **Add organisation**. It has:
  - Single family / Multi family;
  - Organisation legal name, Organisation number or code, Tax ID, Country and Data residency;
  - an **Add organisation** button.
- Cancel leaves the form.

### TC-REG-111: Invite Normal and Admin users

**File:** `tests/TC-REG-111.spec.js` · **Account:** `sasottijotro-8363@yopmail.com` (hard-coded) · **Timeout:** 3 min · **In `npm run suite`**

**Purpose:** a root user can reach **Users** both ways the app offers (the sidebar no longer has a Users link), and add members with different roles.

**Actions:**
1. Log in as the root user. The Quick tour prompt is dismissed whenever it appears.
2. **Search screens:** type "Users" and pick the match. On the Users page, click **Add User** and fill in:
   - First name "Normal", Last name "User";
   - email `normal.user.<timestamp>@yopmail.com`;
   - role **Normal**.

   Then submit.
3. Back to Home, then open the **organisation menu** in the header and check its items. Then choose **Users**, and add "Admin", "User", `admin.user.<timestamp>@yopmail.com`, role **Admin**.

**Checks:**
- Both routes open `/users` with the **Users** heading.
- The organisation menu offers **Create organisation**, **Manage organisations** and **Users**.
- After each invite, "The member has been successfully added. Temporary credentials have been emailed to them." is shown.
- Both new email addresses appear in the users list.

---

### TC-REG-134: Create portfolios in every asset group

**File:** `tests/TC-REG-134.spec.js` · **Account:** `dealUser.json` · **Timeout:** 15 min

**Purpose:** a portfolio can be saved as a draft and fully submitted in each of the six asset groups, and each one shows up in that group's listing. That's 12 portfolios per run: a draft and a submitted one per group.

**For each asset group, in turn:**

*Portfolio 1: saved as a draft*
1. Open `/deals/portfolios/create/details?assetGroup=<group>`.
2. Enter a generated name such as "Summit Yield Portfolio 1793613757800".
3. Choose an **Asset Class**. The test waits until the dropdown lists exactly that group's asset classes (see [section 6](#6-app-behaviour-the-tests-work-around)), then picks one at random.
4. Pick a random **Sector**, **Nature of the Portfolio**, **Country**, and **State** and **City** where the country has them.
5. Click **Save as Draft**, check "Your portfolio has been saved as a draft.", and confirm the app saved it under the intended asset group.
6. Click **OK**.

*Portfolio 2: fully submitted*
1. Open the same create page and fill in the details the same way.
2. Click **Save & Continue**, check the page moves to the Documents step, and confirm the intended asset group again.
3. Reload the page (the data room sometimes gets stuck on "Loading data room…").
4. Upload two random PDFs from `dataroom/` and wait for both uploads to finish.
5. Click **Submit**, check the "Submit portfolio?" dialog, and click **OK**.
6. Check "Your portfolio has been submitted successfully." and click **OK**.

*Check in the UI*
1. Open the asset group's portfolio search, scoped to that group. Search each portfolio by name with **Include drafts** ticked. If a portfolio isn't found, the search is retried up to 3 times, 5 seconds apart.
2. The draft must be listed with status **Draft**.
3. The submitted portfolio must be listed with any status other than Draft. Right after submission it shows **Setting Up Data Room**.

**Final check:** all six asset groups are recorded as SUCCESS. If any isn't, the error names each failing group and the reason, for example `draft "…" not found in /deals/real-asset/portfolios`.

**Output:** `test-data/portfolioResults.json`.

**Notes:**
- One failing asset group doesn't stop the others; each is tried and reported.
- If a page hangs or a dropdown freezes, the whole create step is retried from a fresh page load, up to 3 times.

### TC-REG-146: Create opportunities in every asset group

**File:** `tests/TC-REG-146.spec.js` · **Account:** `dealUser.json` · **Timeout:** 15 min

The same flow as TC-REG-134, for opportunities (12 per run: a draft and a submitted one in each of the six groups):
- Create page: `/deals/opportunities/create/details?assetGroup=<group>`.
- Messages: "Your opportunity has been saved as a draft.", "Submit opportunity?", "Your opportunity has been submitted successfully."
- The UI check searches the group's opportunities listing.

**Output:** `test-data/opportunityResults.json`.

### TC-REG-168: Create club deals in every asset group

**File:** `tests/TC-REG-168.spec.js` · **Account:** `dealUser.json` · **Timeout:** 40 min · **Needs:** `SUMSUB_APP_TOKEN` and `SUMSUB_SECRET_KEY` in `.env`

The same overall flow as TC-REG-134, for club deals, but with **three** club deals per asset group (18 in all): a draft, a submitted deal without participants, and a submitted deal with a participant verified in Sumsub. The club deal form and steps differ:

**Deal details (all three deals):**
- Name such as "Pinnacle Frontier Club Deal 1793613804246".
- Asset Class (waiting for the group's own list, as above) and a random Sector.
- **Target investment amount:** a random whole number of millions from $5M to $99M.
- **Minimum ticket size:** a random multiple of $50,000 from $50,000 to $950,000.
- Random Country, State and City, and Nature of Deal.
- **Settlement Type:** Standard or Tokenized, at random.

**Draft:** click **Save as Draft** and check "Your deal has been saved as a draft."

**Submitted deal:**
1. Click **Save & Continue**. The page moves to the **People and Organisations** step, which portfolios and opportunities don't have.
2. Click **Skip & Continue**.
3. Upload two random PDFs, click **Submit**, check "Submit deal?", then "Your deal has been submitted successfully."

**Deal with a participant**, in every asset group. This takes about 1.5 minutes per group.

1. Create a club deal (same details as above) and click **Save & Continue**.
2. On **People and Organisations**, click **Add People and Organisations** and enter the participant from `kybData.json` → `participant`:
   - **Company Name:** "QA Participant Co <timestamp>".
   - **Country:** India.
   - **Registration No:** a valid Indian CIN, made from the prefix `U72900KA2015PTC` plus 6 digits. Sumsub checks the format for India.
   - Check that the participant is saved with status **KYB_PENDING** ("KYB Pending" on the page). Then click **Continue**.
3. Upload two PDFs, **Submit**, then **OK** on "Submit deal?".
4. "Would you like to verify the participant now?" → **Yes**. This opens the participant's Sumsub company verification at `/deals/launch-kyc`, and the test captures the applicant ID from `websdkInit`.
5. Fill in the widget from `test-data/kybData.json`:
   - **Intro, privacy and residence:** click Continue. Then handle whichever of these the widget shows, in any order, clicking Continue again if a click is ignored:
     - **Data and Privacy:** tick the personal-data acknowledgement and Continue (added by Sumsub in December 2026).
     - **Confirm your country of residence:** choose the residence option and Continue.
   - **Company data:** click **Find company**, then **Enter company data manually** or **Search again**, whichever is offered, until the "Company information" form appears. A test company isn't in any registry. Check the company name, choose the **Type of entity** if the form asks for it, and click **Save and continue**.
   - **Company documents:** upload a PDF for each required type (Incorporation certificate, Shareholder registry, Proof of address, Director registry), using whichever document-type picker the widget shows, then Continue. If the widget stays on this step, re-upload what's missing and try again.
   - **Associated parties:** add one individual with roles UBO and Shareholder, reason "Owns 25% or more", 100% ownership, name, date of birth, email, phone, nationality, gender, tax residence country, post code, city and state. Then **Create beneficiary**.
   - **Submit:** tick **Cannot be identified** for Trustee if it's offered, and click **Submit**. The widget shows "One last step".
6. **Sumsub check:**
   - The applicant's `externalUserId` is the participant's ID and its company name matches.
   - Approve it through the API, then check that the review answer is **GREEN**.
7. **App check:** the participant is linked to that applicant (`complianceProviderId`) and its status is **KYB_SUBMITTED**. The test reads this by replaying the app's own participants call. The app keeps showing KYB_SUBMITTED after approval, because Sumsub still waits for the beneficiary's own identity check.

**UI check:** all three deals are searched in `/deals/<group>/club-deal`.
- The draft must have status Draft.
- Both submitted deals, with and without the participant, must have a status other than Draft.

**Result per asset group:** the group counts as SUCCESS only if all three deals were created and found, and the participant checks above passed. If one part fails, the others are still attempted, and the error names the part that failed.

**Output:** `test-data/clubDealResults.json`. Each entry has the draft and submitted names and statuses, plus:
- `participantDealName` and `participantDealStatus`.
- `participantCompany`, `participantApplicantId` and `participantKybStatus`.

When all 6 groups succeed, the log lists all 18 deals.

---

### TC-REG-203: Run due diligence on published deals

**File:** `tests/TC-REG-203.spec.js` · **Account:** `dealUser.json` · **Timeout:** 15 min

**Purpose:** due diligence can be started on one of the account's own Published portfolios and opportunities in each asset group.

**For portfolios, then opportunities, in each asset group:**
1. Open the group's search page and filter by status **Published**, then scroll until every result is loaded.
2. Keep only the account's **own** deals, the tiles with an **Edit** button. The search also returns other organisations' Published deals, and those are never used.
3. If none is left, record the group as **SKIPPED** and move on. Otherwise open the first own deal's page.
4. Check the page heading matches the deal's name.
5. Check the deal doesn't belong to a *different* asset group. The breadcrumb, such as "Private Equity · Portfolio · Search Funds", must not name another group. Older deals created with a generic asset class show no group in the breadcrumb, for example "Portfolio · Special Situations"; these are accepted.
6. Click **Run Due Diligence**, check the "Run due diligence?" dialog appears, and click **Run due diligence**.
7. Wait up to 2 minutes for due diligence to show as started, reloading the page while waiting. Either the status shows **DD In Progress**, or the page shows "Due diligence is running".
8. Check **Run Due Diligence** is now disabled.

**Checks:** no asset group FAILED. Skipped groups are listed as annotations in the report but don't fail the test.

**Output:** `test-data/dueDiligenceResults.json`.

**Notes:**
- The test only checks that due diligence **started**. The run itself takes 10–15 minutes in the background, and the test doesn't wait for it.
- Each run uses up Published deals, because a deal with due diligence running is no longer Published. New deals are only Published once a business expert approves their due diligence, so creating deals beforehand no longer refills them.

### TC-REG-217: Request and approve club deal data rooms

**File:** `tests/TC-REG-217.spec.js` · **Accounts:** owner from `dealUser.json`, requester from `dataRoomRequester.json` · **Timeout:** 15 min

**Purpose:** a user from one organisation can request access to another organisation's club deal data room, and the owner can approve it.

**Setup:** both accounts log in, each in its own browser session, and stay logged in for the whole test.

**For each asset group, in turn:**

*Find a deal to request (owner)*
1. Open the group's club deal search, filter by **Published**, and scroll until every result has loaded.
2. Keep only the owner's own deals: those whose tile has an **Edit** button. This search also returns other organisations' published deals.
3. Take them one at a time and open the deal's page to get its link.

*Request access (requester)*
1. Open the same deal link and check the heading matches.
2. If **Request Data Room Access** isn't available, because it has already been requested or granted, try the owner's next deal.
3. Click **Request Data Room Access**. The request is sent straight away; there's no confirmation step.
4. Check "Your request to access the data room has been submitted.", click **OK**, and check the button changes to **Access Requested** and is disabled.

*Approve (owner)*
1. Open **Data Room Requests** → **Received**.
2. In the deal's row, which shows "Wants access", click **Approve**.
3. Check "Access request approved successfully." and click **OK**.
4. Check the row now shows **Can view**, with **View data room** and **Remove** buttons.

*Confirm (requester)*
1. Open **Data Room Requests** → **Sent**.
2. Check the deal's row shows **You can view**, with a **View data room** button.

If none of the owner's Published club deals in a group can still be requested, the group is recorded as **SKIPPED**.

**Checks:** no asset group FAILED.

**Output:** `test-data/dataRoomRequestResults.json`.

**Notes:**
- Each run uses up deals: once the requester has access to a deal, it can't be requested again. New club deals are only Published once a business expert approves their due diligence, so running TC-REG-168 beforehand no longer refills them.
- The test doesn't remove access afterwards.

---

## 5. Page objects and helpers

### Page objects (`pages/`)

| File | Screen | Main actions |
|---|---|---|
| `loginpage.page.js` | Login | Log in; picks the first onboarded organisation if the organisation selector appears |
| `dashboardpage.page.js` | Dashboard (`/itti`) | Wait for load, check the post-login welcome animation (`verifyWelcomeAnimation`), dismiss the Quick tour (also automatically, whenever its prompt blocks the page), open a screen through Search screens (`openViaSearch`) or the header's organisation menu (`openOrgMenu`, `openViaOrgMenu`), go Home; onboarding buttons and the "Deals unlock" banner |
| `organisationspage.page.js` | Organisations | ROOT role and NOT ONBOARDED badges, Add Organisation; check the Create organisation form and cancel it |
| `userspage.page.js` | Users | Add a user with a role and check the success message |
| `dealformpage.page.js` | Deal create forms | Fill portfolio/opportunity or club deal details, choose the group's asset class, save draft, save and continue, skip participants or add a participant organisation and continue, upload files, submit, dismiss dialogs, confirm the saved asset group |
| `dealsearchpage.page.js` | Deal search (all three types) | Open the search scoped to an asset group, find a deal by name and read its status, find Published deals (or only the account's own), open a deal, check a draft/submitted pair or a single submitted deal |
| `dealviewpage.page.js` | A deal's own page | Run due diligence and confirm it started; request data room access |
| `dataroomrequestspage.page.js` | Data Room Requests | Switch between Received and Sent, approve a request, wait for a row's status |
| `kybverificationpage.page.js` | Company verification (Sumsub widget) | Accept the intro (and the Data and Privacy and residence screens, if shown), get past the company search whichever way it goes, confirm company data, upload company documents with either type picker, add an individual beneficiary (with address fields if asked), and submit. Used for club deal participants (168). |

### Helpers (`utils/`)

| File | Purpose |
|---|---|
| `dataGenerator.js` | Deal names (`<Adjective> <Noun> <Type> <timestamp>`) |
| `dealForm.js` | Picks random PDFs from `dataroom/` |
| `sumsubApi.js` | Signed calls to the Sumsub API: approve an applicant, read an applicant's review status. Needs `SUMSUB_APP_TOKEN` and `SUMSUB_SECRET_KEY` in `.env`. |
| `dealResults.js` | Records each asset group's deal result, merges them into the results file, fails with the list of groups that didn't succeed, and logs every created deal once all groups succeed |

---

## 6. App behaviour the tests work around

| Behaviour | Effect | How the tests handle it |
|---|---|---|
| For a second or two after the deal form loads, **Asset Class** lists generic or all classes before narrowing to the page's asset group. | The app files a deal under the group its asset class belongs to, so a class picked from the early list can put the deal in the wrong group. | Wait until the options exactly match the group's classes, then pick one. Afterwards, check the group the app saved. |
| Clicking a listing's **Search** button before the page finishes loading opens a search across **all** asset groups. | A deal could appear to be in the right group when it isn't. | Open the search page directly with the asset group in the URL. |
| The **Published** search returns other organisations' published deals as well as your own. | A test could act on someone else's deal. | TC-REG-203 and TC-REG-217 keep only tiles with an Edit button, which only the owner's tiles have. |
| A deal's page refreshes itself only every 60 seconds, and its status can say "Published" while due diligence is already running. | A due diligence check could miss a run that has started. | Reload while waiting, and accept either "DD In Progress" or "Due diligence is running". |
| The deal data room can get stuck on "Loading data room…" after saving. | Files can't be uploaded. | Reload the page before uploading. |
| **Request data room access** sends immediately, and a sent request can't be withdrawn. | A mistaken click can't be undone. | Only request the owner's own deals, from the deal's page. |
| Since November 2026, a submitted deal is only **Published** after a business expert gives its due diligence final approval. Until then it waits in "DD awaiting final approval". | Tests that need Published deals (203, 217) use up the ones that exist, and new deals don't replace them on their own. | Groups with nothing to use are SKIPPED, not FAILED. To get them running again, ask for some submitted deals in that group to be approved. |
| Straight after a club deal with a participant is submitted, the deal can still be at the Submitted stage when you click **Yes** to verify the participant. The backend then refuses with 422 ("…isn't available while the deal is at the Submitted stage"), and the Sumsub widget never opens. | TC-REG-168 timed out waiting for the widget. | TC-REG-168 watches the `launch-kyc` response, and on that refusal waits 5 seconds and clicks **Yes** again (up to 6 times). Any other refusal fails with the backend's message. |
| In the Sumsub widget, the first **Continue** on "Confirm your country of residence" is sometimes ignored. | The widget stays on that screen. | Click Continue again until the screen moves on. If the widget shows a screen the test doesn't expect, the error lists its headings and buttons and saves a screenshot as `test-results/kyb-widget-<time>.png`. |
| The **Take a quick tour** prompt can pop up at any time after login, on any screen. While it's open, the page behind it is hidden from accessibility queries. | Headings and buttons on the page "can't be found". | `DashboardPage` registers a Playwright locator handler that clicks **Not now** whenever the prompt blocks an action or check. |
| Sumsub added a **Data and Privacy** screen after the widget's intro (December 2026). Continue stays disabled until the personal-data checkbox is ticked. | TC-REG-168 stopped there in every asset group. | Tick the box and Continue, then carry on with the residence question if it follows. |
| Each asset group's result is staged in `test-data/.deal-results/`. A second run of the same test at the same time (for example one started from the VS Code Playwright extension) used to reset that folder. | The first groups' results were lost ("no result recorded"). | Each run now stages its results in its own folder, `<results file>-<process id>-<time>`. |
| The welcome card stays in the page after the animation ends. It is faded to opacity 0 and collapsed, not removed. | Playwright still counts its text as visible. | TC-REG-033 checks that an ancestor of the card's text has opacity 0. |

## 7. Known issues and open items

1. **Signup is gone from SIT, so TC-REG-001 and TC-REG-074 were deleted (December 2026).** In a headless run of every test, TC-REG-001 waited 7 minutes for the **Create Account** button and failed. The home page, `/login` and `/signup` have no signup control of any kind. TC-REG-074 needed an account that hadn't started onboarding, and without signup there was no way to get one. The signup page object and helpers (`signuppage.page.js`, `otpReader.js`, `jsonWriter.js`, `signupData.json`) and 074's chat page object (`onboardingchatpage.page.js`) were deleted with them.
2. **Due diligence was started on other organisations' deals in earlier runs.** Before December 2026, TC-REG-203 took the first Published result, and that search includes other organisations' deals. On 10 November most of the deals it chose belonged to Youyejoufrola Pvt Ltd, and on 9 December it picked "MILANO INVESTMENT PARTNERS SGR – PORTFOLIO – PC" and "– OPPORUNITY – PC". Those runs can't be undone. It now uses only the account's own deals.
3. **A data room request that couldn't be withdrawn.** While building TC-REG-217, a request was sent from `youyejoufrola-9251` for "QA E2E PE BUYOUT 1106", a deal owned by neither test account. It is waiting for that deal's owner to approve or reject it.
4. **Accounts are shared.** Two runs using the same account at the same time interfere with each other. Agree with anyone else running the suite before starting a deal-chain run.
5. **The sidebar's Users and Organisations links are gone (December 2026).** The screens are reached through **Search screens** or the organisation menu in the header, and TC-REG-044 and TC-REG-111 test both routes. **Users** is only in that menu once the organisation is onboarded.
6. **Older deals with generic asset classes.** Deals created before the asset-class fix (around 2 November) have classes like "Special Situations" that belong to no group's list. Their pages show no asset group in the breadcrumb.

---

## 8. API tests (`api-tests/`)

The same features as the UI suite, tested by calling the backend directly, with no browser. They run as their own Playwright project, `api`. Specs are named `*.api.spec.js`.

**Run:** `npm run api`, or one file with `npx playwright test --project=api api-tests/API-005-club-deals.api.spec.js`.

**Needs:**
- The accounts in `test-data/dealUser.json` and `test-data/dataRoomRequester.json`.
- `SUMSUB_APP_TOKEN` and `SUMSUB_SECRET_KEY` in `.env` for the participant tests in API-005.

**Not covered:**
- Signup, which no longer exists in the app.
- The AUM onboarding step, because it's driven by the Itti chat, not by an endpoint.

### How the tests log in

`api-tests/helpers/apiClient.js` signs in the same way the dashboard does:
1. A Cognito password login (`USER_PASSWORD_AUTH`) returns an ID token and an access token.
2. `GET /app-metadata` is called with `session-token` set to base64 of `{"id_token", "access_token"}`. It returns the session token (the access token) and the user's organisations.
3. `POST /preferences/login` is called with `{org_ref_id}`. Until this step, every call is refused with 403.
4. Every later call sends two headers: `session-token: <access token>` and `redirect-uri: https://sit-ireland-dashboard.ittikar.com/auth`. The token lasts 3 hours.

**Writes:** every POST and PATCH needs a new `x-idempotency-key` header. Without it the backend returns 400 `VALIDATION_ERROR`. The client adds one automatically.

**Documents** are stored in a separate document service (`mondevo-connect.dms.ittikar.com`). `GET …/<id>/session` gives a token for that deal's data room, plus the groups allowed to read and own its files. Uploading one file takes three calls:
1. Create a dossier in a data room category folder.
2. Upload the content (`x-s3-config-id: ireland`, so the file goes to the Ireland bucket).
3. File a "sheet" that links the two.

All of this is in `helpers/dataRoom.js`.

### Files

| File | Scenarios |
|---|---|
| `API-001-auth` | Both accounts log in and read their profile (onboarded organisation, root/admin role). Refused cases: a wrong password, no session token, a made-up token, and a write without an idempotency key. |
| `API-002-reference-data` | Each module (portfolio, opportunity, club deal) lists all 6 asset groups (Venture Capital was added in Nov 2026), each with its own unique asset classes, plus sectors and nature of deal. Also club deal settlement types and statuses, portfolio and opportunity statuses, organisation types and onboarding statuses, and the product hierarchy. |
| `API-003-portfolios` | In every asset group: a draft is saved in the right group and listed as DRAFT. A second deal is created, its data room opened, 2 PDFs uploaded and listed, marked submittable, and submitted (SUBMITTED, then listed with a non-draft status). Submitting before the data room is opened is refused (422). |
| `API-004-opportunities` | The same as API-003, for opportunities. |
| `API-005-club-deals` | In every asset group there are three deals. **Draft.** **Submitted without participants.** **Submitted with a participant:** the participant is added as KYB_PENDING, and launching its KYB before submitting is refused (422). After submitting, `launch-kyc` creates the Sumsub company applicant, the app links the participant to it, and the test approves it in Sumsub (GREEN). The app then shows **KYB_PROVIDER_APPROVED**. Also: a participant without a company name or registration number is refused. |
| `API-006-due-diligence` | For portfolios and opportunities in every asset group: take one of the deal user's own Published deals that can run due diligence, and start it (`DD_RUN_STARTED`). The deal then reports `DD_IN_PROGRESS` with the active run, the timeline shows DD started, and a second start is refused (409). On a draft, due diligence is blocked (`NOT_PUBLISHED`, 404). |
| `API-007-dataroom-requests` | In every asset group: the requester asks to see one of the deal user's Published club deals that it hasn't requested before (PENDING). A second request for the same deal is refused. The owner sees the request in Received and approves it, and both sides then see it APPROVED. |
| `API-008-organisation-and-listings` | Both organisations list their user as an active member. The own-deal listings work for club deals, portfolios and opportunities, as do other organisations' deals and the asset class stats. For a Published club deal: its details, its status timeline from DRAFT to PUBLISHED, and that the requester can view it but can't submit it. |

**Helpers** in `api-tests/helpers/`:
- `apiClient.js`: login and the session.
- `dataRoom.js`: opening the data room, uploading and listing documents.
- `deals.js`: create payloads from the reference data, creating drafts, submitting, and searching the user's own deals.
- `dealLifecycleTests.js`: the shared portfolio and opportunity scenarios.
- `testData.js`: the accounts and data files.

### Things to know

- **Deal names start with "API"**, e.g. "API PORTFOLIO 1794896382128872", so these deals can be told apart from the UI tests' deals. The backend stores names in capitals.
- **Each run creates deals on SIT:**
  - 10 portfolios, 10 opportunities and 15 club deals, plus a few drafts from the negative tests.
  - 5 Sumsub applicants.
  - Data room requests for up to 6 Published club deals (one per group), which can't be undone.
- **Running due diligence and data room requests uses up deals.** API-006 and API-007 need Published deals. Since Nov 2026, a deal is only Published after a business expert gives its due diligence final approval. Until then it waits in `DD_AWAITING_FINAL_APPROVAL`, so the tests can't make new Published deals themselves. If a group has none left, its test is **skipped** with the reason shown in the report. To bring it back, ask for some of the submitted deals in that group to be approved.
- **A participant reaches a different status than in the UI.** Approving through the API gives KYB_PROVIDER_APPROVED. In the UI flow, filling the widget leaves it at KYB_SUBMITTED, because Sumsub then waits for the beneficiary's own ID and selfie check.

