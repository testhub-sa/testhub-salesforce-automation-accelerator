# TestHub UI Automation Framework

Automated UI testing for Salesforce (Lightning Experience).

---

## Table of Contents

1. [Tech Stack](#1-tech-stack)
2. [Project Structure](#2-project-structure)
3. [`src/` Folder Guide — What Each File Does, What You Can Touch](#3-src-folder-guide--what-each-file-does-what-you-can-touch)
4. [Test Data Files](#4-test-data-files)
5. [Demo Walkthrough — Login → Lead](#5-demo-walkthrough--login--lead)
6. [Writing a New Test — Step by Step](#6-writing-a-new-test--step-by-step)
7. [Installation Guide](#7-installation-guide)
8. [Common Issues](#8-common-issues)

---

## 1. Tech Stack

| Layer | Technology |
|---|---|
| Language | TypeScript |
| Test runner / browser automation | [Playwright](https://playwright.dev) (`@playwright/test`) |
| Browsers | Chromium (`sf-chromium` project) — every current suite lives under `tests/salesforce/`. The `chromium`/`firefox`/`webkit` projects stay configured for any non-Salesforce module added under `tests/` later. |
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
│   ├── config/                        # Environment resolution (ENV → dev/qa/uat/preprod)
│   ├── fixtures/sfFixtures.ts         # Auto-login + page-object fixtures
│   ├── helpers/ComparisonHelper.ts    # UI-vs-expected soft-assertion comparator
│   ├── interfaces/                    # TypeScript contracts for every layer
│   ├── pages/                         # Page objects (BasePage + salesforce/LoginPage.ts)
│   ├── tags/tags.ts                   # Tag vocabulary
│   ├── testdata/
│   │   ├── excel/, json/, yaml/       # The actual test data files
│   │   └── loaders/                   # Excel/JSON/YAML readers
│   └── utils/                         # Logger, RetryHandler, locator/string helpers,
│                                       # sfReusableActions.ts (SF actions + Lightning widget wrappers)
├── tests/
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

New object page objects (Account, Contact, Opportunity, ...) live under
`salesforce/` too, one file per object, and extend `SFReusableActions` (see
below) — see [Section 6](#6-writing-a-new-test--step-by-step) for the
step-by-step to add one.

### `src/utils/sfReusableActions.ts` — Salesforce reusable actions & Lightning widget wrappers

The generic Lightning building block every object page extends, plus wrappers
for individual Lightning Web Components — consolidated into one file so all
reusable Salesforce action logic lives in one place.

| Export | What it does |
|---|---|
| `SFReusableActions` | Home shell/App Launcher navigation, list-view/record navigation, generic field read (`getFieldValue(s)`), Edit/Save/Cancel, save-toast verification, related tabs. **Extend this** for every new object page. |
| `LightningRecordForm` | Reads `lightning-output-field` / `lightning-input-field` (any field by API name) |
| `LightningCombobox` | Interacts with `lightning-combobox` dropdowns |
| `LightningLookup` | Interacts with `lightning-lookup` relationship fields (e.g. Contact → Account) |
| `LightningDataTable` | Reads `lightning-datatable` grids (handles virtualized scrolling) |
| `LightningToast` | Save/Delete success/error toast banner |

**Can I touch this?** Not the existing classes/methods. Add a **new** wrapper
class in this file only when you meet a Lightning widget none of the above
covers (e.g. a date picker or a modal) — follow the same constructor shape
(`page`, optional container `Locator`).

### `src/fixtures/sfFixtures.ts`

Extends Playwright's `test` with an auto-login fixture and ready-made
page-object fixtures: `loginPage`, `recordPage`, `comparator` — plus one
fixture per object page you register (see [Section 6](#6-writing-a-new-test--step-by-step)).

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
RetryHandler/locator-helper implementations — plus `sfReusableActions.ts`,
documented separately above since day-to-day work extends it for new object
pages.

**Do not touch**, except `sfReusableActions.ts` as described above. Everything
else here is the framework's internal wiring — a day-to-day tester never needs
to open it.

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

## 5. Demo Walkthrough — Login

Use this section as the live-demo script — it follows one request end-to-end
through the framework's core layers.

### 5.1 Login (`tests/salesforce/login.yaml.spec.ts`)

The simplest case — no fixtures, login is the thing under test:

```
test → LoginPage.navigate() → LoginPage.login(user, pass) → LoginPage.verifyLoginSuccess()
```

- Credentials come from `credentials.yaml`, resolved per persona
  (`yamlReader.getCredentialByRole(role)`), which in turn pulls the real
  username/password out of `${ADMIN_USERNAME}`-style placeholders in
  `.env.<env>`.
- The roles to run come from a single `users.yaml` entry (`TC_Login_001`'s
  comma-separated `role` field, e.g. `"Admin,Educator"`) — the login+verify
  flow runs once per role in that list (clearing cookies between passes so
  each starts a fresh session), so **adding a persona is a data change, not
  new test code.** `login.excel.spec.ts` drives the same idea from an Excel
  row instead of a YAML entry.

### 5.2 Lead — creating a record (`tests/salesforce/createlead.keywords.spec.ts`)

Introduces the [keyword-driven layer](../src/keywords/README.md) — the whole
flow reads as plain-English keyword calls instead of page-object method
chains, and **writes** a record instead of just reading one:

```
keywords.navigateToLogin() → keywords.login(user, pass) → keywords.verifyLoginSuccess()
keywords.createLead(lead)                           ← composite keyword, wraps LeadPage.createLead in test.step:
  ├─ openNewLeadForm()                                navigate to list view, click "New", wait for modal
  ├─ fillLeadForm(lead)                                loops the field map, calls setFieldValue()
  │                                                     (inherited fill-by-API-name on lightning-input-field)
  │                                                     + LightningCombobox.select() for the Status picklist
  └─ saveNewLead()                                      click Save, wait for modal to close + record to load
keywords.verifyLeadSaved()                           LightningToast success check (inherited from SFReusableActions)
keywords.logout()
```

- The lead fields to create (`FirstName`, `LastName`, `Company`, `Status`,
  ...) come entirely from `sf-leads.yaml` — add a field to the YAML and it's
  filled automatically, no code change needed.
- `LeadPage` itself is thin — home shell navigation, generic field read/write,
  Edit/Save/Cancel, and save-toast verification are all inherited from
  `SFReusableActions` ([Section 3](#3-src-folder-guide--what-each-file-does-what-you-can-touch)).
  It only adds what's Lead-specific: the "New Lead" modal locators and the
  `Status` picklist, filled via `LightningCombobox` since it isn't a plain
  text field.
- Each `keywords.xxx(...)` call is just a named reference to that exact same
  `LeadPage`/`LoginPage` method — see
  [`src/keywords/README.md`](../src/keywords/README.md) for how the layer
  re-exports them.
- This is the reference example for adding your own object — see
  [Section 6](#6-writing-a-new-test--step-by-step) for the general
  step-by-step, using `LeadPage.ts` as the template to copy.

---

## 6. Writing a New Test — Step by Step

Follow this order every time you get a new test case:

**1. Name the test case.**
Decide the exact title, e.g. `TC_SF_Opportunity_001 - Verify Opportunity UI fields match expected data`.
This string will be reused as-is for the data-file key — write it down once, copy it everywhere.

**2. Check if a page object already exists** for the screen (`src/pages/salesforce/`).
Most Salesforce record pages are already covered generically by `SFReusableActions` — you likely only need a thin subclass, not a new framework layer.

- Exists → skip to step 4.
- Doesn't exist → step 3.

**3. Create a new page object** (only if step 2 came up empty), extending
`SFReusableActions` from `src/utils/sfReusableActions.ts`:

```typescript
// src/pages/salesforce/OpportunityPage.ts
import { Page } from '@playwright/test';
import { SFReusableActions } from '../../utils/sfReusableActions';

export class OpportunityPage extends SFReusableActions {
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

No CSS locators needed for standard fields — `SFReusableActions`'s generic
field reader/writer handles any field by its Salesforce API name. Only add a
locator when the page has non-standard UI (e.g. a custom button or modal). If
the page also needs to write a lookup/combobox/datatable field, compose the
matching wrapper from `sfReusableActions.ts` (e.g.
`new LightningLookup(this.page, this.page.locator(...))`) the same way you'd
add any other field-specific method.

**4. Register a fixture** in `sfFixtures.ts` (e.g. `opportunityPage`) if this
page object will be reused across multiple spec files — copy the
`recordPage` entry's shape.

**5. Add the test data** — a new key in an existing YAML/Excel/JSON file, or a new file if it's a new object/flow (see [Section 4](#4-test-data-files)). Key = the exact title from step 1.

**6. Write the spec file** under `tests/salesforce/` (new file, or a new `test()` in an existing one). Import `test`/`expect` from `sfFixtures` (for auto-login) unless you're testing login itself:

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
- Edit `BasePage.ts`, any file in `src/interfaces/`, `src/config/`, or the loaders in `src/testdata/loaders/`.
- Edit an existing class/method in `sfReusableActions.ts` — extend `SFReusableActions` from your own page object instead (step 3), or add a genuinely new Lightning widget wrapper class alongside the existing ones.
- Edit an existing page object's locators — if a locator is wrong, that's a real bug fix, not part of writing a new test.
- Touch `playwright.config.ts`.

If you think you need to change one of the files above, stop and check with
whoever owns the framework first — a change there affects every test in the
suite, not just yours.

---

## 7. Installation Guide

**No prior automation experience needed.** Follow the steps below **in order,
top to bottom**, on a brand-new machine. Each step has:
- **what to do**,
- **the exact command to run**, and
- **how to confirm it worked** before moving to the next step.

Don't skip the "confirm it worked" part — it's what tells you whether to move
on or stop and fix something. Steps 7.1–7.8 are one-time setup; you'll only
repeat 7.6 (environment variables) later if a new environment or user login
is added.

> All commands below are typed into a **terminal**. On Windows that's
> **PowerShell** (search "PowerShell" in the Start menu, or later just use the
> **Terminal** panel inside VS Code — see step 7.4). On macOS/Linux it's the
> **Terminal** app. Type the command exactly as shown, press **Enter**, and
> wait for it to finish before typing the next one.

### Quick checklist

| # | Step | Confirms as |
|---|---|---|
| 7.1 | Install Node.js | `node -v` prints a version |
| 7.2 | Install Git | `git --version` prints a version |
| 7.3 | Install VS Code | `code --version` prints a version |
| 7.4 | Install VS Code extensions | 5 extensions show installed |
| 7.5 | Clone the repository | project folder opens in VS Code |
| 7.6 | Install project dependencies | `node_modules` folder + Playwright browsers exist |
| 7.7 | Set up environment variables | `.env.dev` exists and is filled in |
| 7.8 | Run one test to prove it all works | a browser opens and the test passes |

---

### 7.1 Install Node.js (and npm)

Node.js is the engine the whole framework runs on. Installing it also
installs **npm** (Node's package manager) automatically — you don't install
npm separately.

1. Go to **https://nodejs.org/** in your browser.
2. Download the **LTS** version (the button labeled "LTS" — not "Current").
   The framework needs Node **18 or later**.
3. Run the installer you downloaded and click through it accepting the
   defaults (keep "Add to PATH" checked if you're asked).
4. **Restart your terminal** (close it and open a new one) so it picks up the
   change.
5. **Confirm it worked** — type each of these and press Enter:
   ```bash
   node -v
   npm -v
   ```
   ✅ Each command should print a version number, e.g. `v18.19.0` and
   `10.2.3`. If instead you see `command not found` / `not recognized`,
   Node.js didn't install correctly — re-run the installer.

### 7.2 Install Git

Git is what lets you download ("clone") the project's code.

1. Go to **https://git-scm.com/** and download the installer for your OS.
2. Run it and accept the defaults (the default options are fine for
   everything this framework needs).
3. **Restart your terminal.**
4. **Confirm it worked:**
   ```bash
   git --version
   ```
   ✅ Should print something like `git version 2.43.0`. If not, re-run the
   installer.

### 7.3 Install Visual Studio Code

VS Code is the editor you'll use to open the project, run tests, and view
test data.

1. Download the installer for your OS from **https://code.visualstudio.com/**.
2. Run it:
   - **Windows** — run the `.exe`, accept the defaults; make sure **"Add to PATH"** stays checked in the setup wizard so the `code` command works in a terminal.
   - **macOS** — open the `.zip`, drag `Visual Studio Code.app` into **Applications**, then open VS Code and run **Shell Command: Install 'code' command in PATH** from the Command Palette (`Cmd+Shift+P`).
   - **Linux** — install the `.deb`/`.rpm` package, or via your package manager (`sudo snap install code --classic`).
3. **Restart your terminal.**
4. **Confirm it worked:**
   ```bash
   code --version
   ```
   ✅ Should print a version number and a commit hash on the next lines. If
   `code` isn't recognized, re-run the installer and make sure "Add to PATH"
   was checked, or follow the macOS step above.

### 7.4 Install the recommended VS Code extensions

These extensions give you inline test-running buttons, spell-checked YAML,
and Excel previews — without them the project still works, but day-to-day
editing is much harder.

**Easiest way — one command, installs all 5 at once:**

```bash
code --install-extension ms-playwright.playwright
code --install-extension dbaeumer.vscode-eslint
code --install-extension esbenp.prettier-vscode
code --install-extension redhat.vscode-yaml
code --install-extension grapecity.gc-excelviewer
```

Run each line one at a time (or paste all 5 — they run one after another).
Each should print `Installing extensions...` then
`Extension '...' was successfully installed.`

**What each one does:**

| Extension | Id | Why you need it |
|---|---|---|
| Playwright Test for VSCode | `ms-playwright.playwright` | Run/debug individual tests from the editor gutter, pick locators visually |
| ESLint | `dbaeumer.vscode-eslint` | Surfaces lint errors inline (matches `npm run lint` / the pre-commit hook) |
| Prettier - Code formatter | `esbenp.prettier-vscode` | Auto-formats on save, matching this repo's `prettier` config |
| YAML | `redhat.vscode-yaml` | Syntax highlighting/validation for the YAML test data under `src/testdata/yaml/` |
| Excel Viewer | `grapecity.gc-excelviewer` | Preview/edit `.xlsx` test data (`src/testdata/excel/`) without leaving VS Code |

**Confirm it worked:**

```bash
code --list-extensions
```

✅ You should see all 5 ids listed:
`ms-playwright.playwright`, `dbaeumer.vscode-eslint`,
`esbenp.prettier-vscode`, `redhat.vscode-yaml`, `grapecity.gc-excelviewer`.

(Alternative, no terminal: open VS Code → Extensions view
`Ctrl+Shift+X` / `Cmd+Shift+X` → search each name above → click **Install** →
it should say "Installed" under the name.)

### 7.5 Clone the repository

"Cloning" means downloading a copy of the project's code and history onto
your machine.

1. Open a terminal.
2. Pick (or create) a folder where your projects live, then move into it, e.g.:
   ```bash
   cd C:\Automation
   ```
3. Clone the repository:
   ```bash
   git clone https://github.com/testhub-sa/testhub-salesforce-automation-accelerator.git
   ```
4. Move into the new project folder it just created:
   ```bash
   cd testhub-salesforce-automation-accelerator
   ```
5. Open the whole folder in VS Code:
   ```bash
   code .
   ```
   (the `.` means "this folder" — don't leave it out)

**Confirm it worked:** VS Code should open a window with a file tree on the
left showing `src/`, `tests/`, `package.json`, `README.md`, etc. — the same
list you see in [Section 2 — Project Structure](#2-project-structure).

### 7.6 Install project dependencies

From here on, run commands from VS Code's **built-in terminal** so you're
always in the right folder: menu **Terminal → New Terminal** (or
`` Ctrl+` ``).

Run:

```bash
npm run setup
```

This is shorthand for two things happening automatically, one after the
other:
```bash
npm install              # downloads every package the project needs (Playwright, exceljs, js-yaml, winston, ortoni-report, ESLint, Prettier, ...)
npx playwright install   # downloads the Chromium, Firefox, and WebKit browsers Playwright drives
```

This step takes a few minutes and prints a lot of text — that's normal. Let
it finish completely (you'll get your command prompt `$`/`>` back).

**Confirm it worked:**
- A new `node_modules` folder now exists in the project (you'll see it appear
  in VS Code's file tree on the left).
- Run:
  ```bash
  npx playwright --version
  ```
  ✅ Should print something like `Version 1.4x.x` — if instead you get an
  error, re-run `npm run setup` and read the error text near the top of the
  output (it usually names the missing/failing package).

On a fresh **Linux** machine (including most CI runners) that's missing
OS-level browser dependencies, also run:

```bash
npx playwright install-deps
```

### 7.7 Set up environment variables

Tests never hardcode secrets — every credential and environment-specific URL
is read from `process.env`, populated from a `.env.<env>` file at runtime
(`playwright.config.ts` loads whichever one matches the active `ENV`). You'll
need at least one of these files before you can run a real test.

**1. Copy the template** — at minimum, create `.env.dev`:

```bash
# Windows (PowerShell)
Copy-Item .env.example .env.dev
# macOS/Linux
cp .env.example .env.dev

# repeat for .env.qa / .env.uat / .env.preprod as needed
```

**Confirm it worked:** a new file named `.env.dev` appears in the project
root (VS Code's file tree). These `.env.*` files are gitignored (except the
`.env.example` template) — **never commit real credentials.**

**2. Open `.env.dev` in VS Code** and fill in the real values (ask whoever
owns the Salesforce org/CI credentials for these if you don't have them):

| Variable | Used for | Required? |
|---|---|---|
| `BASE_URL` | Target Salesforce org URL (e.g. `https://your-org.my.salesforce.com`) | Yes |
| `SF_LOGIN_URL` | Login page URL — only needed for sandboxes (defaults to `https://login.salesforce.com`; sandboxes typically use `https://test.salesforce.com`) | No (has a default) |
| `ADMIN_USERNAME` / `ADMIN_PASSWORD` | `Admin` persona credentials, referenced from `credentials.yaml` | Yes, if any test logs in as `Admin` |
| `STANDARD_USERNAME` / `STANDARD_PASSWORD` | `Educator`/standard persona credentials | Yes, if any test logs in as that persona |
| `MANAGER_USERNAME` / `MANAGER_PASSWORD` | `manager` persona credentials | Yes, if any test logs in as `manager` |
| `READONLY_USERNAME` / `READONLY_PASSWORD` | `readonly` persona credentials | Yes, if any test logs in as `readonly` |

Save the file (`Ctrl+S` / `Cmd+S`) when done.

Adding a new persona/role later is a **data change, not a code change**: add
its `${VAR}` placeholders to `src/testdata/yaml/credentials.yaml` and the
matching real values to your `.env.<env>` file(s).

**3. (Optional) Select the active environment by hand.** Day to day you don't
need to do this — the `npm run test:<env>*` scripts (step 7.9) set `ENV` for
you automatically. Only set it manually if you're calling
`npx playwright test` directly instead of one of those scripts:

```bash
# Windows PowerShell
$env:ENV = "qa"; npx playwright test
# macOS/Linux
ENV=qa npx playwright test
```

### 7.8 Verify the whole installation with one real test

This is the final check that every step above worked together.

```bash
npm run test:dev:headed -- --grep "TC_SF_Login_001"
```

✅ **Expected result:** a visible Chromium browser window opens, navigates to
the `BASE_URL` org, logs in, and the terminal reports the test as **passed**
(e.g. `1 passed`).

❌ If it doesn't — don't guess, check [Section 8 — Common Issues](#8-common-issues)
first; it lists the exact error messages you're likely to hit and the fix for
each.

---

You're fully set up once step 7.8 passes. Everything below is day-to-day
usage, not one-time setup.

### 7.9 Running tests day to day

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

### 7.10 Tag-based selection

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
| A "New" record modal doesn't open / "New" button not found | Locators you add in your own page object are best-effort selectors — inspect your org's list-view "New" button and adjust the locator if your Lightning theme/layout differs |
| `Key "..." not found in <file>` | Test title and data-file key don't match exactly — copy `testInfo.title` from the report and paste it as the key |
| `Unsupported ENV "prod"` | Only `dev`/`qa`/`uat`/`preprod` are valid — set `ENV` accordingly |
| Passes locally, fails in CI | CI's IP isn't Trusted in Salesforce, triggering MFA — add it under **Setup → Security → Network Access**, or disable MFA for the CI test user |
