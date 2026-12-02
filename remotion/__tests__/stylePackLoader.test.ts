import {describe, expect, it, vi} from 'vitest';
import registryJson from '../style-packs.json';
import {loadRegistry, validatePack, PACK_SCHEMA_VERSION} from '../stylePackLoader';

describe('shipped registry', () => {
  it('loads exactly three packs', () => {
    const registry = loadRegistry(registryJson);
    expect(Object.keys(registry).sort()).toEqual(['bold-social', 'editorial', 'tech-minimal']);
  });

  it('validates all three packs with no warnings', () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const packs = registryJson.packs as Record<string, unknown>;
      for (const name of ['editorial', 'bold-social', 'tech-minimal']) {
        const result = validatePack(name, packs[name]);
        expect(result.ok, `${name} should be valid`).toBe(true);
      }
      loadRegistry(registryJson);
      expect(spy).not.toHaveBeenCalled();
    } finally {
      spy.mockRestore();
    }
  });
});

describe('schema gate', () => {
  it('throws when schemaVersion is not 1', () => {
    expect(() => loadRegistry({schemaVersion: 2, packs: {a: {}}})).toThrow(/schemaVersion/);
  });

  it('throws when schemaVersion is missing', () => {
    expect(() => loadRegistry({packs: {}})).toThrow(/schemaVersion/);
  });

  it('throws when the root is null', () => {
    expect(() => loadRegistry(null)).toThrow(/root must be an object/);
  });

  it('throws when packs is an array', () => {
    expect(() => loadRegistry({schemaVersion: 1, packs: []})).toThrow(/"packs" must be an object/);
  });

  it('throws when no pack validates', () => {
    expect(() => loadRegistry({schemaVersion: 1, packs: {}})).toThrow(/no valid pack/);
  });

  it('exposes PACK_SCHEMA_VERSION 1', () => {
    expect(PACK_SCHEMA_VERSION).toBe(1);
  });
});

describe('per-pack validation', () => {
  const warnSilently = () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    return spy;
  };

  it('rejects an unknown entrance and lists the allowed values', () => {
    const spy = warnSilently();
    try {
      const result = validatePack('x', {entrance: 'swoosh'});
      expect(result.ok).toBe(false);
      if (result.ok) throw new Error('unreachable');
      const text = result.errors.join('\n');
      expect(text).toContain('swoosh');
      expect(text).toContain('rise, pop, slide, scale, none');
    } finally {
      spy.mockRestore();
    }
  });

  it('rejects a string radius', () => {
    const result = validatePack('x', {radius: '18'});
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error('unreachable');
    expect(result.errors.join('\n')).toContain('expected number');
  });

  it('rejects an out-of-range weight', () => {
    const result = validatePack('x', {weight: 5000});
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error('unreachable');
    expect(result.errors.join('\n')).toContain('outside');
  });

  it('rejects a non-boolean uppercase', () => {
    const result = validatePack('x', {uppercase: 'true'});
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error('unreachable');
    expect(result.errors.join('\n')).toContain('expected boolean');
  });

  it('rejects an empty card colour', () => {
    const result = validatePack('x', {card: ''});
    expect(result.ok).toBe(false);
  });

  it('rejects a non-object entry', () => {
    const result = validatePack('x', 'not an object');
    expect(result.ok).toBe(false);
  });
});

describe('partial recovery', () => {
  it('keeps valid packs and warns instead of throwing', () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const registry = loadRegistry({
        schemaVersion: 1,
        packs: {
          good: {radius: 12},
          bad: {entrance: 'swoosh'},
        },
      });
      expect(Object.keys(registry)).toEqual(['good']);
      expect(spy).toHaveBeenCalled();
    } finally {
      spy.mockRestore();
    }
  });
});

describe('unknown keys', () => {
  it('warns but still accepts the pack', () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const result = validatePack('x', {radiu: 5});
      expect(result.ok).toBe(true);
      const warned = spy.mock.calls.map((call) => String(call[0])).join('\n');
      expect(warned).toContain('unknown field');
    } finally {
      spy.mockRestore();
    }
  });
});

describe('lineHeight', () => {
  it('treats JSON null as undefined', () => {
    const result = validatePack('x', {lineHeight: null});
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error('unreachable');
    expect(result.pack.lineHeight).toBeUndefined();
  });
});
