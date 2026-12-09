import { expect } from '@playwright/test';

const tourHandlerPages = new WeakSet();

export class DashboardPage {
  constructor(page) {
    this.page = page;

    this.notNowBtn = page.getByRole('button', { name: 'Not now' });
    this.selfServiceOnboardingBtn = page.getByRole('button', { name: 'Self-Service Onboarding' });
    this.assistedOnboardingBtn = page.getByRole('button', { name: 'Assisted Onboarding' });
    this.dealsUnlockBanner = page.getByText("Deals unlock once you're onboarded");
    // "Search screens" at the top of the sidebar (also Ctrl+M) opens a "Jump to a screen…" box.
    this.searchScreensBtn = page.getByText('Search screens', { exact: true });
    this.searchScreensInput = page.getByPlaceholder(/Jump to a screen/);

    // The organisation name in the header opens the organisation menu: the organisations the
    // user belongs to, then Create organisation, Manage organisations and (once the
    // organisation is onboarded) Users.
    this.orgMenuBtn = page.getByRole('button', { name: /Open organisation menu/ });

    // The "Take a quick tour" prompt can pop up at any point after login, on any screen, and
    // hides the page behind it. Dismiss it whenever it blocks an action or a check (registered
    // once per page).
    if (!tourHandlerPages.has(page)) {
      tourHandlerPages.add(page);
      page
        .addLocatorHandler(page.getByRole('dialog').filter({ hasText: 'Take a quick tour' }), async dialog => {
          await dialog.getByRole('button', { name: 'Not now' }).click();
        })
        .catch(() => {});
    }
  }

  async waitForLoad(timeout = 45000) {
    await this.page.waitForURL(url => url.pathname.startsWith('/itti'), { timeout });
  }

  // Dismisses the first-login "Quick tour" prompt if it appears.
  async dismissQuickTour() {
    await this.notNowBtn.click({ timeout: 5000 }).catch(() => {});
  }

  // The screens the tests navigate to, with the URL and heading each one must show.
  static SCREENS = {
    Users: { path: '/users', heading: 'Users' },
    Organisations: { path: '/organisation', heading: 'Organisations' },
    'Manage organisations': { path: '/organisation', heading: 'Organisations' },
    'Create organisation': { path: '/organisation/create', heading: 'Add organisation' },
  };

  async expectOnScreen(name) {
    const { path, heading } = DashboardPage.SCREENS[name];
    await this.page.waitForURL(url => url.pathname === path, { timeout: 15000 });
    await expect(this.page.getByRole('heading', { name: heading, exact: true })).toBeVisible({ timeout: 15000 });
  }

  // Opens a screen through "Search screens": type the screen's name and pick the match.
  async openViaSearch(screen) {
    await this.searchScreensBtn.click();
    await expect(this.searchScreensInput).toBeVisible();
    await this.searchScreensInput.fill(screen);
    const result = this.page.getByRole('dialog').getByText(screen, { exact: true });
    await expect(result, `"${screen}" offered by Search screens`).toBeVisible({ timeout: 10000 });
    await result.click();
    await this.expectOnScreen(screen);
  }

  // Opens the organisation menu in the header and returns its item names.
  async openOrgMenu() {
    await this.orgMenuBtn.click();
    await expect(this.page.getByRole('menuitem', { name: 'Manage organisations' })).toBeVisible({ timeout: 10000 });
    return (await this.page.getByRole('menuitem').allInnerTexts()).map(t => t.trim());
  }

  // Opens a screen from the header's organisation menu: Users, Manage organisations or
  // Create organisation.
  async openViaOrgMenu(item) {
    await this.openOrgMenu();
    await this.page.getByRole('menuitem', { name: item, exact: true }).click();
    await this.expectOnScreen(item);
  }

  // Back to the dashboard home, from the sidebar.
  async goHome() {
    await this.page.getByRole('link', { name: 'Home' }).click();
    await this.waitForLoad();
  }

  // The welcome animation Itti plays straight after every sign-in (not on a page reload), about
  // 10 seconds long:
  //   1. the Itti mark (animated) and the greeting "Welcome back, <first name>" (or "Good to see
  //      you, <first name>"), revealed with a wipe animation;
  //   2. "I'm Itti, your AI assistant on Ittikar." and "Setting up <organisation> for you.";
  //   3. three steps, each ending in a chip: Organisation verified, Dashboard tailored,
  //      Suggestions ready;
  //   4. "All set. Welcome in.", after which the intro gives way to the home page, which keeps the
  //      greeting with "How can I help today?".
  // Call it right after login(). Returns { greeting, organisation, animations } for logging.
  async verifyWelcomeAnimation({ timeout = 30000 } = {}) {
    const intro = this.page.getByText(/^I.m Itti, your AI assistant on Ittikar\.$/);
    const greetingPattern = /^(Welcome back|Good to see you), \S+$/;
    // Two headings carry the greeting while the intro plays (the animated one and the home
    // page's own one behind it); the animated one is the one with a CSS animation running.
    const greetings = this.page.locator('h1').filter({ hasText: greetingPattern });
    await expect(greetings.first()).toBeVisible({ timeout });

    let animatedGreeting;
    await expect(async () => {
      const all = await greetings.evaluateAll(els =>
        els.map(el => ({ text: el.innerText.trim(), animation: getComputedStyle(el).animationName }))
      );
      animatedGreeting = all.find(g => g.animation && g.animation !== 'none');
      expect(animatedGreeting, `an animated greeting among ${JSON.stringify(all)}`).toBeTruthy();
    }).toPass({ timeout: 10000, intervals: [250, 500] });

    await expect(intro, 'Itti introduces itself').toBeVisible({ timeout });
    const settingUp = this.page.getByText(/^Setting up .+ for you\.$/);
    await expect(settingUp).toBeVisible({ timeout });
    const settingUpText = (await settingUp.innerText()).trim();
    const orgInIntro = settingUpText.replace(/^Setting up /, '').replace(/ for you\.$/, '');

    // The Itti mark next to the greeting is animated too.
    const ittiAnimations = await this.page
      .getByText('Itti', { exact: true })
      .evaluateAll(els => els.map(el => getComputedStyle(el).animationName).filter(a => a && a !== 'none'));
    expect(ittiAnimations.length, 'the Itti mark is animated').toBeGreaterThan(0);

    for (const step of ['Organisation verified', 'Dashboard tailored', 'Suggestions ready', 'All set. Welcome in.']) {
      await expect(this.page.getByText(step, { exact: true }), `welcome step "${step}"`).toBeVisible({ timeout });
    }

    // The intro card then collapses (a wrapper fades to opacity 0 and shrinks; it stays in the
    // DOM, so toBeHidden() can't be used) and the greeting stays on as the home page's heading.
    await expect
      .poll(() => intro.evaluate(el => {
        for (let e = el; e; e = e.parentElement) if (getComputedStyle(e).opacity === '0') return true;
        return false;
      }), { message: 'the welcome intro collapses once it is done', timeout })
      .toBe(true);
    await expect(greetings.first()).toBeVisible();
    await expect(this.page.getByText('How can I help today?')).toBeVisible();

    return {
      greeting: animatedGreeting.text,
      organisation: orgInIntro,
      animations: [animatedGreeting.animation, ...ittiAnimations],
    };
  }

  // The signed-in user's email, shown on the dashboard after every login.
  getUserEmailText(email) {
    return this.page.getByText(email, { exact: false }).first();
  }
}
