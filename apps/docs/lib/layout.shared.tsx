import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';
import { uiTranslations } from 'fumadocs-ui/i18n';
import { i18n } from './i18n';
import { vi } from './translations/vi';
import { appName, gitConfig } from './shared';

export const translations = i18n.translations().extend(uiTranslations()).add({ vi });

export function baseOptions(locale: string): BaseLayoutProps {
  return {
    nav: {
      // JSX supported
      title: appName,
    },
    githubUrl: `https://github.com/${gitConfig.user}/${gitConfig.repo}`,
    links: [
      {
        type: 'main',
        text: locale === 'vi' ? 'Tài liệu' : 'Documentation',
        url: `/${locale}/docs`,
      },
    ],
  };
}
