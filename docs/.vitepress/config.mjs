import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import defineVersionedConfig from 'vitepress-versioning-plugin';

const __dirname = dirname(fileURLToPath(import.meta.url));
// The sidebar lives in JSON so that each release tag carries it for `pnpm docs:archive`.
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));
const sidebar = readJson(join(__dirname, 'sidebar.json'));

// vitepress-versioning-plugin 1.3 only builds versioned sidebars for declared
// locales, so a site without locales gets none: build them here instead.
const prefixLinks = (items, version) =>
  items.map((item) => ({
    ...item,
    ...(item.link ? { link: `/${version}${item.link}` } : {}),
    ...(item.items ? { items: prefixLinks(item.items, version) } : {}),
  }));
const versionedSidebarsDir = join(__dirname, 'sidebars', 'versioned');
const versionedSidebars = Object.fromEntries(
  (existsSync(versionedSidebarsDir) ? readdirSync(versionedSidebarsDir) : [])
    .filter((file) => file.endsWith('.json'))
    .map((file) => {
      const version = file.slice(0, -'.json'.length);
      return [`/${version}/`, prefixLinks(readJson(join(versionedSidebarsDir, file)), version)];
    })
);

const config = defineVersionedConfig(
  {
    title: 'ezai-marketplace',
    description:
      'CLI to install AI skills for Codex, Claude Code, Gemini CLI, Copilot, Vibe, and Kimi Code',
    lang: 'en-US',
    base: '/ezai-marketplace/',

    // Fail the build on broken internal links — the VitePress analogue of mkdocs `strict: true`.
    ignoreDeadLinks: false,
    // Drop the `.html` suffix from generated URLs.
    cleanUrls: true,
    // Surface the git commit date on every page (requires full git history in CI: fetch-depth: 0).
    lastUpdated: true,

    head: [
      ['link', { rel: 'icon', href: '/ezai-marketplace/favicon.ico' }],
      ['meta', { name: 'theme-color', content: '#646cff' }],
    ],

    sitemap: {
      hostname: 'https://neuraaak.github.io/ezai-marketplace/',
    },

    // Version-switcher dropdown — the VitePress analogue of mike. latestVersion must equal package.json version.
    versioning: {
      latestVersion: '1.14.1',
      sidebars: false, // built above (versionedSidebars)
    },

    themeConfig: {
      logo: '/logo.svg',

      // Client-side full-text search — no external service, the analogue of Material's search plugin.
      search: {
        provider: 'local',
      },

      nav: [
        { text: 'User guide', link: '/user/' },
        { text: 'Developer setup', link: '/getting-started' },
        { text: 'CLI Reference', link: '/cli/' },
        { text: 'Skills', link: '/skills/' },
        { text: 'Concepts', link: '/concepts/' },
      ],

      // Multi-sidebar object form (keyed by path) — required by vitepress-versioning-plugin;
      // the array form silently disables version-scoped sidebars.
      sidebar: {
        ...versionedSidebars,
        '/': sidebar,
      },

      // Right-hand on-page table of contents.
      outline: {
        level: [2, 3],
        label: 'On this page',
      },

      // "Edit this page on GitHub" link under every page.
      editLink: {
        pattern: 'https://github.com/neuraaak/ezai-marketplace/edit/main/docs/:path',
        text: 'Edit this page on GitHub',
      },

      lastUpdated: {
        text: 'Last updated',
        formatOptions: { dateStyle: 'medium', timeStyle: 'short' },
      },

      docFooter: {
        prev: 'Previous',
        next: 'Next',
      },

      socialLinks: [
        {
          icon: 'github',
          link: 'https://github.com/neuraaak/ezai-marketplace',
        },
      ],

      footer: {
        message: 'Released under the MIT License.',
        copyright: 'Copyright © 2024-present Florian Salort',
      },
    },

    markdown: {
      lineNumbers: true,
    },
  },
  __dirname
);

// The plugin lists versions in folder order (1.10 before 1.2): newest first instead.
const semverKey = (text) =>
  (text.match(/\d+/g) ?? []).map(Number).reduce((key, part) => key * 1000 + part, 0);
const switcher = config.themeConfig.nav.find((item) => Array.isArray(item.items));
switcher?.items.sort((a, b) => semverKey(b.text) - semverKey(a.text));

export default config;
