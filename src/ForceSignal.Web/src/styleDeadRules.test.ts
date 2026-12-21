import { describe, expect, it } from 'vitest';

type FileSystem = { readFileSync: (path: URL, encoding: 'utf8') => string };
const builtins = (globalThis as typeof globalThis & {
  process?: { getBuiltinModule?: (name: string) => FileSystem };
}).process?.getBuiltinModule?.('node:fs');

function readSource(path: string): string {
  if (!builtins) throw new Error('node:fs is unavailable in the node test environment');
  return builtins.readFileSync(new URL(path, import.meta.url), 'utf8');
}

const styleCss = readSource('./style.css');
const actionBarCss = readSource('./components/ActionBar.css');
const appHeaderCss = readSource('./components/AppHeader.css');

describe('dead legacy style selectors', () => {
  it('test_01_style_css_has_no_topbar_or_side_selectors', () => {
    expect(styleCss).not.toMatch(/\.topbar\b|(^|[\s,>+~])\.side(\b|-actions)/m);
  });

  it('test_03_battle_over_rules_are_gone', () => {
    expect(styleCss).not.toMatch(/\.battle-over\b/);
  });

  it('test_02_the_live_action_bar_and_header_classes_are_still_styled_somewhere', () => {
    expect(styleCss.includes('.next-step') || actionBarCss.includes('.next-step-guide')).toBe(true);
    expect(appHeaderCss).toContain('.app-header-row');
    expect(appHeaderCss).toMatch(/\.app-header-row\s*\{[^}]*flex-wrap:\s*nowrap/s);
  });
});
