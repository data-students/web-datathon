import { chromium } from 'playwright';
import { execSync } from 'node:child_process';

const out = process.argv[2];
const mailbox = process.argv[3];
const lastMailScript = process.argv[4];
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setViewportSize({ width: 1400, height: 1100 });

await page.goto('http://127.0.0.1:5195/admin-login', { waitUntil: 'load' });
await page.fill('input[type="email"]', 'staff@datathon.test');
await page.click('button[type="submit"]');
await page.waitForTimeout(1500);

const code = execSync(`python3 ${lastMailScript} ${mailbox}`).toString().trim();
console.log('code:', code);
await page.fill('input[type="text"], input[inputmode="numeric"], input[name="code"]', code);
await page.click('button[type="submit"]');
await page.waitForURL('**/admin/**', { timeout: 20000 });

await page.goto('http://127.0.0.1:5195/admin/people?tab=teams', { waitUntil: 'load' });
await page.waitForSelector('text=Signed up to present', { timeout: 20000 });
await page.waitForTimeout(1000);
await page.screenshot({ path: out, fullPage: true });
console.log('saved', out);
await browser.close();
