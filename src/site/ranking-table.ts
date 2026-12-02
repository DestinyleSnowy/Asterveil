import type { Scope } from '../core/scope';

// Keep all original rows connected for the site's live updates and spreadsheet export.
export function sizeRankingColumns(table: HTMLTableElement, count: number) {
  const originalWidth = table.style.getPropertyValue('--av-ranking-width');
  const originalPriority = table.style.getPropertyPriority('--av-ranking-width');
  const originalCount = table.style.getPropertyValue('--av-ranking-other-columns');
  const originalCountPriority = table.style.getPropertyPriority('--av-ranking-other-columns');
  const columns = document.createElement('colgroup');
  let width = 0;
  for (let index = 0; index < count; index++) {
    const column = document.createElement('col');
    const pixels = index === 0 ? 64 : index === 1 ? 200 : 112;
    column.style.width = `${pixels}px`;
    width += pixels;
    columns.append(column);
  }
  table.prepend(columns);
  table.style.setProperty('--av-ranking-width', `${width}px`);
  table.style.setProperty('--av-ranking-other-columns', String(Math.max(1, count - 2)));
  table.classList.add('asterveil-ranking-table');
  const restore = () => {
    columns.remove();
    table.classList.remove('asterveil-ranking-table');
    if (originalWidth)
      table.style.setProperty('--av-ranking-width', originalWidth, originalPriority);
    else table.style.removeProperty('--av-ranking-width');
    if (originalCount)
      table.style.setProperty('--av-ranking-other-columns', originalCount, originalCountPriority);
    else table.style.removeProperty('--av-ranking-other-columns');
  };
  return { columns, count, restore };
}

// A page with several boards shares one native GET form. Keep its original
// location so disabling polish or replacing a board can restore the same node.
export function positionRankingForm(scope: Scope, main: HTMLElement) {
  let moved: { form: HTMLFormElement; marker: Comment } | undefined;
  const restore = () => {
    if (!moved) return;
    moved.marker.replaceWith(moved.form);
    moved = undefined;
  };
  scope.defer(restore);
  return (table: HTMLTableElement | undefined) => {
    const forms = main.querySelectorAll<HTMLFormElement>('form#progress-board-filters');
    const fresh = Array.from(forms).find((form) => form !== moved?.form);
    if (moved && (fresh || !main.contains(moved.marker))) {
      moved.form.remove();
      moved.marker.remove();
      moved = undefined;
    }
    if (!table) return restore();
    const form = fresh ?? moved?.form;
    if (!form || table.previousElementSibling === form) return;
    if (!moved) {
      const marker = document.createComment('asterveil-ranking-form');
      form.before(marker);
      moved = { form, marker };
    }
    table.before(form);
  };
}
