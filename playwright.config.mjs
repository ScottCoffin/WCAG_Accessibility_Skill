import { defineConfig } from '@playwright/test';
import path from 'node:path';
import { loadConfig } from './lib/config.mjs';

const cfg = loadConfig();
const artifactRoot = path.dirname(cfg.outputDir);

export default defineConfig({
  globalSetup: './scripts/prepare-run.mjs',
  testDir: './tests',
  timeout: 180_000,
  retries: 0,
  workers: 1, // scans share one output directory and (for Shiny) one app instance
  reporter: [['list'], ['html', { open: 'never', outputFolder: path.join(artifactRoot, 'playwright-report') }]],
  outputDir: path.join(artifactRoot, 'test-artifacts'),
  use: {
    baseURL: cfg.baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop-chromium', use: { browserName: 'chromium', viewport: { width: 1280, height: 800 } } },
    { name: 'mobile-chromium', use: { browserName: 'chromium', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: cfg.webServer
    ? {
        command: cfg.webServer.command,
        url: cfg.webServer.url ?? cfg.baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: cfg.webServer.timeoutMs ?? 120_000,
      }
    : undefined,
});
