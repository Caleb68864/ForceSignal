// Which Chromium the browser checks launch. Playwright is pinned to one browser build, and a machine
// that last ran `playwright install` under another Playwright version has a different build, so every
// test failed at launch with "Executable doesn't exist". CI installs the pinned build and is unaffected.
//
// Order: CHROMIUM_PATH if set; the pinned build if installed; else the newest Chromium already in the
// Playwright cache (with a warning); else undefined, and Playwright reports its usual install hint.
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

export function chromiumPath(): string | undefined {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH;
  const cache = process.env.PLAYWRIGHT_BROWSERS_PATH || join(homedir(), '.cache', 'ms-playwright');
  // Headless runs launch the headless shell build, which is a separate download from full Chromium.
  const pinned = chromium.executablePath();
  const revision = /chromium-(\d+)/.exec(pinned)?.[1];
  if (existsSync(pinned) && revision && existsSync(join(cache, `chromium_headless_shell-${revision}`))) return undefined;
  if (!existsSync(cache)) return undefined;
  const builds = readdirSync(cache)
    .filter((name) => /^chromium-\d+$/.test(name))
    .sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]));
  for (const build of builds) {
    for (const folder of ['chrome-linux64', 'chrome-linux']) {
      const candidate = join(cache, build, folder, 'chrome');
      if (existsSync(candidate)) {
        console.warn(`Playwright's pinned Chromium is not installed; using ${candidate}. Run \`npx playwright install chromium\` to fix this.`);
        return candidate;
      }
    }
  }
  return undefined;
}
