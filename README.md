# TestHub UI Automation Framework

Automated UI testing for Salesforce (Lightning Experience).

---

## Table of Contents

1. [Tech Stack](#1-tech-stack)
2. [Project Structure](#2-project-structure)
3. [`src/` Folder Guide — What Each File Does, What You Can Touch](#3-src-folder-guide--what-each-file-does-what-you-can-touch)
4. [Test Data Files](#4-test-data-files)
5. [Demo Walkthrough — Login → Account → Contact](#5-demo-walkthrough--login--account--contact)
6. [Writing a New Test — Step by Step](#6-writing-a-new-test--step-by-step)
7. [Installation Guide](#7-installation-guide)
8. [Common Issues](#8-common-issues)

---

## 1. Tech Stack

| Layer | Technology |
|---|---|
| Language | TypeScript |
| Test runner / browser automation | [Playwright](https://playwright.dev) (`@playwright/test`) |
| Browsers | Chromium only for Salesforce; Chromium + Firefox + WebKit for everything else |
| Design pattern | Page Object Model |
| Test data | YAML (`js-yaml`), Excel (`exceljs`), JSON |
| Logging | Winston (`logs/combined.log`, `logs/error.log`) |
| Reporting | Playwright HTML report + [Ortoni Report](https://github.com/ortoniKC/ortoni-report) |
| CI | GitHub Actions (`.github/workflows/playwright.yml`) |
| Target application | Salesforce Lightning Experience |
| Environments | `dev` (local convenience), `qa`, `uat`, `preprod` — selected via the `ENV` variable |

**What makes this framework's approach different from a plain Playwright project:**
- No test data is ever hardcoded inside a `.spec.ts` file — it's always pulled from YAML/Excel/JSON, looked up by the exact test title.
- Tests can run as multiple personas/roles (admin, manager, standard, readonly, ...) without duplicating test code.
- Tests are tagged (`@smoke`, `@regression`, `@persona-admin`, ...) so a Robot-Framework-style `--include`/`--exclude` tag runner can select subsets.
- No secrets are ever committed — credentials live in `.env.<env>` and are referenced from YAML as `${VAR}` placeholders.

---

## 2. Project Structure

```
TestHub-UI-Automation-Framework/
├── .github/workflows/playwright.yml   # CI pipeline
├── scripts/
│   └── run-tags.js                    # --include/--exclude tag runner
├── src/
│   ├── components/salesforce/         # Reusable Lightning widget wrappers
│   ├── config/                        # Environment resolution (ENV → dev/qa/uat/preprod)
│   ├── fixtures/sfFixtures.ts         # Auto-login + page-object fixtures
│   ├── helpers/ComparisonHelper.ts    # UI-vs-expected soft-assertion comparator
│   ├── interfaces/                    # TypeScript contracts for every layer
│   ├── pages/                         # Page objects (BasePage + salesforce/*)
│   ├── tags/tags.ts                   # Tag vocabulary
│   ├── testdata/
│   │   ├── excel/, json/, yaml/       # The actual test data files
│   │   └── loaders/                   # Excel/JSON/YAML readers
│   └── utils/                         # Logger, RetryHandler, locator/string helpers
├── tests/
│   ├── data/loaders.spec.ts           # Example: non-SF, data-loader smoke test
│   └── salesforce/                    # All Salesforce test specs
├── .env.example                       # Copy to .env.<env>, gitignored once filled in
├── playwright.config.ts
└── package.json
```

---

## 3. `src/` Folder Guide — What Each File Does, What You Can Touch

**Rule of thumb: if it's in `pages/`, `components/`, `testdata/`, or `tests/`, you'll touch it often. Everything else is framework plumbing — treat it as read-only unless you're deliberately extending the framework itself, and if you do change it, expect it to affect every test.**

### `src/pages/` — Page Objects

| File | What it does | Can I touch it? |
|---|---|---|
| `BasePage.ts` | Every page object's parent class. Defines every low-level action (`click`, `fill`, `type`), wait, and assertion (`verifyText`, `verifyVisible`, ...) plus `captureScreenshot` and `withRetry`. | **Do not touch.** Changing this changes behavior for every page object in the framework. |
| `salesforce/LoginPage.ts` | Locators + actions for the Salesforce login form (`navigate`, `login`, `verifyLoginSuccess`, `verifyLoggedInUser`). | Do not touch unless the login page itself changed in Salesforce. |
| `salesforce/SFReusablePage.ts` | Generic Lightning building block every object page extends: home shell/App Launcher navigation, list-view/record navigation, generic field read (`getFieldValue(s)`), Edit/Save/Cancel, save-toast verification, related tabs. | Do not touch — this is the reusable base every object page extends. |
| `salesforce/AccountPage.ts` | Account-specific navigation + typed field getters, built entirely on top of `SFReusablePage`. | Edit only to add a new typed getter for Account. |
| `salesforce/ContactPage.ts` | Contact-specific: opens the "New Contact" modal, fills any subset of Contact fields (including the `AccountId` lookup via `LightningLookup`), saves, and reads back the created record. **This is the template to copy** when adding a page for a new object (Opportunity, Lead, ...) — see [Section 6](#6-writing-a-new-test--step-by-step). | Edit only to add a new field/getter, or copy it as your starting point for a new object page. |

### `src/components/salesforce/` — Lightning widget wrappers

Reusable interaction logic for Lightning Web Components that show up on many
pages, so page objects don't reimplement the same widget handling repeatedly.

| File | Wraps |
|---|---|
| `LightningRecordForm.ts` | `lightning-output-field` / `lightning-input-field` (read/write any field by API name) |
| `LightningCombobox.ts` | `lightning-combobox` dropdowns |
| `LightningLookup.ts` | `lightning-lookup` relationship fields (e.g. Contact → Account) |
| `LightningDataTable.ts` | `lightning-datatable` grids (handles virtualized scrolling) |
| `LightningToast.ts` | Save/Delete success/error toast banner |

**Can I touch these?** Not for existing ones. Add a **new** file here only when
you meet a Lightning widget none of the above covers (e.g. a date picker or a
modal) — follow the same constructor shape (`page`, optional container
`Locator`).

### `src/fixtures/sfFixtures.ts`

Extends Playwright's `test` with an auto-login fixture and ready-made
page-object fixtures: `loginPage`, `recordPage`, `accountPage`, `contactPage`,
`comparator`.

- `sfPersona` — the role to log in as (`'admin'` by default). Override per test
  or per file with `test.use({ sfPersona: 'manager' })` — this is what makes
  the suite persona-driven without duplicating test code.
- `_autoLogin` — an `auto: true` fixture, so **every test built on `sfFixtures`
  logs in first, automatically**, before the test body runs.

**Can I touch it?** Only to register a **new** page-object fixture (e.g.
`opportunityPage`) when you add a new page object that will be reused across
several spec files. Don't change the `_autoLogin` logic itself.

### `src/helpers/ComparisonHelper.ts`

The soft-assertion comparator (`.compare`, `.compareIgnoreCase`,
`.compareNumber`, `.compareDate`, `.logSummary`) used to check several UI
fields in one test without stopping at the first mismatch.

**Can I touch it?** Not to change existing comparators. Only if you need a
genuinely new comparison type (e.g. comparing formatted currency) — add a new
method, don't change existing ones.

### `src/testdata/loaders/` — Data readers

| File | Reads |
|---|---|
| `YamlReader.ts` | `.yaml` files (sync). Also resolves `${VAR}` placeholders in `credentials.yaml` against `process.env`. |
| `ExcelReader.ts` | `.xlsx` files (async — first worksheet, row 1 = headers). |
| `JsonReader.ts` | `.json` files (async). |

**Do not touch.** These are generic — `reader.get<T>(key, filePath)` works
against *any* file in that format. You never need to modify a loader to
support a new data file; you just point it at a new path.

### `src/testdata/excel/`, `src/testdata/json/`, `src/testdata/yaml/`

The actual test data. **This is yours — edit and add to these constantly.**
See [Section 4](#4-test-data-files).

### `src/tags/tags.ts`

Central tag constants (`Tags.SMOKE`, `Tags.LOGIN`, `Tags.ACCOUNT`,
`Tags.CONTACT`, `Tags.persona(role)`, ...) used in every test's
`{ tag: [...] }` option.

**Can I touch it?** Yes — **add** a new constant when you need a new tag
category. Don't rename or remove existing ones; `scripts/run-tags.js` and
existing specs depend on the exact strings.

### `src/interfaces/`, `src/config/`, `src/utils/`

TypeScript contracts (`IBasePage`, `ILogger`, `IDataLoader`, `yaml.types.ts`,
...), environment resolution (`environment.loader.ts`), and the Logger/
RetryHandler/locator-helper implementations.

**Do not touch.** These are the framework's internal wiring. A day-to-day
tester never needs to open this folder.

### `playwright.config.ts` / `tsconfig.json`

Playwright projects, reporters, `.env` loading, module discovery. Suite/module
names are **discovered from the `tests/` folder structure** — no fixed module
list is hardcoded.

**Do not touch** unless you're adding a whole new top-level module under
`tests/` that needs its own Salesforce-style auto-login (register it in
`AUTH_REQUIRED_MODULES`) — everything else under `tests/` is picked up
automatically with zero config changes.

---

## 4. Test Data Files

| File | Keyed by | Holds |
|---|---|---|
| `yaml/credentials.yaml` | Role (`Admin`, `manager`, `readonly`, ...) → environment | Login credentials, as `${ENV_VAR}` placeholders — never real secrets |
| `yaml/users.yaml` | Exact test title | Expected user profile (name, email, role) to assert after login |
| `yaml/sf-accounts.yaml` | Exact test title | Account record Id + expected field values |
| `yaml/sf-contacts.yaml` | Exact test title | Contact fields to fill in on **creation** (multi-field Contact create flow) |
| `yaml/environments.yaml` | Environment name | Non-secret config: timeouts, feature flags |
| `excel/sf-contacts.xlsx` | `key` column | Example rows for Excel-driven tests |
| `json/sf-contacts.json` | Top-level object key | Example record for JSON-driven tests |

**The golden rule:** the key in the data file must match the Playwright test
title **exactly** — same spacing, punctuation, capitalization. Every test
looks its data up with `testInfo.title`, never a hand-typed string, so this
always lines up as long as you write the `test('...')` title and the data key
identically.

**These files are yours.** Add a new key/row for every new test case; add a
new file when you're testing a new object or flow.

---

## 5. Demo Walkthrough — Login → Account → Contact

Use this section as the live-demo script — it follows one request end-to-end
through every layer of the framework, in increasing order of complexity.

### 5.1 Login (`tests/salesforce/login.spec.ts`)

The simplest case — no fixtures, login is the thing under test:

```
test → LoginPage.navigate() → LoginPage.login(user, pass) → LoginPage.verifyLoginSuccess()
```

- Credentials come from `credentials.yaml`, resolved per persona
  (`yamlReader.getCredentialByRole(role)`), which in turn pulls the real
  username/password out of `${ADMIN_USERNAME}`-style placeholders in
  `.env.<env>`.
- `PERSONA_LOGIN_TESTS` in the spec drives the same login+verify flow once per
  role — **adding a persona is a data change, not new test code.**

### 5.2 Account (`tests/salesforce/account.spec.ts`)

Introduces `sfFixtures` — notice there's no explicit login call in the test body:

```
test({ accountPage, comparator }) →
  (auto) _autoLogin logs in as sfPersona            ← happens before the test body
  accountPage.navigateById(accountId)               ← SFReusablePage navigation
  accountPage.getFieldValues([...])                 ← LightningRecordForm reads lightning-output-field
  comparator.compare(field, actual, expected) × N    ← soft assertions, one failure list at the end
```

- Expected data (`accountId` + field values) comes from `sf-accounts.yaml`,
  keyed by the test title.
- `AccountPage` itself is tiny — almost everything it needs (navigation, field
  reads, save-toast) is inherited from `SFReusablePage`.

### 5.3 Contact — creating a record (`tests/salesforce/contact.spec.ts`)

The most complete example — same shape as Account, but **writing** instead of
just reading, and it's the reference for adding your own object:

```
test({ contactPage, comparator }) →
  (auto) _autoLogin logs in as sfPersona
  contactPage.createContact(contact)                ← composite action, wrapped in test.step:
    ├─ openNewContactForm()                          navigate to list view, click "New", wait for modal
    ├─ fillContactForm(contact)                       loops the field map, calls setFieldValue()
    │                                                  (inherited fill-by-API-name on lightning-input-field)
    │                                                  + LightningLookup.search() for the AccountId lookup
    └─ saveNewContact()                                click Save, wait for modal to close + record to load
  contactPage.verifySaveToast()                       LightningToast success check
  contactPage.getFieldValues(Object.keys(contact))    read back what was actually saved
  comparator.compare(...) × N                         confirm saved values match the input
```

- The contact fields to create (`FirstName`, `LastName`, `Email`, `Phone`,
  `MailingCity`, ...) come entirely from `sf-contacts.yaml` — add a field to
  the YAML and it's filled automatically, no code change needed.
- This test demonstrates every reusable layer at once: fixture-driven login,
  a thin page object built on `SFReusablePage`, a Lightning component wrapper
  (`LightningLookup`) for a non-trivial widget, and YAML-driven data — the
  same shape to reuse for Opportunity, Lead, or any other object.

---

## 6. Writing a New Test — Step by Step

Follow this order every time you get a new test case:

**1. Name the test case.**
Decide the exact title, e.g. `TC_SF_Contact_002 - Create contact linked to an existing account`.
This string will be reused as-is for the data-file key — write it down once, copy it everywhere.

**2. Check if a page object already exists** for the screen (`src/pages/salesforce/`).
Most Salesforce record pages are already covered generically by `SFReusablePage` — you likely only need a thin subclass, not a new framework layer.

- Exists → skip to step 4.
- Doesn't exist → step 3.

**3. Create a new page object** (only if step 2 came up empty). Copy
`ContactPage.ts` as the template — it shows both the read path (typed getters,
inherited from `SFReusablePage`) and the write path (opening a "New" modal,
filling fields, saving):

```typescript
// src/pages/salesforce/OpportunityPage.ts
import { Page } from '@playwright/test';
import { SFReusablePage } from './SFReusablePage';

export class OpportunityPage extends SFReusablePage {
  constructor(page: Page) {
    super(page, 'SF:OpportunityPage');
  }

  async navigateById(opportunityId: string): Promise<void> {
    const url = `${process.env['BASE_URL'] ?? ''}/lightning/r/Opportunity/${opportunityId}/view`;
    await this.page.goto(url);
    await this.waitForLoad();
  }
}
```

No CSS locators needed for standard fields — `SFReusablePage`'s generic field
reader/writer handles any field by its Salesforce API name. Only add a
locator when the page has non-standard UI (e.g. a custom button or modal, as
`ContactPage` does for its "New" button).

**4. Register a fixture** in `sfFixtures.ts` (e.g. `opportunityPage`) if this
page object will be reused across multiple spec files — copy the
`contactPage` entry.

**5. Add the test data** — a new key in an existing YAML/Excel/JSON file, or a new file if it's a new object/flow (see [Section 4](#4-test-data-files)). Key = the exact title from step 1.

**6. Write the spec file** under `tests/salesforce/` (new file, or a new `test()` in an existing one). Import `test`/`expect` from `sfFixtures` (for auto-login) unless you're testing login itself — model it after `contact.spec.ts`:

```typescript
import { test } from '../../src/fixtures/sfFixtures';
import { yamlReader } from '../../src/testdata/loaders/YamlReader';
import { Tags } from '../../src/tags/tags';
import * as path from 'path';

const DATA_FILE = path.resolve('src/testdata/yaml/sf-opportunities.yaml');

test.describe('Salesforce Opportunity', { tag: [Tags.REGRESSION] }, () => {
  test('TC_SF_Opportunity_001 - Verify Opportunity UI fields match expected data',
    async ({ page, comparator }, testInfo) => {
      const { opportunityId, expected } = yamlReader.get<{ opportunityId: string; expected: Record<string, string> }>(
        testInfo.title, DATA_FILE
      );

      const opportunityPage = new OpportunityPage(page);
      await opportunityPage.navigateById(opportunityId);
      const uiSnapshot = await opportunityPage.getFieldValues(Object.keys(expected));

      for (const [field, expectedValue] of Object.entries(expected)) {
        comparator.compare(field, uiSnapshot[field] ?? '', expectedValue);
      }
      comparator.logSummary();
    }
  );
});
```

**7. Tag it** with an existing constant from `src/tags/tags.ts`, or add a new one if this is a new category.

**8. Run it locally with the browser visible, and check the report:**

```bash
npm run test:dev:headed -- --grep "TC_SF_Opportunity_001"
npm run report
```

**9. If it's a persona/role test** (same expected data, several roles), copy the
loop-and-`test.step`-per-role shape from `tests/salesforce/login.yaml.spec.ts`
or `login.excel.spec.ts` rather than writing role-handling logic from scratch.

### What you will (almost) never need to do
- Edit `BasePage.ts`, any file in `src/interfaces/`, `src/config/`, `src/utils/`, or the loaders in `src/testdata/loaders/`.
- Edit an existing page object's locators — if a locator is wrong, that's a real bug fix, not part of writing a new test.
- Touch `playwright.config.ts`.

If you think you need to change one of the files above, stop and check with
whoever owns the framework first — a change there affects every test in the
suite, not just yours.

---

## 7. Installation Guide

Follow this section top to bottom the first time you set up the framework on
a new machine. Steps 7.1–7.5 are one-time setup; 7.6 you'll repeat any time a
new environment or persona is added.

### 7.1 Prerequisites

| Requirement | Version | Check with | Get it from |
|---|---|---|---|
| [Node.js](https://nodejs.org/) | 18.x LTS or later (CI runs Node 18) | `node -v` | nodejs.org installer, or `nvm install 18` |
| npm | bundled with Node.js | `npm -v` | comes with Node.js |
| [Git](https://git-scm.com/) | any recent version | `git --version` | git-scm.com installer |

Playwright itself and the browsers it drives (Chromium/Firefox/WebKit) are
installed later in step 7.4 — nothing to install manually for those.

### 7.2 Install Visual Studio Code

1. Download the installer for your OS from **https://code.visualstudio.com/**.
2. Run it:
   - **Windows** — run the `.exe`, accept the defaults; make sure **"Add to PATH"** stays checked in the setup wizard so the `code` command works in a terminal.
   - **macOS** — open the `.zip`, drag `Visual Studio Code.app` into **Applications**, then run **Shell Command: Install 'code' command in PATH** from VS Code's Command Palette (`Cmd+Shift+P`).
   - **Linux** — install the `.deb`/`.rpm` package, or via your package manager (`sudo snap install code --classic`).
3. Verify it's on your PATH:
   ```bash
   code --version
   ```

### 7.3 Install the recommended VS Code extensions

Open VS Code's Extensions view (`Ctrl+Shift+X` / `Cmd+Shift+X`) and install:

| Extension | Id | Why you need it |
|---|---|---|
| Playwright Test for VSCode | `ms-playwright.playwright` | Run/debug individual tests from the editor gutter, pick locators visually |
| ESLint | `dbaeumer.vscode-eslint` | Surfaces lint errors inline (matches `npm run lint` / the pre-commit hook) |
| Prettier - Code formatter | `esbenp.prettier-vscode` | Auto-formats on save, matching this repo's `prettier` config |
| YAML | `redhat.vscode-yaml` | Syntax highlighting/validation for the YAML test data under `src/testdata/yaml/` |
| Excel Viewer | `grapecity.gc-excelviewer` | Preview/edit `.xlsx` test data (`src/testdata/excel/`) without leaving VS Code |

Or install all of them from a terminal in one go:

```bash
code --install-extension ms-playwright.playwright
code --install-extension dbaeumer.vscode-eslint
code --install-extension esbenp.prettier-vscode
code --install-extension redhat.vscode-yaml
code --install-extension grapecity.gc-excelviewer
```

### 7.4 Clone the repository

```bash
git clone https://github.com/testhub-sa/testhub-salesforce-automation-accelerator.git
cd testhub-salesforce-automation-accelerator
code .
```

### 7.5 Install dependencies

```bash
npm run setup
# = npm install && npx playwright install
```

This installs:
- every package in `package.json` (`@playwright/test`, `exceljs`, `js-yaml`,
  `winston`, `ortoni-report`, ESLint/Prettier, ...) via `npm install`
- the Chromium, Firefox, and WebKit browser binaries Playwright drives, via
  `npx playwright install`

On a fresh Linux machine (including most CI runners) missing OS-level
browser dependencies, also run:

```bash
npx playwright install-deps
```

### 7.6 Set up environment variables

Tests never hardcode secrets — every credential and environment-specific URL
is read from `process.env`, populated from a `.env.<env>` file at runtime
(`playwright.config.ts` loads whichever one matches the active `ENV`).

**1. Copy the template** for each environment you'll run against — at minimum `.env.dev`:

```bash
# Windows
Copy-Item .env.example .env.dev
# macOS/Linux
cp .env.example .env.dev

# repeat for .env.qa / .env.uat / .env.preprod as needed
```

These `.env.*` files are gitignored (except the `.env.example` template) —
never commit real credentials.

**2. Fill in the values.** Every variable referenced by the framework:

| Variable | Used for | Required? |
|---|---|---|
| `BASE_URL` | Target Salesforce org URL (e.g. `https://your-org.my.salesforce.com`) | Yes |
| `SF_LOGIN_URL` | Login page URL — only needed for sandboxes (defaults to `https://login.salesforce.com`; sandboxes typically use `https://test.salesforce.com`) | No (has a default) |
| `ADMIN_USERNAME` / `ADMIN_PASSWORD` | `Admin` persona credentials, referenced from `credentials.yaml` | Yes, if any test logs in as `Admin` |
| `STANDARD_USERNAME` / `STANDARD_PASSWORD` | `Educator`/standard persona credentials | Yes, if any test logs in as that persona |
| `MANAGER_USERNAME` / `MANAGER_PASSWORD` | `manager` persona credentials | Yes, if any test logs in as `manager` |
| `READONLY_USERNAME` / `READONLY_PASSWORD` | `readonly` persona credentials | Yes, if any test logs in as `readonly` |

Adding a new persona/role is a **data change, not a code change**: add its
`${VAR}` placeholders to `src/testdata/yaml/credentials.yaml` and the matching
real values to your `.env.<env>` file(s).

**3. Select the active environment.** The `ENV` variable (`dev` / `qa` / `uat`
/ `preprod`) picks which `.env.<ENV>` file gets loaded — you don't set this by
hand day to day, the `npm run test:<env>*` scripts set it for you via
`cross-env`. Set it manually only if you're calling `npx playwright test`
directly:

```bash
# Windows PowerShell
$env:ENV = "qa"; npx playwright test
# macOS/Linux
ENV=qa npx playwright test
```

### 7.7 Verify the installation

```bash
npm run test:dev:headed -- --grep "TC_SF_Login_001"
```

A visible Chromium window should open, log into the `BASE_URL` org, and the
test should pass. If it doesn't, check [Section 8 — Common Issues](#8-common-issues).

### 7.8 Running tests

```bash
npm run test:dev            # full suite, dev
npm run test:qa             # full suite, qa
npm run test:uat            # full suite, uat
npm run test:preprod        # full suite, preprod

npm run test:dev:headed     # same, browser visible

npm run test:dev -- --grep "TC_SF_Login_001"    # one test by name
npm run test:dev -- --project=sf-chromium       # one project only

npm run report               # open last HTML report
npm run report:ortoni:dev    # open last Ortoni report for dev
```

### 7.9 Tag-based selection

```bash
npm run test:tags -- --env dev --include smoke
npm run test:tags -- --env qa  --include regression,contact --exclude flaky
```

---

## 8. Common Issues

| Problem | Fix |
|---|---|
| `SF_USERNAME`/credential env var errors | Fill in the missing variable in `.env.<env>` |
| `No credentials for role X in credentials.yaml` | Add the role with `dev`/`qa`/`uat`/`preprod` blocks to `credentials.yaml` |
| `element not found` on a Lightning field | Field API name doesn't match Salesforce — check **Setup → Object Manager → [Object] → Fields & Relationships** |
| `New Contact` modal doesn't open / "New" button not found | The `newButton` locator in `ContactPageLocators` is a best-effort selector — inspect your org's list-view "New" button and adjust it if your Lightning theme/layout differs |
| `Key "..." not found in <file>` | Test title and data-file key don't match exactly — copy `testInfo.title` from the report and paste it as the key |
| `Unsupported ENV "prod"` | Only `dev`/`qa`/`uat`/`preprod` are valid — set `ENV` accordingly |
| Passes locally, fails in CI | CI's IP isn't Trusted in Salesforce, triggering MFA — add it under **Setup → Security → Network Access**, or disable MFA for the CI test user |
