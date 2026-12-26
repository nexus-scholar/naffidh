import type {chromium} from 'playwright-core';

export async function launchChromium(browser: typeof chromium) {
  const channel = process.env.STUDIO_BROWSER;
  if (channel) return browser.launch({channel});
  try {
    return await browser.launch({channel: 'chrome'});
  } catch (error) {
    try { return await browser.launch(); }
    catch { throw error; }
  }
}
