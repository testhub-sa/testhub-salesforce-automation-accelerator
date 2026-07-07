import { defineConfig, devices } from '@playwright/test';
import { OrtoniReportConfig } from 'ortoni-report';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { resolveEnvironment } from './src/config/environment.loader';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function buildTimestamp(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${now.getFullYear()}` +
    `${pad(now.getMonth() + 1)}` +
    `${pad(now.getDate())}` +
    `-${pad(now.getHours())}` +
    `${pad(now.getMinutes())}` +
    `${pad(now.getSeconds())}`
  );
}

function loadEnv(env: string): void {
  const envFilePath = path.resolve(process.cwd(), `.env.${env}`);
  if (!fs.existsSync(envFilePath)) {
    throw new Error(
      `Env file ".env.${env}" not found at ${envFilePath}.\n` +
      `Run: copy .env.example .env.${env}  then fill in the values.`
    );
  }
  const content = fs.readFileSync(envFilePath, 'utf-8');
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) continue;
    const key   = trimmed.slice(0, eqIndex).trim();
    const value = trimmed.slice(eqIndex + 1).trim();
    if (key && process.env[key] === undefined) process.env[key] = value;
  }
}

// ─── Module discovery ─────────────────────────────────────────────────────────
//
// Suite/module names come from the tests/ folder structure — never assume a
// fixed module list. A module only needs registering below when it requires
// a fresh Salesforce UI login before every test (via sfFixtures' auto-login);
// every other module discovered under tests/ is picked up automatically and
// runs as a plain cross-browser suite with no login.

const TESTS_ROOT = path.resolve(process.cwd(), 'tests');

/** module folder name → Playwright project name (kept stable for existing --project usage) */
const AUTH_REQUIRED_MODULES: Record<string, string> = {
  salesforce: 'sf-chromium',
};

function discoverModules(): string[] {
  if (!fs.existsSync(TESTS_ROOT)) return [];
  return fs
    .readdirSync(TESTS_ROOT, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name);
}

const discoveredModules = discoverModules();
const authModules = discoveredModules.filter(m => m in AUTH_REQUIRED_MODULES);
const nonAuthTestIgnore = authModules.map(m => `**/${m}/**`);

const authModuleProjects = authModules.map(module => ({
  name: AUTH_REQUIRED_MODULES[module] ?? `${module}-chromium`,
  testDir: `./tests/${module}`,
  use: { ...devices['Desktop Chrome'] },
}));

// ─── Environment + reporting ──────────────────────────────────────────────────

const env = resolveEnvironment();
loadEnv(env);
const timestamp = buildTimestamp();

const ortoniConfig: OrtoniReportConfig = {
  open:        process.env['CI'] ? 'never' : 'on-failure',
  folderPath:  `ortoni-report-${env}-${timestamp}`,
  filename:    'index.html',
  title:       `UI Automation Report — ${env.toUpperCase()}`,
  projectName: 'UI Automation Framework',
  testType:    'Functional',
  authorName:  os.userInfo().username,
  base64Image: false,
  stdIO:       false,
  saveHistory: true,
  meta: {
    Environment:    env.toUpperCase(),
    Timestamp:      timestamp,
    Platform:       os.type(),
    'Node Version': process.version,
  },
};

// ─── Playwright config ────────────────────────────────────────────────────────

export default defineConfig({
  testDir:      './tests',
  fullyParallel: true,
  forbidOnly:   !!process.env['CI'],
  retries:      process.env['CI'] ? 2 : 0,
  workers:      process.env['CI'] ? 1 : undefined,
  timeout:      60_000,

  reporter: [
    ['list'],
    ['html',          { open: 'never' }],
    ['ortoni-report', ortoniConfig],
  ],

  use: {
    baseURL:           process.env['BASE_URL'] ?? '',
    navigationTimeout: 60_000,
    actionTimeout:     30_000,
    trace:             'on-first-retry',
    screenshot:        'only-on-failure',
    video:             'retain-on-failure',
  },

  projects: [
    // ── Non-auth modules (discovered automatically, no login required) ───────
    {
      name:       'chromium',
      testIgnore: nonAuthTestIgnore,
      use:        { ...devices['Desktop Chrome'] },
    },
    {
      name:       'firefox',
      testIgnore: nonAuthTestIgnore,
      use:        { ...devices['Desktop Firefox'] },
    },
    {
      name:       'webkit',
      testIgnore: nonAuthTestIgnore,
      use:        { ...devices['Desktop Safari'] },
    },

    // ── Auth-required modules (login handled per-test via sfFixtures) ────────
    ...authModuleProjects,
  ],
});
