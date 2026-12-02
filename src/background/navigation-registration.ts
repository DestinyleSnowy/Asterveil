import { browser } from 'wxt/browser';
import type { Settings } from '../shared/settings';
import { contentMatches } from '../site/target';

// A fast destination can paint before storage or the edition check answers.
// Persist the opt-in so Chrome runs it synchronously on the next document.
export function createNavigationRegistration() {
  const id = 'asterveil-navigation-progress';
  let enabled: boolean | undefined;
  let queue = Promise.resolve();
  return (settings: Settings) => {
    const requested = settings.enabled && settings.modules['navigation-progress'];
    const update = queue.then(async () => {
      if (enabled === undefined)
        enabled = (await browser.scripting.getRegisteredContentScripts({ ids: [id] })).length > 0;
      if (enabled === requested) return;
      if (requested)
        await browser.scripting.registerContentScripts([
          {
            id,
            matches: contentMatches,
            js: ['navigation-start.js'],
            runAt: 'document_start',
          },
        ]);
      else await browser.scripting.unregisterContentScripts({ ids: [id] });
      enabled = requested;
    });
    queue = update.catch(() => {
      enabled = undefined;
    });
    return update;
  };
}
