# TestHub UI Automation Framework

Playwright + TypeScript framework for testing Salesforce (Lightning Experience).
Tests are **data-driven** (Excel / YAML / JSON), **persona-driven** (multiple
users/roles per test), and **tag-driven** (Robot-Framework-style include/exclude).

---

## Table of Contents

1. [Overview](#1-overview)
2. [Setup](#2-setup)
3. [Environment Configuration](#3-environment-configuration)
4. [Project Structure](#4-project-structure)
5. [File-by-File Reference](#5-file-by-file-reference)
6. [How Test Data Flows](#6-how-test-data-flows)
7. [Running Tests](#7-running-tests)
8. [Existing Example Specs](#8-existing-example-specs)
9. [Automating a New Salesforce Page or Flow](#9-automating-a-new-salesforce-page-or-flow)
10. [Common Issues](#10-common-issues)
11. [CI (GitHub Actions)](#11-ci-github-actions)

---

## 1. Overview

- **Stack**: Playwright + TypeScript. Non-Salesforce suites run cross-browser
  (Chromium/Firefox/WebKit); Salesforce suites run Chromium only.
- **Pattern**: Page Object Model — each Salesforce page/screen is one file that
  owns both its locators (an exported `const`) and its interaction methods (a
  class extending `BasePage` or `RecordPage`).
- **Test data**: no test data lives inside `.spec.ts` files. Data comes from
  YAML, Excel, or JSON, keyed by the **exact Playwright test title**
  (`testInfo.title`) — this is the single convention every loader follows.
- **Persona-driven**: the same flow can run once per role (admin, manager,
  standard, readonly, ...). A role list can be hardcoded per test (see
  `login.spec.ts`) or read from a comma-separated field in the data itself
  (see `login.excel.spec.ts` / `login.yaml.spec.ts`).
- **Tag-driven**: tests are tagged via Playwright's native `{ tag: [...] }`
  option using constants from `src/tags/tags.ts`. `scripts/run-tags.js` adds a
  Robot-style `--include`/`--exclude` comma-list on top of Playwright's raw
  `--grep`/`--grep-invert`.
- **Multi-environment**: `dev`, `qa`, `uat`, `preprod`, selected via the `ENV`
  environment variable. Each has its own `.env.<env>` file and its own blocks
  inside the env-aware YAML files.
- **Reporting**: Playwright HTML report + [Ortoni report](https://github.com/ortoniKC/ortoni-report)
  (richer UI, history, screenshots) + Winston logs under `logs/`.
- **Auth**: Salesforce tests either log in explicitly via `LoginPage` (the
  login suites) or automatically via `sfFixtures`'s `_autoLogin` fixture (every
  other Salesforce suite). There is no saved/shared session — every test logs
  in fresh, so tests stay isolated and safe to run in parallel.
- **Module discovery**: suite/module names come from the `tests/` folder
  structure, not a hardcoded list. `playwright.config.ts` scans `tests/` at
  startup; only folders that need Salesforce auto-login (currently
  `salesforce`) need registering in `AUTH_REQUIRED_MODULES` — any other folder
  you add under `tests/` (e.g. `tests/data/`) is picked up automatically as a
  plain, non-auth, cross-browser suite.

---

## 2. Setup

### Prerequisites
- Node.js 18+
- Access to a Salesforce org (dev / qa / uat / preprod) and a test user login for each environment you'll use

### Steps

```bash
git clone <repo-url>
cd TestHub-UI-Automation-Framework

npm run setup
# = npm install && npx playwright install
```

Then create your local env file(s) — see [Section 3](#3-environment-configuration).

```bash
# Windows (PowerShell)
Copy-Item .env.example .env.dev

# macOS/Linux
cp .env.example .env.dev
```

Verify the setup by running the login smoke test with the browser visible:

```bash
npm run test:dev:headed -- --grep "TC_SF_Login_001"
```

### All npm scripts

| Script | What it does |
|---|---|
| `npm run setup` | First-time machine setup: installs dependencies + Playwright browsers |
| `npm run test:dev` / `test:qa` / `test:uat` / `test:preprod` | Runs the full suite against that environment |
| `npm run test:dev:headed` / `:qa:headed` / `:uat:headed` / `:preprod:headed` | Same, with the browser window visible |
| `npm run test:tags` | Robot-style tag filtering — see [Section 7](#7-running-tests) |
| `npm run report` | Opens the last Playwright HTML report |
| `npm run report:ortoni:dev` / `:qa` / `:uat` / `:preprod` | Opens the most recent Ortoni report for that environment |
| `npm run check:secrets` | Runs `scripts/check-secrets.js` (secret-leak guard) |

Any script accepts extra Playwright CLI flags after `--`:

```bash
npm run test:dev -- --grep "TC_SF_Login_001"      # run one test by name
npm run test:dev -- --project=sf-chromium         # run one project only
npm run test:dev -- --debug                       # step through with the Playwright inspector
npx playwright test --ui                          # interactive UI mode
```

---

## 3. Environment Configuration

One `.env.<env>` file per environment (`dev`, `qa`, `uat`, `preprod`), gitignored,
never committed. `playwright.config.ts` loads the file matching `ENV` at
startup and fails fast with a clear error if it's missing.

```ini
# .env.dev  (same structure for .env.qa / .env.uat / .env.preprod)

# ── Salesforce org ────────────────────────────────────────────────────────────
BASE_URL=https://yourorg.my.salesforce.com

# Only needed for sandbox orgs — defaults to https://login.salesforce.com
SF_LOGIN_URL=https://test.salesforce.com

# ── Persona credentials ───────────────────────────────────────────────────────
# Referenced from src/testdata/yaml/credentials.yaml as ${ADMIN_USERNAME}, etc.
ADMIN_USERNAME=
ADMIN_PASSWORD=
STANDARD_USERNAME=
STANDARD_PASSWORD=
MANAGER_USERNAME=
MANAGER_PASSWORD=
READONLY_USERNAME=
READONLY_PASSWORD=
```

Credentials are **never** written directly into YAML. `credentials.yaml` holds
`"${VAR_NAME}"` placeholders; `YamlReader` resolves each one against
`process.env` at load time and throws a clear error if the variable isn't set.
The `invalid` role is the one deliberate exception — it's a fake, non-functional
login used for negative testing, so it's safe to store as a literal.

In CI, `.env.<env>` is generated on the fly from GitHub Environment Secrets
(see [Section 11](#11-ci-github-actions)) — nothing secret is ever checked in.

---

## 4. Project Structure

```
TestHub-UI-Automation-Framework/
├── .github/workflows/
│   └── playwright.yml                  # CI pipeline (GitHub Actions)
├── scripts/
│   ├── run-tags.js                     # Robot-style --include/--exclude tag runner
│   └── check-secrets.js                # Guards against committing secrets
├── src/
│   ├── components/salesforce/          # Reusable Lightning Web Component wrappers
│   │   ├── LightningRecordForm.ts
│   │   ├── LightningCombobox.ts
│   │   ├── LightningLookup.ts
│   │   ├── LightningDataTable.ts
│   │   └── LightningToast.ts
│   ├── config/
│   │   ├── environment.interface.ts    # Environment union type + EnvironmentConfig
│   │   └── environment.loader.ts       # resolveEnvironment() — validates ENV
│   ├── fixtures/
│   │   └── sfFixtures.ts               # Extended `test`: auto-login + page-object fixtures
│   ├── helpers/
│   │   └── ComparisonHelper.ts         # Field-by-field soft-assertion comparator
│   ├── interfaces/                     # TypeScript contracts for every layer below
│   │   ├── IBasePage.ts
│   │   ├── IComparisonHelper.ts
│   │   ├── IDataLoader.ts
│   │   ├── ILogger.ts
│   │   ├── IRetryHandler.ts
│   │   ├── IYamlReader.ts
│   │   ├── salesforce.types.ts
│   │   └── yaml.types.ts
│   ├── pages/
│   │   ├── BasePage.ts                 # Shared Playwright actions/assertions
│   │   └── salesforce/
│   │       ├── LoginPage.ts
│   │       ├── HomePage.ts
│   │       ├── RecordPage.ts
│   │       └── AccountPage.ts
│   ├── tags/
│   │   └── tags.ts                     # Central tag vocabulary + Tags.persona(role)
│   ├── testdata/
│   │   ├── excel/sf-contacts.xlsx
│   │   ├── json/sf-contacts.json
│   │   ├── loaders/
│   │   │   ├── ExcelReader.ts
│   │   │   ├── JsonReader.ts
│   │   │   └── YamlReader.ts
│   │   └── yaml/
│   │       ├── credentials.yaml
│   │       ├── users.yaml
│   │       ├── sf-accounts.yaml
│   │       └── environments.yaml
│   └── utils/
│       ├── Logger.ts                   # Winston logger factory
│       └── RetryHandler.ts             # Opt-in retry-with-backoff
├── tests/
│   ├── data/
│   │   └── loaders.spec.ts             # Non-auth smoke test for Excel/JSON loaders
│   └── salesforce/
│       ├── login.spec.ts               # Persona array hardcoded in the spec (YAML data)
│       ├── login.yaml.spec.ts          # Persona list read from one YAML "role" field
│       ├── login.excel.spec.ts         # Persona list read from one Excel "Role" column
│       └── account.spec.ts             # Account UI-vs-expected-data validation
├── .env.example                        # Template — copy to .env.<env>
├── .env.dev / .env.qa / .env.uat / .env.preprod   # Gitignored, per-environment secrets
├── playwright.config.ts                # Env loading, module discovery, projects, reporters
├── tsconfig.json
└── package.json
```

**Note on locators**: there is no shared `locators/` folder. Each page object
file exports its own `const XPageLocators = { ... }` right above the class
that uses it — locators and the behavior that drives them live together.

---

## 5. File-by-File Reference

### 5.1 `src/pages/BasePage.ts` — the shared interaction layer

Every page object extends `BasePage`, so page objects only describe *what* to
do, not *how* to wait/retry/log it.

| Category | Methods |
|---|---|
| Interactions | `click`, `fill`, `type` (keystroke-by-keystroke), `selectDropdown` (native `<select>`), `hover`, `pressKey`, `scrollIntoViewIfNeeded` |
| Waits | `waitForVisible`, `waitForHidden`, `waitForSpinnerHidden` (Lightning spinner) |
| Reads | `getText`, `isVisible` (non-throwing), `isEnabled` (non-throwing) |
| Assertions | `verifyText`, `verifyVisible`, `verifyHidden`, `verifyEnabled`, `verifyDisabled`, `verifyChecked`, `verifyCount`, `verifyAttribute`, `verifyURL` |
| Utilities | `captureScreenshot` (saves to `screenshots/` **and** attaches to the running test's report), `uploadFile` |
| Retry | `withRetry(action, description?, options?)` — explicit opt-in only |

**Retry policy**: `click`/`fill`/`type`/`selectDropdown` rely solely on
Playwright's own actionability retrying within the call's `timeout`. They do
**not** wrap themselves in an extra retry loop. Use `withRetry(...)` explicitly
only for multi-step sequences that must repeat as a whole (e.g. a lookup
search that occasionally needs re-typing).

Every logging call is tagged with the page's context (e.g.
`[SF:LoginPage] click → #Login`) via `Logger.ts` (5.6).

### 5.2 Salesforce page objects (`src/pages/salesforce/`)

| File | Owns locators for | Key methods |
|---|---|---|
| `LoginPage.ts` | `login.salesforce.com` form | `navigate`, `login` (composite), `verifyLoginSuccess`, `verifyErrorMessage`, `verifyLoggedInUser` |
| `HomePage.ts` | Lightning home shell, global nav, App Launcher | `goto`, `openAppLauncher`, `navigateToApp`, `navigateToObject`, `navigateToRecord`, `clickNavItem`, `verifyLoggedInAs` |
| `RecordPage.ts` | Generic Lightning record detail page | `waitForLoad`, `getFieldValue(s)`, `getAllFieldValues`, `clickEdit`, `clickSave`, `clickCancel`, `setFieldValue`, `clickRelatedTab`, `verifySaveToast` |
| `AccountPage.ts` | *(none — reuses `RecordPage`'s generic field reader)* | `navigateById`, `getName`/`getPhone`/`getWebsite`/`getIndustry`/`getType`/`getBillingAddress`, `getAccountSnapshot` |

`AccountPage extends RecordPage` and never hardcodes Account-specific CSS — it
reads fields dynamically by Salesforce API name (`Name`, `Phone`,
`BillingCity`, ...) through `RecordPage`'s generic `LightningRecordForm`
component. **This is the template for any new object page** — see
[Section 9](#9-automating-a-new-salesforce-page-or-flow).

Composite, business-meaningful actions (`LoginPage.login`,
`HomePage.navigateToApp/Object/Record`, `RecordPage.clickSave`,
`RecordPage.getFieldValues/getAllFieldValues`, `AccountPage.getAccountSnapshot`)
are wrapped in `test.step()`, so the HTML/Ortoni report and trace viewer show a
readable step timeline instead of flat log lines.

### 5.3 Lightning components (`src/components/salesforce/`)

Reusable wrappers around Lightning Web Components that appear across many
pages. Page objects compose these instead of re-implementing the same
interaction logic per page.

| Component | Wraps | Key methods |
|---|---|---|
| `LightningRecordForm` | `lightning-output-field` / `lightning-input-field` | `getFieldValue(apiName)`, `getFieldValues(apiNames[])`, `getAllFieldValues()`, `getDetailViewValue(label)` (classic non-LWC pages) |
| `LightningCombobox` | `lightning-combobox` (custom dropdown, not native `<select>`) | `select(optionLabel, exact?)`, `getValue()`, `getOptions()` |
| `LightningLookup` | `lightning-lookup` (relationship fields) | `search(searchTerm, optionText?)`, `clear()`, `getValue()` |
| `LightningDataTable` | `lightning-datatable` | `getRowCount()`, `getCellValue(row, column)`, `getColumnHeaders()`, `getRowData(row)`, `getAllRows()` (handles virtualized scrolling), `findRow(column, value)` |
| `LightningToast` | `.slds-notify--toast` (Save/Delete banner) | `getMessage()`, `getVariant()` (success/error/warning/info), `verifySuccess(text?)`, `verifyError(text?)`, `dismiss()`, `waitForDismissed()` |

### 5.4 `src/fixtures/sfFixtures.ts` — Playwright fixtures

Extends `@playwright/test`'s `test` with an auto-login fixture plus
ready-to-use page objects and a comparator. Import `test`/`expect` from here
instead of `@playwright/test` in any Salesforce test that needs auto-login:

```typescript
import { test, expect } from '../../src/fixtures/sfFixtures';
test('my test', async ({ accountPage, comparator }) => { ... });
```

| Fixture | What you get |
|---|---|
| `sfPersona` | Role to log in as (from `credentials.yaml`) — defaults to `'admin'`. Override with `test.use({ sfPersona: 'manager' })`. |
| `_autoLogin` | **Auto-runs for every test** (`auto: true`). Logs in fresh via the UI using `sfPersona`'s credentials before the test body runs. No saved session/`storageState`. |
| `loginPage` | `LoginPage` instance |
| `homePage` | `HomePage`, already navigated to SF home |
| `recordPage` | `RecordPage` instance |
| `accountPage` | `AccountPage` instance |
| `comparator` | fresh `ComparisonHelper` instance |

The three `login.*.spec.ts` suites deliberately import `test` from plain
`@playwright/test`, **not** `sfFixtures` — they're testing the login flow
itself, so they can't depend on a fixture that auto-logs-in before the test
starts.

### 5.5 `src/helpers/ComparisonHelper.ts`

The comparator behind every UI-vs-expected-data test. Each `.compare*()` call
records the result **and** raises a Playwright *soft* assertion
(`expect.soft`), so a test keeps checking every field even after one fails —
you get a complete mismatch report instead of stopping at the first
difference.

| Method | Use when |
|---|---|
| `.compare(field, uiVal, expectedVal, note?)` | Exact string match |
| `.compareIgnoreCase(field, uiVal, expectedVal, note?)` | Case-insensitive match |
| `.compareNumber(field, uiVal, expectedVal, note?)` | Numeric comparison (strips currency/formatting characters) |
| `.compareDate(field, uiVal, expectedVal, note?)` | Date match (normalizes both sides to `YYYY-MM-DD`) |
| `.logSummary()` | Logs a pass/fail table for the whole comparison chain — call this last |
| `.getResults()` / `.getSummary()` | Programmatic access to the recorded comparisons |

All four `compare*` methods return `this`, so calls chain fluently.

### 5.6 Utilities (`src/utils/`)

| File | Purpose |
|---|---|
| `Logger.ts` | Winston-based logger. `createLogger(context)` returns an `ILogger` tagged with that context (e.g. `SF:LoginPage`) — every message is prefixed `[context] message`. Writes to the console, `logs/combined.log` (all levels), and `logs/error.log` (errors only). |
| `RetryHandler.ts` | `execute(action, description?, {retries, delayMs})` — retries an async action with linear backoff. Only invoked when a page object explicitly calls `BasePage.withRetry(...)` (see 5.1). |

### 5.7 Test-data loaders (`src/testdata/loaders/`)

Three loaders, one per data format, all keyed by the same "lookup key =
test title" convention:

| File | Format | Sync/Async | Key methods |
|---|---|---|---|
| `YamlReader.ts` | YAML (`js-yaml`) | Sync (`load`/`get`), plus resolves `${VAR}` placeholders against `process.env` | `load<T>(filePath)`, `get<T>(key, filePath)`, `getUser(testCaseName, env?)`, `getCredentialByRole(role, env?)`, `getEnvironment(envName)`, `clearCache()` |
| `ExcelReader.ts` | Excel (`exceljs`) | Async — reads the **first worksheet**, row 1 = headers | `load<T>(filePath)`, `get<T>(key, filePath, keyColumn = 'key')`, `clearCache()` |
| `JsonReader.ts` | JSON | Async (`fs/promises`) | `load<T>(filePath)`, `get<T>(key, filePath)`, `clearCache()` |

Each exports both the class (for custom instances, e.g. with an injected
logger) and a ready-to-use singleton: `yamlReader`, `excelReader`, `jsonReader`.
`ExcelReader`/`JsonReader` implement the shared async `IDataLoader` interface;
`YamlReader` predates that contract and stays synchronous by design (see
`IDataLoader.ts`'s doc comment) — it is **not** required to conform.

All three cache a file's parsed contents by absolute path after first read, so
repeated lookups across tests in the same run don't re-parse the file.

### 5.8 Test data (`src/testdata/`)

| File | Keyed by | Used for |
|---|---|---|
| `yaml/credentials.yaml` | Role (`Admin`, `Educator`, `manager`, `readonly`, `invalid`) → environment | Login credentials shared across every test that needs that role. Values are `${ENV_VAR}` placeholders — never real secrets. |
| `yaml/users.yaml` | Exact test title → flat or environment-keyed | Expected user profile data (name, email, role, ...) to assert against after login |
| `yaml/sf-accounts.yaml` | Exact test title | Account record Id + expected field values to check the UI against |
| `yaml/environments.yaml` | Environment name | Non-secret config: timeouts, feature flags. `baseUrl`/`apiUrl` still come from `.env.*`, not this file |
| `excel/sf-contacts.xlsx` | `key` column (sheet `Contacts`) | Example rows for the Excel-loader smoke test and the Excel-driven login example |
| `json/sf-contacts.json` | Top-level object key | Example record for the JSON-loader smoke test |

A YAML entry can be **flat** (same data for every environment, e.g.
`TC_Login_001` in `users.yaml`) or **environment-keyed** (separate `dev`/`qa`/
`uat`/`preprod` sub-blocks, e.g. the `TC_SF_Login_00X` entries) — `YamlReader`
auto-detects which shape it's looking at and resolves the right one for the
active `ENV`.

### 5.9 `src/tags/tags.ts` — tag vocabulary

Central constants for Playwright's native `{ tag: [...] }` test/describe
option, so `scripts/run-tags.js` and hand-written tags never drift apart:

```typescript
Tags.SMOKE, Tags.REGRESSION, Tags.LOGIN, Tags.ACCOUNT, Tags.DATA, Tags.FLAKY
Tags.persona('manager')   // → '@persona-manager'
```

### 5.10 `src/interfaces/` — contracts

| File | Defines |
|---|---|
| `IBasePage.ts` | The full method contract every page object implements (implemented by `BasePage`) |
| `IComparisonHelper.ts` | `FieldComparison` shape + the comparator contract (implemented by `ComparisonHelper`) |
| `IDataLoader.ts` | Shared async contract for Excel/JSON loaders (`load`/`get`/`clearCache`) |
| `ILogger.ts` | `info`/`warn`/`error`/`debug` contract (implemented by `Logger.ts`) |
| `IRetryHandler.ts` | `execute(action, description?, options?)` contract (implemented by `RetryHandler`) |
| `IYamlReader.ts` | `YamlReader`'s own (synchronous) contract |
| `salesforce.types.ts` | Domain types for SF records: `SfRecord`, `SfAccount`, `SfContact`, `SfOpportunity`, `SfLead`, and `UiFieldMap` (a UI field snapshot) |
| `yaml.types.ts` | `User`, `UserRole`, `RoleCredential`, YAML document shapes (`UsersYaml`, `RoleCredentialsYaml`, `EnvironmentsYaml`), and runtime type-guards (`assertUser`, `assertRoleCredential`, `assertEnvironmentYamlEntry`) |

### 5.11 `src/config/`

| File | Purpose |
|---|---|
| `environment.interface.ts` | `Environment` union type (`'dev' \| 'qa' \| 'uat' \| 'preprod'`) + `EnvironmentConfig` |
| `environment.loader.ts` | `resolveEnvironment()` — reads `process.env['ENV']` (default `'dev'`), validates it against the supported list, throws a clear error otherwise |

### 5.12 `scripts/`

| File | Purpose |
|---|---|
| `run-tags.js` | Translates Robot-style `--include a,b --exclude c` into Playwright's `--grep`/`--grep-invert` regex, sets `ENV`, then spawns `playwright test`. Anything after a literal `--` is forwarded as-is. |
| `check-secrets.js` | Secret-leak guard invoked via `npm run check:secrets` |

### 5.13 `playwright.config.ts`

- Resolves `ENV` and loads the matching `.env.<env>` file before anything else runs (fails fast if the file is missing).
- **Module discovery**: scans `tests/` for folders; any folder listed in `AUTH_REQUIRED_MODULES` (currently just `salesforce → sf-chromium`) gets its own Chromium-only project. Every other folder is excluded from that project and instead runs under the generic `chromium`/`firefox`/`webkit` projects with no login.
- Configures the Playwright HTML reporter + Ortoni report (per-environment, timestamped output folder) + the `list` reporter.
- Global settings: 60s test timeout, trace on first retry, screenshot on failure, video retained on failure, 2 retries + 1 worker in CI.

---

## 6. How Test Data Flows

Every data-driven test follows the same shape, regardless of source format:

```
test title (testInfo.title)
        │
        ▼
 <loader>.get(testInfo.title, filePath)     ← yamlReader / excelReader / jsonReader
        │
        ▼
 row / entry matching that exact string
        │
        ▼
 test body uses the fields (credentials lookup, expected values, IDs, ...)
```

**The test title is the database key.** Whatever string you pass to `test(...)`
must match, character-for-character (spacing, punctuation, capitalization),
the key in the YAML file / the `key` column in Excel / the top-level key in
JSON. This is why `testInfo.title` — not a hand-typed string — is used to look
the data up: it's always guaranteed to equal the literal title Playwright is
currently running.

**Two ways a test can be persona/role-driven:**

1. **Hardcoded role list in the spec** (`login.spec.ts`) — a TS array of
   `{ title, role }` pairs drives a `for` loop that declares one `test()` per
   persona. Each title is its own YAML key with a single role baked in.
2. **Comma-separated role field in the data itself** (`login.yaml.spec.ts`,
   `login.excel.spec.ts`) — one data row/entry has a `role`/`Role` field like
   `"Admin,Educator"`. The spec is a single `test()` that splits that field and
   loops over the roles internally via `test.step(...)`, re-using the same
   expected-user data (name, email) for every role in the list, and clearing
   cookies between iterations so each persona logs in with a clean session.
   Use this shape when the same expected user identity should be verified
   under several different login roles.

Either way, **credentials always come from `credentials.yaml` by role**
(`yamlReader.getCredentialByRole(role)`), never from `users.yaml`/Excel/JSON —
those files hold the *expected* profile data to assert against, not secrets.

---

## 7. Running Tests

```bash
# All tests — dev / qa / uat / preprod
npm run test:dev
npm run test:qa
npm run test:uat
npm run test:preprod

# With browser visible
npm run test:dev:headed

# Specific test by name
npm run test:dev -- --grep "TC_SF_Login_001"

# Specific project only
npm run test:dev -- --project=sf-chromium

# View HTML report after a run
npm run report
```

### Tag-based selection (Robot-style)

```bash
npm run test:tags -- --env dev --include smoke
npm run test:tags -- --env qa  --include regression,login --exclude flaky
npm run test:tags -- --env uat --include smoke -- --headed --project=sf-chromium
```

`--include`/`--exclude` take comma-separated tag lists (OR'd together) and are
translated into the equivalent `--grep`/`--grep-invert` regex under the hood.
Anything after a literal `--` is passed straight through to `playwright test`.

### How projects work

| Project | What it runs | Login |
|---|---|---|
| `sf-chromium` | Everything under `tests/salesforce/` | `sfFixtures`'s `_autoLogin` fixture logs in fresh at the start of every test that imports `test` from `sfFixtures` (the login suites drive `LoginPage` manually instead) |
| `chromium` / `firefox` / `webkit` | Every other discovered module (e.g. `tests/data/`) | None |

There is no shared/saved session — each Salesforce test gets its own browser
context and logs in independently, so tests stay isolated and can run in
parallel.

---

## 8. Existing Example Specs

| Spec | Data source | Pattern demonstrated |
|---|---|---|
| `tests/salesforce/login.spec.ts` | `users.yaml` + `credentials.yaml` | Persona list **hardcoded in the spec** (`PERSONA_LOGIN_TESTS`); one `test()` generated per role, each tagged `Tags.persona(role)` |
| `tests/salesforce/login.yaml.spec.ts` | `users.yaml` (`TC_Login_001`, `role: Admin,Educator`) | Persona list **read from a single YAML entry's comma-separated `role` field**; one `test()`, roles looped internally |
| `tests/salesforce/login.excel.spec.ts` | `excel/sf-contacts.xlsx` (`TC_Login_Excel_001`, `Role: Admin,Educator`) | Same pattern as above, sourced from Excel instead of YAML |
| `tests/salesforce/account.spec.ts` | `sf-accounts.yaml` | UI-vs-expected-data validation via `comparator` (soft assertions), using the `sfFixtures` auto-login fixture |
| `tests/data/loaders.spec.ts` | `sf-contacts.json` + `sf-contacts.xlsx` | Non-auth smoke test proving the Excel/JSON loaders work in isolation, and that a new non-SF module needs zero config changes to be picked up |

Read `login.yaml.spec.ts` and `login.excel.spec.ts` side by side — they're
intentionally identical in structure, differing only in which loader/file they
read from. That's the template to copy when you need "the same flow, a
different data source."

---

## 9. Automating a New Salesforce Page or Flow

Writing a new test is almost always **data + a spec file**. You should only
touch `BasePage`, the Lightning components, or fixtures when the page/widget
you need genuinely doesn't exist yet.

### Step-by-step

1. **Check if a page object already exists** for the screen you're testing
   (`src/pages/salesforce/`). Most Salesforce record pages are already covered
   generically by `RecordPage` — you likely just need a thin subclass.
2. **Check if every Lightning widget on the screen already has a component**
   (`src/components/salesforce/`) — combobox, lookup, datatable, toast, and
   generic record-form fields are covered. You usually don't need a new one.
3. **Add or extend a test-data file** in `src/testdata/yaml/` (or `excel/`/
   `json/` if you're following the Excel/JSON pattern), keyed by the *exact*
   test title you're about to write.
4. **Write the test** in `tests/salesforce/` (or a new folder under `tests/`
   for a non-Salesforce flow), importing `test`/`expect` from `sfFixtures` so
   you get auto-login and the ready-made page-object fixtures. Use
   `verifyText`/`verifyVisible`-style checks for simple UI-state assertions,
   or `comparator` for a field-by-field UI-vs-expected-data check.
5. **Run it locally** with the browser visible, check the Ortoni/HTML report,
   iterate:
   ```bash
   npm run test:dev:headed -- --grep "TC_SF_Contact_001"
   ```
6. **Tag it** using `src/tags/tags.ts` constants (add a new constant there if
   the flow needs a tag that doesn't exist yet — e.g. `Tags.CONTACT`).
7. Only if steps 1–2 come up empty — no existing page object covers the
   screen, or no existing component covers a widget you need — create new
   framework code (see the decision tree below).

### Decision tree: which files do I need to create?

| Scenario | Files to create |
|---|---|
| **New test case for a page/object that's already covered** (e.g. another Account assertion, another login role) | 1. Add an entry to the relevant existing data file (new key in `sf-accounts.yaml`/`users.yaml`, or a new row in an Excel sheet) — **no new source file**.<br>2. Add a `test(...)` block to the existing `.spec.ts`, or a new spec if it's a distinct suite. |
| **New Salesforce object page** (Contact, Opportunity, Lead, a custom object) | 1. New page object, e.g. `src/pages/salesforce/ContactPage.ts` — `extends RecordPage`, no hardcoded field CSS (see the worked example below).<br>2. New YAML file, e.g. `src/testdata/yaml/sf-contacts.yaml`, keyed by test title.<br>3. New spec file, e.g. `tests/salesforce/contact.spec.ts`.<br>4. *(Optional)* Register a `contactPage` fixture in `sfFixtures.ts` if it'll be reused across many tests. |
| **New Lightning widget interaction** not covered by any existing component (e.g. a date picker, a modal, a picklist-with-search) | 1. New component file in `src/components/salesforce/`, e.g. `LightningDatePicker.ts`, following the `LightningCombobox.ts`/`LightningLookup.ts` pattern (constructor takes `page` and/or a container `Locator`; one public method per interaction).<br>2. Wire it into the relevant page object's constructor, alongside `form`/`toast`. |
| **New standalone page unrelated to records** (a Setup page, a custom Flow/LWC screen, a Visualforce page) | 1. New page object with its own exported locators `const` + a class extending `BasePage` directly (not `RecordPage`, since there's no generic record form to reuse).<br>2. New YAML data file.<br>3. New spec file.<br>4. *(Optional)* Register a fixture in `sfFixtures.ts` if reused often. |
| **A multi-step business flow spanning several pages** (e.g. "create Lead → convert → verify Opportunity") | 1. A page object per screen involved (reuse existing ones where possible).<br>2. One YAML entry (or a small set) holding all the data the flow needs — input values and expected end-state.<br>3. One spec file per flow, composing the page objects' methods in sequence inside a single `test()`, using `test.step(...)` per stage for a readable report timeline (see `RecordPage.clickSave`/`AccountPage.getAccountSnapshot` for the pattern). |
| **Same flow needs to run per role/persona from one data row** (like the login examples) | No new files needed if a role-list-per-row field already exists on the relevant data source — copy the loop-and-`test.step`-per-role shape from `login.yaml.spec.ts` / `login.excel.spec.ts`. Otherwise add a `role`/`Role` column/field to the existing data file first. |

### Worked example — adding a new object page (`ContactPage.ts`)

This is the exact pattern `AccountPage.ts` already follows — copy it for any
new standard or custom object:

```typescript
// src/pages/salesforce/ContactPage.ts
import { Page } from '@playwright/test';
import { RecordPage } from './RecordPage';
import { SfContact } from '../../interfaces/salesforce.types';

const CONTACT_FIELDS: (keyof SfContact)[] = [
  'FirstName', 'LastName', 'Email', 'Phone', 'Title', 'AccountId',
];

export class ContactPage extends RecordPage {
  constructor(page: Page) {
    super(page, 'SF:ContactPage');
  }

  async navigateById(contactId: string): Promise<void> {
    const url = `${process.env['BASE_URL'] ?? ''}/lightning/r/Contact/${contactId}/view`;
    this.logger.info(`Navigate to Contact → ${contactId}`);
    await this.page.goto(url);
    await this.waitForLoad();
  }

  async getFirstName(): Promise<string> { return this.getFieldValue('FirstName'); }
  async getLastName(): Promise<string>  { return this.getFieldValue('LastName'); }
  async getEmail(): Promise<string>     { return this.getFieldValue('Email'); }

  /** Reads all standard Contact fields in one shot. */
  async getContactSnapshot(): Promise<Record<string, string>> {
    return this.getFieldValues(CONTACT_FIELDS as string[]);
  }
}
```

Notice there are **no CSS locators in this file** — `RecordPage`'s generic
`LightningRecordForm` component reads any field by its Salesforce API name, so
a new object page only needs navigation + typed getters, never new locators.
You'd only add a page-specific locator if the page has UI that isn't a
standard field (e.g. a custom related-list button) — add it as its own
exported `const` at the top of the file, the same way `RecordPageLocators` and
`LoginPageLocators` do.

Then the matching data file and spec:

```yaml
# src/testdata/yaml/sf-contacts.yaml
TC_SF_Contact_001 - Verify Contact UI fields match expected data:
  contactId: 003XXXXXXXXXXXXXXXXX
  expected:
    FirstName: Jane
    LastName: Doe
    Email: jane.doe@example.com
```

```typescript
// tests/salesforce/contact.spec.ts
import { test } from '../../src/fixtures/sfFixtures';
import { yamlReader } from '../../src/testdata/loaders/YamlReader';
import { Tags } from '../../src/tags/tags';
import * as path from 'path';
import { ContactPage } from '../../src/pages/salesforce/ContactPage';

const SF_CONTACTS_YAML = path.resolve('src/testdata/yaml/sf-contacts.yaml');

interface ContactTestData {
  contactId: string;
  expected: Record<string, string>;
}

test.describe('Salesforce Contact', { tag: [Tags.REGRESSION] }, () => {
  test('TC_SF_Contact_001 - Verify Contact UI fields match expected data',
    async ({ page, comparator }, testInfo) => {
      const { contactId, expected } = yamlReader.get<ContactTestData>(testInfo.title, SF_CONTACTS_YAML);

      const contactPage = new ContactPage(page);
      await contactPage.navigateById(contactId);
      const uiSnapshot = await contactPage.getFieldValues(Object.keys(expected));

      for (const [field, expectedValue] of Object.entries(expected)) {
        comparator.compare(field, uiSnapshot[field] ?? '', expectedValue);
      }
      comparator.logSummary();
    }
  );
});
```

(If `ContactPage` ends up used by several spec files, register a `contactPage`
fixture in `sfFixtures.ts` instead of `new`-ing it per test, matching how
`accountPage` is wired.)

### Rules to remember

| Rule | Why |
|---|---|
| Data-file key = exact test title | Every loader's `get(testInfo.title, file)` / `getUser(testInfo.title)` uses this as the lookup key — a mismatch (even in spacing/punctuation) throws with a list of available keys |
| Credentials are looked up by role, not by test title | `getCredentialByRole('admin')` — one entry reused by every test that needs that role; never duplicate credentials per test |
| No loader code changes needed for new data files | `yamlReader.get<T>(key, file)` / `excelReader.get<T>(key, file)` / `jsonReader.get<T>(key, file)` work against any file in that format |
| Don't hardcode field CSS in object pages | Extend `RecordPage` and read fields by API name — see the `ContactPage` example |
| `login.*.spec.ts` don't use `sfFixtures` | They test the login flow itself, so they can't depend on a fixture that auto-logs-in before the test starts |
| Excel loads are async, YAML loads are sync | This is why role lists read from Excel are looped *inside* a single `test()` via `test.step`, rather than generating one `test()` per role at file-load time (see [Section 6](#6-how-test-data-flows)) |

---

## 10. Common Issues

### "SF_USERNAME and SF_PASSWORD must be set" / credential env var errors
Open the relevant `.env.<env>` file and fill in the missing variable (e.g.
`ADMIN_USERNAME`/`ADMIN_PASSWORD`). `credentials.yaml` only stores
`${VAR_NAME}` placeholders — the real value always comes from `.env.<env>`.

### "No credentials for role X in credentials.yaml"
Open `src/testdata/yaml/credentials.yaml` and add the missing role with
`dev`/`qa`/`uat`/`preprod` blocks.

### "element not found" on a Lightning field
The field API name in your test doesn't match Salesforce. Check:
**Setup → Object Manager → [Object] → Fields & Relationships**.

### Data-file key mismatch error
```
Key "TC_SF_Account_001 - ..." not found in sf-accounts.yaml
```
The test title and the data-file key must match **exactly** — same spacing,
punctuation, and capitalization. Copy `testInfo.title` from a debug log/report
and paste it as the key.

### Unsupported ENV error
```
Unsupported ENV "prod". Supported environments: dev, qa, uat, preprod.
```
`resolveEnvironment()` only accepts `dev`/`qa`/`uat`/`preprod`. Set `ENV` to
one of those (the `npm run test:<env>` scripts do this for you already).

### Test passes locally but fails in CI
The CI server IP is not in Salesforce Trusted IP Ranges, triggering MFA. Add
the CI server's outbound IP to: **Setup → Security → Network Access → Trusted
IP Ranges**, or disable MFA for the CI test user.

---

## 11. CI (GitHub Actions)

`.github/workflows/playwright.yml` runs on:
- **Manual dispatch** — choose `environment` (dev/qa/uat/preprod) and an
  optional `tags` filter from the GitHub Actions UI.
- **Push to `main`/`master`** — always runs against `dev`.

Each GitHub **Environment** (`dev`/`qa`/`uat`/`preprod`) holds its own secrets
(`BASE_URL`, `SF_LOGIN_URL`, and the four persona username/password pairs). The
workflow writes them into `.env.<env>` at runtime — nothing secret is ever
committed. Reports (Playwright HTML, Ortoni, screenshots, traces) are uploaded
as build artifacts regardless of pass/fail.
