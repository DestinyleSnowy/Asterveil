import { Scope } from '../core/scope';
import { appearancePage } from './appearance';
import css from './navigation-progress.css?inline';

// The document-start script and live settings share this extension's isolated world.
export function setNavigationProgress(enabled: boolean, siteReady = false) {
  const world = globalThis as typeof globalThis & {
    asterveilNavigation?: { scope: Scope; ready: PromiseWithResolvers<void> };
  };
  if (!enabled) {
    world.asterveilNavigation?.scope.dispose();
    delete world.asterveilNavigation;
    return;
  }
  if (world.asterveilNavigation) {
    if (siteReady) world.asterveilNavigation.ready.resolve();
    return;
  }
  const scope = new Scope();
  const ready = Promise.withResolvers<void>();
  world.asterveilNavigation = { scope, ready };
  if (siteReady) ready.resolve();
  if (document.documentElement) return mountNavigationProgress(scope, ready.promise);
  const observer = new MutationObserver(() => {
    if (!document.documentElement) return;
    observer.disconnect();
    mountNavigationProgress(scope, ready.promise);
  });
  observer.observe(document, { childList: true });
  scope.defer(() => observer.disconnect());
}

// Let the browser navigate once, keeping its outgoing frame above the live
// destination while load (and, on progress pages, the native board request) finish.
function mountNavigationProgress(scope: Scope, siteReady: Promise<void>) {
  const root = document.documentElement;
  const style = document.createElement('style');
  style.textContent = css;
  root.append(style);
  const bar = document.createElement('div');
  bar.id = 'asterveil-navigation-progress';
  bar.setAttribute('role', 'progressbar');
  bar.setAttribute('aria-label', '正在加载页面');
  let phase: Scope | undefined;
  const stop = () => {
    phase?.dispose();
    phase = undefined;
  };
  const start = (timeoutMs: number) => {
    stop();
    const current = new Scope();
    phase = current;
    root.append(bar);
    // Downloads without a download attribute and failed requests can leave the
    // document in place without a load event. Always hand control back.
    const timeout = window.setTimeout(stop, timeoutMs);
    current.defer(() => {
      clearTimeout(timeout);
      bar.remove();
      root.removeAttribute('data-asterveil-arriving');
      root.style.removeProperty('--av-navigation-delay');
    });
    return current;
  };

  let holding: ViewTransition | null = null;
  const arrive = (transition: ViewTransition | null) => {
    if (transition && transition === holding) return;
    const current = start(60000);
    if (transition) {
      holding = transition;
      root.setAttribute('data-asterveil-arriving', '');
      root.style.setProperty('--av-navigation-delay', `-${Math.min(performance.now(), 9000)}ms`);
      current.defer(() => {
        holding = null;
        transition.skipTransition();
      });
      window.addEventListener(
        'keydown',
        (event) => {
          if (event.key === 'Escape') stop();
        },
        { signal: current.signal },
      );
    }
    const afterLoad = () => {
      const main = document.querySelector('.ui.main.container');
      if (!main || appearancePage(new URL(location.href)) !== 'account-rankings') {
        stop();
        return;
      }
      const slots = Array.from(main.querySelectorAll(':scope > div[id^="table-"]')).filter((slot) =>
        /^table-\d+$/.test(slot.id),
      );
      if (!slots.length) return stop();
      const check = () => {
        // With polishing enabled, wait for the filters and toolbar to take
        // their final positions as well as for the HTML response itself.
        const polished = root.dataset.asterveilPage === 'account-rankings';
        if (polished && !main.classList.contains('asterveil-ranking-presented')) return;
        if (
          slots.every(
            (slot) =>
              (polished && slots.length === 1 && slot.id === 'table-0') ||
              !slot.isConnected ||
              slot.childElementCount > 0 ||
              slot.textContent.trim() !== '',
          )
        )
          stop();
      };
      const observer = new MutationObserver(check);
      observer.observe(main, { attributes: true, attributeFilter: ['class'] });
      for (const slot of slots) observer.observe(slot, { childList: true });
      current.defer(() => observer.disconnect());
      // The site's jQuery request leaves an empty slot on HTTP or network
      // failure. Reveal its retry UI without cutting off a healthy slow load.
      const resources = new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as PerformanceResourceTiming[]) {
          const url = new URL(entry.name);
          if (
            url.origin === location.origin &&
            /^\/progress\/\w+_table\/html$/.test(url.pathname) &&
            (entry.responseStatus === 0 || entry.responseStatus >= 400)
          ) {
            stop();
            return;
          }
        }
      });
      resources.observe({ type: 'resource', buffered: true });
      current.defer(() => resources.disconnect());
      check();
    };
    void siteReady.then(() => {
      if (current.signal.aborted) return;
      if (document.readyState === 'complete') afterLoad();
      else window.addEventListener('load', afterLoad, { once: true, signal: current.signal });
    });
  };

  const options = { signal: scope.signal };
  window.navigation?.addEventListener(
    'navigate',
    (event) => {
      stop();
      if (
        event.defaultPrevented ||
        event.destination.sameDocument ||
        event.downloadRequest !== null ||
        new URL(event.destination.url).origin !== location.origin
      )
        return;
      const current = start(30000);
      event.signal.addEventListener('abort', stop, { once: true, signal: current.signal });
      // A site handler may turn this navigation into a same-document update.
      window.navigation.addEventListener('navigatesuccess', stop, {
        once: true,
        signal: current.signal,
      });
      window.navigation.addEventListener('navigateerror', stop, {
        once: true,
        signal: current.signal,
      });
    },
    options,
  );
  window.addEventListener('pagereveal', (event) => arrive(event.viewTransition), options);
  window.addEventListener('pagehide', stop, options);
  // A storage read or the edition check can finish after the reveal event.
  const active = document.activeViewTransition;
  arrive(active?.types.has('asterveil-navigation') ? active : null);
  scope.defer(() => {
    stop();
    style.remove();
  });
}
