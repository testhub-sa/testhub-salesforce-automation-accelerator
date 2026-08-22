/**
 * The keyword "Resource file" — every keyword function in the framework,
 * re-exported from one place. This is the whole point of this file: import
 * it once, namespaced, and every keyword the framework has is available —
 * nothing to keep in sync as keywords are added, nothing to declare per test:
 *
 *   import * as keywords from '../../src/keywords';
 *
 *   await keywords.navigateToLogin();
 *   await keywords.login(username, password);
 *   await keywords.createLead(lead);
 *
 * Pair with `test` from `./fixtures` (not `@playwright/test`) so the current
 * page every keyword acts on is wired automatically — see `fixtures.ts` and
 * `context.ts`.
 *
 * Adding a new page object's keywords to the framework is a one-line touch
 * here (`export { ... } from '...'`), same as adding a new `Resource` line
 * to a Robot Framework `.robot` file — testers writing tests never touch
 * this file at all.
 */
export * from './genericKeywords';
export {
  navigateToLogin,
  enterUsername,
  enterPassword,
  clickLogin,
  login,
  verifyLoginSuccess,
  verifyLoginError,
  verifyLoggedInUser,
} from '../pages/salesforce/LoginPage';
export {
  navigateToLead,
  openNewLeadForm,
  fillLeadForm,
  saveNewLead,
  createLead,
  verifyLeadSaved,
  getLeadIdFromUrl,
  getLeadFirstName,
  getLeadLastName,
  getLeadCompany,
  getLeadStatus,
  getLeadSnapshot,
} from '../pages/salesforce/LeadPage';
export {
  navigateToDemoLogin,
  enterDemoUsername,
  enterDemoPassword,
  clickDemoLogin,
  demoLogin,
  demoLogout,
  verifyDemoLoginSuccess,
  verifyDemoLoginError,
  verifyDemoLoggedOut,
} from '../pages/demo/DemoLoginPage';
