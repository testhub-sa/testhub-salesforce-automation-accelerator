/**
 * Browser-lifecycle keywords — a re-export barrel over `BrowserActions.ts`'s
 * standalone functions, so browser keywords can be imported from the same
 * `src/keywords/` surface as the generic/page-object keyword factories.
 *
 * Every keyword here is a plain function bound to the shared `browserActions`
 * singleton — call it directly, no lookup/dispatch involved:
 *
 *   import { openBrowser, goToURL, closeBrowser } from '../../src/keywords/browserKeywords';
 *
 *   await openBrowser();
 *   await goToURL(url);
 *   await closeBrowser();
 *
 * See `BrowserActions.ts` for the full doc comment on the shared-session
 * semantics (single implicit "current browser" per worker).
 */
export {
  openBrowser,
  openURL,
  goToURL,
  closeBrowser,
  closeAllBrowsers,
  closeCurrentWindow,
  refreshPage,
  getCurrentUrl,
  getTitle,
  maximizeWindow,
  minimizeWindow,
  getPage,
} from '../utils/BrowserActions';
