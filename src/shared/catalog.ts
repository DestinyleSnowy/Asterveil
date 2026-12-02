import { editorName, pdfEnabled } from './edition';

// Metadata is safe to import in the popup, worker, and content script.
export const moduleCatalog = [
  {
    id: 'homework',
    title: editorName,
    description: pdfEnabled
      ? '在线作答、导出图片和 PDF、提交 PDF，以及折叠已提交作业。'
      : '在线作答、导出和提交图片，以及折叠已提交作业。',
    defaultEnabled: true,
  },
  {
    id: 'problem-copy',
    title: '复制题面',
    description: '',
    defaultEnabled: true,
  },
  {
    id: 'ui-polish',
    title: '界面微调',
    description: '调整导航、面板和表格的配色与间距。',
    defaultEnabled: true,
  },
  {
    id: 'navigation-progress',
    title: '加载进度条',
    description: '保留当前画面，等目标页就绪后切换。按 Esc 可提前显示目标页。',
    defaultEnabled: true,
  },
  {
    id: 'home-layout',
    title: '自定义首页',
    description: '在“首页布局”中选择板块、调整左右栏与排列顺序。',
    defaultEnabled: true,
  },
  {
    id: 'user-names',
    title: 'Better Names',
    description: '根据 Better Names 数据库显示姓名，悬停可查看原用户名。',
    defaultEnabled: true,
  },
  {
    id: 'local-avatars',
    title: '头像替换',
    description: '',
    defaultEnabled: true,
  },
] as const;

export type ModuleId = (typeof moduleCatalog)[number]['id'];

export function isModuleId(value: unknown): value is ModuleId {
  return moduleCatalog.some((module) => module.id === value);
}
