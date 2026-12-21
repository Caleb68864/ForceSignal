import { describe, expect, it } from 'vitest';

type FileSystem = {
  readFileSync: (path: URL, encoding: 'utf8') => string;
  readdirSync: (path: URL, options: { withFileTypes: true }) => Array<{
    name: string;
    isDirectory: () => boolean;
  }>;
};
const builtins = (globalThis as typeof globalThis & {
  process?: { getBuiltinModule?: (name: string) => FileSystem };
}).process?.getBuiltinModule?.('node:fs');

function readSource(path: string): string {
  if (!builtins) throw new Error('node:fs is unavailable in the node test environment');
  return builtins.readFileSync(new URL(path, import.meta.url), 'utf8');
}

function listFiles(path: string, predicate: (name: string) => boolean): string[] {
  if (!builtins) throw new Error('node:fs is unavailable in the node test environment');
  const entries = builtins.readdirSync(new URL(path, import.meta.url), { withFileTypes: true });
  return entries.flatMap((entry) => {
    const child = `${path}/${entry.name}`;
    return entry.isDirectory() ? listFiles(child, predicate) : predicate(entry.name) ? [child] : [];
  });
}

// GroundSetupBoard builds this family from each card's tone value.
// side-a / side-b are built at runtime in StarGruntView (`side-${...}`).
const dynamicPrefixes = ['tone-', 'side-'];
const cssFiles = listFiles('.', (name) => name.endsWith('.css'));
const sourceFiles = listFiles('.', (name) => /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name));
sourceFiles.push('../index.html');
const sources = sourceFiles.map((file) => ({ file, text: readSource(file) }));

function cssClassTokens(css: string): string[] {
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const tokens = new Set<string>();
  for (const match of withoutComments.matchAll(/([^{}]+)\{[^{}]*\}/gs)) {
    const selector = match[1]
      .replace(/url\([^)]*\)/gi, '')
      .replace(/\[[^\]]*\]/g, '')
      .replace(/@keyframes\s+[\w-]+/g, '');
    for (const token of selector.matchAll(/\.([A-Za-z_][\w-]*)/g)) tokens.add(token[1]);
  }
  return [...tokens];
}

function isUsed(token: string): boolean {
  const wholeWord = new RegExp(`\\b${token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
  return sources.some(({ text }) => wholeWord.test(text));
}

function hasDynamicPrefix(token: string): boolean {
  return dynamicPrefixes.some((prefix) => token.startsWith(prefix));
}

describe('CSS class usage', () => {
  it('test_04_every_css_class_token_is_used_by_a_source_file_or_listed_as_dynamic', () => {
    const unused = cssFiles.flatMap((file) =>
      cssClassTokens(readSource(file))
        .filter((token) => !isUsed(token) && !hasDynamicPrefix(token))
        .map((token) => `${token} in ${file}`),
    );
    expect(unused).toEqual([]);
  });

  it('test_05_the_dynamic_prefix_list_has_no_unused_entry', () => {
    const tokens = cssFiles.flatMap((file) => cssClassTokens(readSource(file)));
    expect(dynamicPrefixes.filter((prefix) => !tokens.some((token) => token.startsWith(prefix))).length).toBe(0);
  });
});
