# Keyword-driven layer

Turns the framework's existing reusable functions into named "keywords",
structured like a Robot Framework `.robot` file's settings section: one
`Library` import (`test`, for automatic page/screenshot wiring) and one
`Resource` import (`keywords`, for every keyword in the framework) — nothing
else to declare, anywhere, ever:

```ts
await keywords.navigateToLogin();
await keywords.login(username, password);
await keywords.createLead(lead);
await keywords.verifyLeadSaved();
```

Nothing here re-implements automation logic — a keyword is just a
differently named reference to a function that already exists (`click`,
`createLead`, ...).

## Steps to write a keyword-driven test

1. **Create the spec file** under `tests/...`, same as any other spec.

2. **Add exactly two imports** at the top — nothing else, ever, no matter how
   many keywords the test uses:
   ```ts
   import { test } from '../../src/keywords/fixtures';
   import * as keywords from '../../src/keywords';
   ```

3. **Write the test**, calling whatever keywords you need as `keywords.xxx(...)`.
   Wrap it in `test.describe` with tags, same convention every other spec in
   this repo follows:
   ```ts
   import { Tags } from '../../src/tags/tags';

   test.describe('Salesforce Lead', { tag: [Tags.REGRESSION, Tags.LEAD] }, () => {
     test('Create New Lead In Salesforce', async () => {
       await keywords.navigateToLogin();
       await keywords.login(username, password);
       await keywords.verifyLoginSuccess();

       await keywords.createLead(lead);
       await keywords.verifyLeadSaved();

       await keywords.logout();
     });
   });
   ```
   Not sure what a keyword is called? Type `keywords.` and let autocomplete
   show every keyword in the framework, with its parameter types and doc
   comment — no need to already know the exact name.

4. **Test data** works exactly like every other spec — pull it from the
   existing YAML/Excel/JSON loaders (`yamlReader`, etc.) the same way
   `createlead.keywords.spec.ts` does; the keyword layer doesn't change
   anything about how test data is loaded.

5. **Run it** the same way as any other spec — `npm run test:dev` (or
   `:qa`/`:uat`/`:preprod`), optionally `-- --headed`, or filter by tag with
   `npm run test:tags -- --env dev --include lead`. Screenshot-on-failure is
   automatic — no `afterEach` to add.

That's the whole workflow. See `tests/salesforce/createlead.keywords.spec.ts`
for a complete worked example.

## Steps to add a new keyword (when the one you need doesn't exist yet)

1. **Write the function** as a normal method on whatever class it belongs on
   — a page object (e.g. add `createAccount` to a new `AccountPage`), or a
   new `ElementUtilActions`-style util. Same as building any page object
   today — locators, `this.click`/`this.fill`/etc., `test.step` for
   composites.

2. **Export a keyword function** right next to that class, calling the method
   through a fresh instance built from `getCurrentPage()` (not `this.page` —
   there's no `this` here, this is a standalone function):
   ```ts
   import { getCurrentPage } from '../../keywords/context';

   function instance(): AccountPage {
     return new AccountPage(getCurrentPage());
   }

   export const createAccount = (account: Partial<SfAccount>) => instance().createAccount(account);
   ```
   (Generic, app-agnostic actions instead go in `genericKeywords.ts`,
   following the same pattern against `GenericActions`.)

3. **Wire it into the Resource file:**
   - New page object (first keyword from this file)? Add one
     `export { ... } from '...'` block to `index.ts`.
   - Existing page object? Nothing to do — that file's keywords are already
     re-exported via its line in `index.ts`, so the new keyword is
     immediately `keywords.createAccount(...)` everywhere, with zero changes
     needed in `index.ts` or any spec.

No central table of logic to keep in sync, no reflection/decorators, no
runtime string lookup — just a function, a one-line export, and (only for a
brand new page object) a one-line re-export.

## How it works

- Each page object (or util) exports its own reusable functions as plain,
  directly-callable keyword functions, right next to the class they wrap
  (see `LoginPage.ts` / `LeadPage.ts`) — or, for app-agnostic/Salesforce-wide
  actions, in `genericKeywords.ts`. Every one of these pulls the page it acts
  on from `context.ts`'s `getCurrentPage()` rather than taking a `page`
  argument, mirroring how Robot Framework keywords act on SeleniumLibrary's
  implicit "current browser" instead of taking a `driver` argument.
- `index.ts` re-exports every keyword module in one place — the single
  `import * as keywords from '../../src/keywords'` a spec needs.
- `fixtures.ts` exports the custom `test`, whose two auto-fixtures
  (`keywordContext`, `autoScreenshotOnFailure`) run before/after every test
  automatically, using Playwright's own `page` fixture — nothing for the
  spec to set up.

## The two imports, RF-style

| RF `.robot` section | This framework | What it's for |
|---|---|---|
| `Library    SeleniumLibrary` | `import { test } from '.../fixtures'` | Cross-cutting behavior every test needs automatically — current-page wiring, screenshot-on-failure. |
| `Resource   LoginKeywords.robot` | `import * as keywords from '../../src/keywords'` | Every keyword, namespaced under `keywords.` — this is `index.ts`, the "Resource file" of the layer. |
| `*** Test Cases ***` | `test('...', async () => { ... })` | Calls keywords: `keywords.login(...)`. |

The one place this can't fully match RF: RF keyword calls are bare
(`Click Element    ${locator}`); here they carry the `keywords.` prefix
(`keywords.clickElement(locator)`), because TypeScript has no equivalent of
"importing a file makes its exports bare words everywhere" — injecting
keywords onto the global object was deliberately avoided since it breaks
traceability to a definition, risks silent name collisions, and defeats
compile-time typo checking. In exchange, typing `keywords.` gets full
autocomplete over every keyword in the framework.

## Pieces

| File | What it holds |
|---|---|
| `index.ts` | The single import surface for keyword-driven specs — the "Resource file". |
| `fixtures.ts` | The custom `test` (+ re-exported `expect`) — the "Library" — with the two auto-fixtures. |
| `context.ts` | The implicit current-page holder (`getCurrentPage`/`setCurrentPage`) every keyword function reads from. |
| `genericKeywords.ts` | Plain functions for the generic, app-agnostic element actions every page object inherits (`clickElement`, `inputText`, `elementShouldBeVisible`, `waitUntilElementIsVisible`, ...), plus `SFReusableActions`' Salesforce-wide actions (App Launcher nav, record Edit/Save/Cancel, field read/write, `logout`). Names follow the Robot Framework SeleniumLibrary vocabulary this codebase's own method docs already reference. |
| `../pages/GenericActions.ts` | A concrete, otherwise-empty `BasePage` subclass — just something instantiable for the generic keywords to bind to (no specific page object needed for click/fill/verify/...). |
| Each page object's own file (e.g. `LeadPage.ts`, `LoginPage.ts`) | Plain exported keyword functions colocated with the class they wrap, for that page's own composite/business methods (`createLead`, `login`, ...). |
| `browserKeywords.ts` | Re-exports `BrowserActions.ts`'s standalone functions (`openBrowser`, `goToURL`, ...) — for specs that want to manage their own browser/page instead of using Playwright's `page` fixture. A separate, manual page-lifecycle model — not part of `fixtures.ts`/`index.ts`, and not needed alongside them. |

## Naming conventions

Keyword names are the camelCase form of the Robot Framework SeleniumLibrary
vocabulary this codebase's own method docs already reference
(`elementShouldBeVisible`, `waitUntilPageContains`, etc.) — JS/TS identifiers
can't contain spaces, so `Click Element` becomes `clickElement`. camelCase
also matches every existing method in this codebase (`click`, `fill`,
`verifyVisible`, ...), so a keyword and the page-object method it wraps read
as the same vocabulary:

- Actions read as imperative verb phrases: `clickElement`, `inputText`, `selectCheckbox`.
- Assertions read `elementShouldBe...` / `...shouldBe...`: `elementShouldBeVisible`, `checkboxShouldBeSelected`.
- Waits read `waitUntil...` / `waitFor...`: `waitUntilElementIsVisible`.
- Business/composite flows keep the plain name of what they do: `createLead`, `loginToSalesforce`.

## A note on name collisions

`index.ts` re-exports everything onto one namespace — the same constraint
Robot Framework has across imported resource files. If two page objects ever
want the same keyword name (e.g. two objects both wanting a `createRecord`),
rename one to be specific (`createLeadRecord` vs `createAccountRecord`)
before adding it to `index.ts`. TypeScript also flags a duplicate re-export
at that point if this is missed.
