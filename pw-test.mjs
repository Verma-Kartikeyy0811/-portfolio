import { chromium } from 'playwright';

const base = 'http://localhost:5173/';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

const errors = [];
page.on('pageerror', (e) => errors.push('PAGE ERROR: ' + e.message));
page.on('console', (m) => m.type() === 'error' && errors.push('CONSOLE: ' + m.text()));

// desktop
await page.goto(base, { waitUntil: 'networkidle' });
await page.waitForTimeout(9500); // boot sequence (~3.5s) + settle

const checks = {
  'loading screen gone': await page.locator('text=boot sequence').count() === 0,
  'hero title': await page.locator('text=KARTIKEY VERMA').first().isVisible(),
  'subtitle': await page.locator('text=ASPIRING FULL-STACK DEVELOPER').first().isVisible(),
  'system status': await page.locator('text=IDENTITY').first().isVisible(),
};

// scroll through sections
for (const id of ['about', 'projects', 'skills', 'github', 'contact']) {
  await page.locator('#' + id).scrollIntoViewIfNeeded();
  await page.waitForTimeout(900);
  checks['section ' + id] = await page.locator('#' + id).isVisible();
}

// project filters
const before = await page.locator('#projects .holo-card').count();
await page.locator('#projects button:has-text("[javascript]")').click();
await page.waitForTimeout(1500);
const after = await page.locator('#projects .holo-card').count();
checks['filter changes cards'] = before === 5 && after === 3;
await page.locator('#projects button:has-text("[all]")').click();

// github dashboard live data
checks['github uplink shows data'] = await page.locator('text=GITHUB UPLINK').isVisible();
await page.waitForTimeout(1500);

// links
const links = await page.locator('a[href^="http"]').evaluateAll((as) => as.map((a) => a.href));
checks['external links count>5'] = links.length > 5;

// screenshot
await page.goto(base, { waitUntil: 'networkidle' });
await page.waitForTimeout(9500);
await page.screenshot({ path: 'shot-desktop-hero.png' });
await page.locator('#projects').scrollIntoViewIfNeeded();
await page.waitForTimeout(1200);
await page.screenshot({ path: 'shot-desktop-projects.png' });
await page.locator('#github').scrollIntoViewIfNeeded();
await page.waitForTimeout(2500);
await page.screenshot({ path: 'shot-desktop-github.png', fullPage: false });

// mobile
const mp = await browser.newPage({ viewport: { width: 390, height: 844 } });
mp.on('pageerror', (e) => errors.push('MOBILE PAGE ERROR: ' + e.message));
await mp.goto(base, { waitUntil: 'networkidle' });
await mp.waitForTimeout(9500);
checks['mobile hero'] = await mp.locator('text=KARTIKEY VERMA').first().isVisible();
await mp.locator('button[aria-label="Toggle menu"]').click();
await mp.waitForTimeout(500);
checks['mobile menu opens'] = await mp.locator('text=Open GitHub').isVisible();
await mp.locator('nav.md\\:hidden button:has-text("projects")').click();
await mp.waitForTimeout(600);
checks['mobile menu closes'] = await mp.locator('text=Open GitHub').count() === 0;
await mp.locator('#projects').scrollIntoViewIfNeeded();
await mp.waitForTimeout(1000);
await mp.screenshot({ path: 'shot-mobile-projects.png' });
const overflow = await mp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
checks['no horizontal overflow'] = !overflow;

console.log(JSON.stringify(checks, null, 2));
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
