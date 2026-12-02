import type { Scope } from '../core/scope';

function enhanceLeaveTypes(scope: Scope, select: HTMLSelectElement) {
  const options = Array.from(select.options);
  if (!options.length || options.length > 6) return;
  const group = document.createElement('div');
  group.className = 'asterveil-leave-types';
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', '类型');
  const buttons = options.map((option) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = option.label;
    button.addEventListener(
      'click',
      () => {
        if (select.value === option.value || select.disabled || option.disabled) return;
        select.value = option.value;
        select.dispatchEvent(new Event('change', { bubbles: true }));
      },
      { signal: scope.signal },
    );
    group.append(button);
    return button;
  });
  const sync = () => {
    buttons.forEach((button, index) => {
      const option = options[index];
      if (!option) return;
      button.disabled = select.disabled || option.disabled;
      button.setAttribute('aria-pressed', String(option.selected));
    });
  };
  select.addEventListener('change', sync, { signal: scope.signal });
  select.form?.addEventListener('reset', () => queueMicrotask(sync), { signal: scope.signal });
  const observer = new MutationObserver(sync);
  observer.observe(select, { attributes: true, attributeFilter: ['disabled'], subtree: true });
  sync();
  select.after(group);
  select.classList.add('asterveil-leave-native');
  scope.defer(() => {
    observer.disconnect();
    group.remove();
    select.classList.remove('asterveil-leave-native');
  });
}

export function enhanceLeaveSeat(scope: Scope) {
  const main = document.querySelector('.ui.main.container');
  const select = main?.querySelector<HTMLSelectElement>('form select[name="leave_type"]');
  if (select) enhanceLeaveTypes(scope, select);

  const table = main?.querySelector<HTMLTableElement>('table.leave_seat');
  if (!table) return;
  const scroll = document.createElement('div');
  scroll.className = 'asterveil-leave-records';
  scroll.setAttribute('role', 'region');
  scroll.setAttribute('aria-label', '离座记录');
  const hadUnstackable = table.classList.contains('unstackable');
  table.classList.add('unstackable');
  table.before(scroll);
  scroll.append(table);
  scope.defer(() => {
    if (table.parentElement === scroll) scroll.replaceWith(table);
    else scroll.remove();
    if (!hadUnstackable) table.classList.remove('unstackable');
  });
}
