import type { Scope } from '../core/scope';

// The progress page sends an empty #table-0, then replaces its contents with
// the server-rendered board. Keep the native request and its error output intact.
export function trackRankingLoad(scope: Scope, main: HTMLElement) {
  let loading: HTMLDivElement | undefined;
  let retryTimer: number | undefined;
  let settled = false;

  const clear = () => {
    if (retryTimer !== undefined) window.clearTimeout(retryTimer);
    loading?.remove();
    retryTimer = undefined;
    loading = undefined;
  };
  scope.defer(() => {
    clear();
    main.classList.remove('asterveil-ranking-presented');
  });

  return (hasBoard: boolean) => {
    if (settled) return;
    const slot = main.querySelector<HTMLElement>(':scope > #table-0');
    if (!slot && !loading) return;
    if (
      hasBoard ||
      !slot ||
      (loading && loading.parentElement !== slot) ||
      Array.from(slot.childNodes).some(
        (node) =>
          node !== loading &&
          (node instanceof Element || (node.nodeType === 3 && node.textContent?.trim())),
      )
    ) {
      clear();
      settled = true;
      main.classList.add('asterveil-ranking-presented');
      return;
    }
    if (loading) return;
    loading = document.createElement('div');
    loading.className = 'asterveil-ranking-loading';
    const status = document.createElement('span');
    status.setAttribute('role', 'status');
    status.textContent = '正在加载榜单…';
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'ui small button';
    retry.textContent = '重新加载';
    retry.hidden = true;
    retry.addEventListener('click', () => location.reload(), { signal: scope.signal });
    loading.append(status, retry);
    slot.append(loading);
    // A failed native request leaves the slot untouched. Offer recovery without
    // abandoning a slow request or issuing a second one automatically.
    retryTimer = window.setTimeout(() => {
      retry.hidden = false;
    }, 10000);
  };
}
