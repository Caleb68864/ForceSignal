import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

describe('warmAppModules coverage', () => {
  it('warms every module imported lazily by main.tsx', async () => {
    const mainSource = await readFile(new URL('../main.tsx', import.meta.url), 'utf8');
    const warmSource = await readFile(new URL('./warmApp.ts', import.meta.url), 'utf8');
    const lazyImports = [...mainSource.matchAll(/lazy\s*\(\s*\(\s*\)\s*=>\s*import\(['"]([^'"]+)['"]\)/g)]
      .map((match) => match[1]);

    expect(lazyImports.length, 'main.tsx should contain lazy imports').toBeGreaterThan(0);
    for (const specifier of lazyImports) {
      expect(warmSource).toContain(specifier);
    }
  });
});
