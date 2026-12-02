import type { ModuleDefinition } from '../core/module';
import { appearancePage, matchesAppearancePage } from '../site/appearance';
import { matchesHomeworkPage } from '../site/homework';

export const modules = [
  {
    id: 'homework',
    matches: matchesHomeworkPage,
    load: () => import('./homework').then((module) => module.default),
  },
  {
    id: 'problem-copy',
    configurationKey: (settings) => JSON.stringify(settings.problemCopy),
    matches: (url) => appearancePage(url) === 'problem',
    load: () => import('./problem-copy').then((module) => module.default),
  },
  {
    id: 'ui-polish',
    configurationKey: (settings, url) =>
      appearancePage(url) === 'account-rankings' ? settings.rankingFilterMode : undefined,
    matches: matchesAppearancePage,
    load: () => import('./ui-polish').then((module) => module.default),
  },
  {
    id: 'user-names',
    configurationKey: (settings) => String(settings.userNames.revision),
    matches: () => true,
    load: () => import('./user-names').then((module) => module.default),
  },
  {
    id: 'local-avatars',
    configurationKey: (settings) => settings.avatarStyle,
    matches: () => true,
    load: () => import('./local-avatars').then((module) => module.default),
  },
] satisfies readonly ModuleDefinition[];
