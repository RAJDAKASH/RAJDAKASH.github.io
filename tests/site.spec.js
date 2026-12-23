import { test, expect } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';
import { lowContrast } from './contrast.js';

const themes = ['light', 'dark'];
const hoursAgo = (n) => new Date(Date.now() - n * 3600 * 1000).toISOString();

// The page reads CI states from status.json. Tests hand it their own copy, so they never need the network.
async function open(page, { repos = {}, motion = 'reduce', path = '/' } = {}) {
  await page.route('**/status.json', (route) => route.fulfill({ json: { checked: hoursAgo(0), repos } }));
  await page.emulateMedia({ reducedMotion: motion });
  await page.goto(path);
}

const intIn = (text) => Number(text.replace(/[^\d]/g, ''));

test.describe('quality', () => {
  for (const theme of themes) {
    test(`no accessibility problems in the ${theme} theme`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
      await open(page);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
    });

    test(`every text is easy to read in the ${theme} theme`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
      await open(page);
      await expect(page.locator('h1')).toBeVisible();
      expect(await lowContrast(page)).toEqual([]);
    });
  }

  test('the page never scrolls sideways', async ({ page }) => {
    await open(page);
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(extra).toBeLessThanOrEqual(0);
  });

  test('loads with no errors and no failed requests', async ({ page }) => {
    const problems = [];
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
    page.on('response', (response) => response.status() >= 400 && problems.push(`${response.status()} ${response.url()}`));
    await open(page, { motion: 'no-preference' });
    await page.evaluate(() => document.fonts.ready);
    expect(problems).toEqual([]);
  });

  test('is fully readable with JavaScript turned off', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.locator('h1')).toBeVisible();
    for (const hidden of await page.locator('[data-r]').all()) await expect(hidden).toHaveCSS('opacity', '1');
    await expect(page.getByRole('button', { name: 'Plant a bug' })).toBeHidden();
    await expect(page.locator('.suite')).toHaveCount(5);
    await context.close();
  });
});

test.describe('links', () => {
  test('every link inside the page points at a section that exists', async ({ page }) => {
    await open(page);
    const targets = await page.locator('a[href^="#"]').evaluateAll((links) => links.map((a) => a.getAttribute('href')));
    expect(targets.length).toBeGreaterThan(3);
    for (const target of targets) await expect(page.locator(target), target).toHaveCount(1);
  });

  test('every outside link is secure and says where it goes', async ({ page }) => {
    await open(page);
    const links = await page.locator('a[href^="http"]').evaluateAll((all) => all.map((a) => ({ href: a.href, name: a.textContent.trim() })));
    expect(links.length).toBeGreaterThan(10);
    for (const link of links) {
      expect(link.href, link.name).toMatch(/^https:\/\//);
      expect(link.name, link.href).not.toBe('');
    }
  });

  test('every project card links to its own repository', async ({ page }) => {
    await open(page);
    for (const card of await page.locator('.card').all()) {
      const repo = await card.locator('[data-ci]').getAttribute('data-ci');
      await expect(card.locator('h3 a')).toHaveAttribute('href', new RegExp(`/${repo}$`));
    }
  });

  test('every picture loads, and the portrait is named', async ({ page }) => {
    await open(page);
    const pictures = page.locator('img');
    expect(await pictures.count()).toBeGreaterThan(0);
    for (const picture of await pictures.all()) {
      await picture.scrollIntoViewIfNeeded();
      await expect.poll(() => picture.evaluate((img) => img.complete && img.naturalWidth > 0), { message: await picture.getAttribute('src') }).toBe(true);
    }
    await expect(page.locator('.hero').getByRole('img', { name: 'Akash Raj' })).toBeVisible();
  });

  test('an unknown address shows the 404 page with a way home', async ({ page }) => {
    const response = await page.goto('/no-such-page');
    expect(response.status()).toBe(404);
    await expect(page.getByRole('heading', { name: 'This page does not exist.' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Back to the home page' })).toHaveAttribute('href', '/');
  });

  test('the files that other sites ask for are there', async ({ request }) => {
    for (const file of ['/preview.png', '/akash.jpg', '/favicon.svg', '/robots.txt', '/sitemap.xml', '/fonts/geist.woff2']) {
      expect((await request.get(file)).status(), file).toBe(200);
    }
  });
});

test.describe('theme', () => {
  test('the theme button switches the theme and the choice survives a reload', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await open(page);
    const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const light = await background();

    await page.getByRole('button', { name: 'Switch to dark theme' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    expect(await background()).not.toBe(light);

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.getByRole('button', { name: 'Switch to light theme' }).click();
    expect(await background()).toBe(light);
  });
});

test.describe('proof panel', () => {
  test('planting a bug turns one suite red, and fixing it turns it green again', async ({ page }) => {
    await open(page);
    const suites = page.locator('.suite');
    const total = await suites.count();
    const state = page.locator('#c-state');
    const button = page.locator('#c-btn');
    const broken = new Set();

    for (let round = 0; round < total; round++) {
      await button.click();
      await expect(state).toHaveText('1 red');
      await expect(page.locator('.suite.is-fail')).toHaveCount(1);
      broken.add(await page.locator('.suite.is-fail .nm').textContent());
      await expect(page.locator('#c-detail')).toContainText('The tests said');
      await expect(button).toHaveText('Fix it');

      await button.click();
      await expect(state).toHaveText(`${total} of ${total} green`);
      await expect(page.locator('.suite.is-fail')).toHaveCount(0);
    }
    expect(broken.size, 'each round breaks a different suite').toBe(total);
  });

  test('on first load it plants one bug and fixes it by itself', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'the animation is the same on every screen size');
    await open(page, { motion: 'no-preference' });
    await expect(page.locator('.suite.is-fail')).toHaveCount(1, { timeout: 8000 });
    await expect(page.locator('#c-state')).toHaveText('1 red');
    await expect(page.locator('.suite.is-fail')).toHaveCount(0, { timeout: 9000 });
    await expect(page.locator('#c-state')).toHaveText('5 of 5 green');
  });
});

test.describe('facts', () => {
  test('the headline numbers match what the page lists', async ({ page }) => {
    await open(page);
    const stat = async (label) => intIn(await page.locator('.stat', { hasText: label }).locator('[data-count]').getAttribute('data-count'));

    const counts = await page.locator('.suite .ct').allTextContents();
    expect(await stat('automated checks'), 'checks').toBe(counts.reduce((sum, text) => sum + intIn(text), 0));

    expect(await stat('public frameworks'), 'frameworks').toBe(await page.locator('.card').count());

    const planted = await page.locator('.card[data-planted]').evaluateAll((cards) => cards.reduce((sum, c) => sum + Number(c.dataset.planted), 0));
    expect(await stat('bugs planted'), 'planted bugs').toBe(planted);
    expect(await page.locator('.faults li').count(), 'faults listed for the agent kit').toBe(
      Number(await page.locator('.card.flag').getAttribute('data-planted')),
    );
  });

  test('each project shows the state of its latest CI run', async ({ page }) => {
    await open(page, {
      repos: {
        'cart-api-tests': { state: 'success', at: hoursAgo(3) },
        'data-query-tests': { state: 'failure', at: hoursAgo(50) },
      },
    });
    await expect(page.locator('[data-ci="cart-api-tests"]')).toHaveText('Passing · 3 hours ago');
    await expect(page.locator('[data-ci="data-query-tests"]')).toHaveText('Last run failed · 2 days ago');
    await expect(page.locator('[data-ci="TheEastMart"]'), 'no data means no claim').toHaveText('CI on every push');
  });
});
