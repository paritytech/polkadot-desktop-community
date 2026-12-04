import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

type Declaration = {
  name: string;
  value: string;
};

type Block = {
  selector: string;
  declarations: Declaration[];
};

const RAMP_STEPS = ['50', '100', '150', '200', '300', '400', '500', '600', '700', '800', '850', '900', '950'];
const TINT_HUES = { tokyo: 'ruby', lisbon: 'topaz', malta: 'emerald' };

const TOKEN_PREFIXES = ['--ds-fg-', '--ds-bg-', '--ds-stroke-', '--ds-focus-', '--ds-shadow-', '--ds-avatar-', '--ds-gradient-'];

const BERLIN_DAY = ':root';
const LIGHT_PALETTES = [
  ":root:not(.dark)[data-theme='tokyo']",
  ":root:not(.dark)[data-theme='lisbon']",
  ":root:not(.dark)[data-theme='malta']",
];
const BERLIN_NIGHT = ":root.dark, [data-ds-theme='berlin-night']";
const THEMES = [BERLIN_DAY, ...LIGHT_PALETTES, BERLIN_NIGHT];

const UTILITY_TOKENS = [
  'fg-primary',
  'fg-secondary',
  'fg-tertiary',
  'fg-disabled',
  'fg-primary-inverted',
  'fg-error',
  'fg-success',
  'fg-warning',
  'bg-surface-main',
  'bg-surface-container',
  'bg-surface-nested',
  'bg-action-primary',
  'bg-action-tertiary',
  'bg-action-disabled',
  'stroke-primary',
];

const css = readFileSync(new URL('designSystem.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

function parseBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  let cursor = 0;

  while (cursor < text.length) {
    const open = text.indexOf('{', cursor);
    if (open === -1) break;
    const close = text.indexOf('}', open);
    if (close === -1) throw new Error('designSystem.css has a block that never closes');

    const selector = text.slice(cursor, open).trim().replace(/\s+/g, ' ');
    const declarations = text
      .slice(open + 1, close)
      .split(';')
      .map(line => line.trim())
      .filter(line => line.length > 0)
      .map(line => {
        const colon = line.indexOf(':');

        return { name: line.slice(0, colon).trim(), value: line.slice(colon + 1).trim() };
      });

    blocks.push({ selector, declarations });
    cursor = close + 1;
  }

  return blocks;
}

const blocks = parseBlocks(css);

function findBlock(selector: string): Block {
  const block = blocks.find(candidate => candidate.selector === selector);
  if (!block) throw new Error(`designSystem.css has no block with the selector ${selector}`);

  return block;
}

function isToken(name: string): boolean {
  return TOKEN_PREFIXES.some(prefix => name.startsWith(prefix));
}

function tokensOf(selector: string): Declaration[] {
  return findBlock(selector).declarations.filter(declaration => isToken(declaration.name));
}

function referencedNames(value: string): string[] {
  return [...value.matchAll(/var\((--ds-[a-z0-9-]+)\)/g)].map(match => match[1] ?? '');
}

function declaredNames(selector: string): Set<string> {
  return new Set(findBlock(selector).declarations.map(declaration => declaration.name));
}

describe('designSystem.css', () => {
  it('declares the 85 design-system tokens for Berlin Day', () => {
    expect(tokensOf(BERLIN_DAY)).toHaveLength(85);
  });

  it('declares the same tokens for every theme', () => {
    const berlinDay = tokensOf(BERLIN_DAY).map(token => token.name);

    for (const selector of [...LIGHT_PALETTES, BERLIN_NIGHT]) {
      expect(tokensOf(selector).map(token => token.name)).toEqual(berlinDay);
    }
  });

  it('draws every token from a primitive', () => {
    for (const selector of THEMES) {
      for (const token of tokensOf(selector)) {
        const reference = token.value.match(/^var\((--ds-[a-z0-9-]+)\)$/);

        expect(reference, `${selector} ${token.name}`).not.toBeNull();
        expect(isToken(reference?.[1] ?? ''), `${selector} ${token.name} points at a token`).toBe(false);
      }
    }
  });

  it('reads Berlin Night through a zinc ramp', () => {
    const berlinNight = findBlock(BERLIN_NIGHT).declarations;

    for (const step of RAMP_STEPS) {
      expect(berlinNight).toContainEqual({ name: `--ds-ramp-${step}`, value: `var(--ds-zinc-${step})` });
    }
  });

  it('sends every Berlin Night zinc step through the ramp', () => {
    for (const token of tokensOf(BERLIN_NIGHT)) {
      expect(token.value, token.name).not.toContain('var(--ds-zinc-');
    }
  });

  it('keeps the ramp out of the light themes', () => {
    const declared = declaredNames(BERLIN_DAY);

    for (const selector of [BERLIN_DAY, ...LIGHT_PALETTES]) {
      for (const token of tokensOf(selector)) {
        for (const name of referencedNames(token.value)) {
          expect(declared.has(name), `${selector} ${token.name} names ${name}`).toBe(true);
        }
      }
    }
  });

  it('builds each dark tint by swapping the ramp for its hue', () => {
    for (const [palette, hue] of Object.entries(TINT_HUES)) {
      const expected = RAMP_STEPS.map(step => {
        if (step === '150')
          return { name: '--ds-ramp-150', value: `color-mix(in oklab, var(--ds-${hue}-100), var(--ds-${hue}-200))` };
        if (step === '850')
          return { name: '--ds-ramp-850', value: `color-mix(in oklab, var(--ds-${hue}-800), var(--ds-${hue}-900))` };

        return { name: `--ds-ramp-${step}`, value: `var(--ds-${hue}-${step})` };
      });

      expect(findBlock(`:root.dark[data-theme='${palette}']`).declarations).toEqual(expected);
    }
  });

  it('references only properties it declares', () => {
    const declared = new Set(blocks.flatMap(block => block.declarations.map(declaration => declaration.name)));

    for (const name of referencedNames(css)) {
      expect(declared.has(name), name).toBe(true);
    }
  });

  it('keeps the Tailwind utilities its consumers draw with', () => {
    expect(findBlock('@theme inline').declarations).toEqual(
      UTILITY_TOKENS.map(token => ({ name: `--color-ds-${token}`, value: `var(--ds-${token})` })),
    );
  });
});
