// Checks on the classic app script that a bundler cannot do for us.
import { describe, it, expect } from 'vitest';
import * as acorn from 'acorn';
import fs from 'node:fs';
import { concatApp, appFiles } from '../../scripts/classic-app.js';

const code = concatApp();

function topLevelNames(ast) {
  const names = new Set();
  for (const node of ast.body) {
    if (node.type === 'FunctionDeclaration') names.add(node.id.name);
    if (node.type === 'VariableDeclaration') for (const d of node.declarations) if (d.id.type === 'Identifier') names.add(d.id.name);
  }
  return names;
}

describe('app script', () => {
  it('is split into ordered section files', () => {
    expect(appFiles().length).toBeGreaterThan(20);
    expect(appFiles()[0]).toBe('00-core.js');
    expect(appFiles().at(-1)).toBe('22-boot.js');
  });

  const ast = acorn.parse(code, { ecmaVersion: 2022, sourceType: 'script' });
  const names = topLevelNames(ast);

  it('parses as one classic script with no duplicate top-level names', () => {
    const seen = new Map();
    for (const node of ast.body) {
      const ids = node.type === 'FunctionDeclaration' ? [node.id.name]
        : node.type === 'VariableDeclaration' ? node.declarations.filter((d) => d.id.type === 'Identifier').map((d) => d.id.name) : [];
      for (const id of ids) seen.set(id, (seen.get(id) || 0) + 1);
    }
    expect([...seen].filter(([, n]) => n > 1)).toEqual([]);
  });

  it('defines every function that inline event handlers call', () => {
    const builtins = new Set(['if', 'return', 'event', 'this', 'document', 'window', 'setTimeout', 'Number', 'String', 'confirm', 'location', 'closest']);
    const called = new Set();
    for (const m of code.matchAll(/\bon(?:click|change|input|keydown|submit|blur)="([^"]*)"/g)) {
      for (const c of m[1].matchAll(/(?:^|[^.\w$])([A-Za-z_$][\w$]*)\s*\(/g)) called.add(c[1]);
    }
    const missing = [...called].filter((n) => !builtins.has(n) && !names.has(n));
    expect(missing).toEqual([]);
  });

  it('loads nothing from CDNs and never calls the Anthropic API from the browser', () => {
    expect(code).not.toMatch(/cdnjs\.cloudflare\.com|unpkg\.com|jsdelivr/);
    expect(code).not.toMatch(/api\.anthropic\.com|x-api-key|anthropic-dangerous-direct-browser-access/);
    expect(fs.readFileSync('index.html', 'utf8')).not.toMatch(/https?:\/\//);
  });

  it('only seeds an empty workspace', () => {
    expect(code).toMatch(/if\(isEmpty && !storedVersion\)/);
    expect(code).not.toMatch(/storedVersion < DATA_VERSION/);
  });
});
