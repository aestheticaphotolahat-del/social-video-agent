import {describe, expect, it} from 'vitest';
import {
  STYLE_PACKS,
  entranceTransform,
  stylePack,
  textTransform,
  type StylePack,
} from '../stylePacks';

// RED: fields not in StylePack yet — construct packs through a cast so the
// suite exercises the future shape without touching the current type.
const withOverrides = (overrides: Record<string, unknown>): StylePack =>
  ({...stylePack('editorial'), ...overrides}) as unknown as StylePack; // RED: field not in StylePack yet

const REQUIRED_KEYS = [
  'radius', 'card', 'border', 'weight', 'entrance', 'uppercase', 'letterSpacing',
  'fontFamilyOverride', 'sizeScale', 'lineHeight', 'italic', 'caseMode', 'shadow',
  'glow', 'gradient', 'opacity', 'borderWidth', 'cardPosition', 'marginPct',
  'maxWidthPct', 'align', 'motionScale', 'entranceDistance', 'entranceAxis',
  'springDamping', 'accentShape', 'iconStyle', 'cornerStyle', 'wordAnim',
];

describe('StylePack schema', () => {
  it('exposes at least 24 own keys on the editorial pack', () => {
    expect(Object.keys(stylePack('editorial')).length).toBeGreaterThanOrEqual(24);
  });

  it('declares every required field', () => {
    const pack = stylePack('editorial') as unknown as Record<string, unknown>;
    for (const key of REQUIRED_KEYS) {
      expect(pack, `missing field: ${key}`).toHaveProperty(key);
    }
    expect(REQUIRED_KEYS).toHaveLength(29);
  });

  it('lets uppercase win over caseMode', () => {
    const pack = withOverrides({uppercase: true, caseMode: 'as-is'});
    expect(textTransform(pack)).toBe('uppercase');
    expect(textTransform(withOverrides({uppercase: false, caseMode: 'title'}))).toBe('capitalize');
    expect(textTransform(withOverrides({uppercase: false, caseMode: 'as-is'}))).toBe('none');
  });

  it('allows lineHeight to stay undefined (legacy layout must not shift)', () => {
    expect('lineHeight' in stylePack('editorial')).toBe(true);
    const pack = withOverrides({lineHeight: undefined});
    expect(pack.lineHeight).toBeUndefined();
  });
});

describe('entranceTransform goldens (legacy parity)', () => {
  it('keeps the editorial rise string', () => {
    expect(entranceTransform(stylePack('editorial'), 0)).toBe('translateY(32px)');
    expect(entranceTransform(stylePack('editorial'), 0.5)).toBe('translateY(16px)');
    expect(entranceTransform(stylePack('editorial'), 1)).toBe('translateY(0px)');
  });

  it('keeps the bold-social pop string', () => {
    expect(entranceTransform(stylePack('bold-social'), 0)).toBe('scale(0.7)');
    expect(entranceTransform(stylePack('bold-social'), 1)).toBe('scale(1)');
  });

  it('keeps the tech-minimal slide string', () => {
    expect(entranceTransform(stylePack('tech-minimal'), 0)).toBe('translateX(-80px)');
    expect(entranceTransform(stylePack('tech-minimal'), 1)).toBe('translateX(0px)');
  });
});

describe('stylePack resolver', () => {
  it('maps editorial_clean to editorial', () => {
    expect(stylePack('editorial_clean')).toEqual(stylePack('editorial'));
  });

  it('falls back to editorial for unknown names', () => {
    expect(stylePack('nope')).toEqual(stylePack('editorial'));
  });

  it('falls back to editorial for undefined', () => {
    expect(stylePack(undefined)).toEqual(stylePack('editorial'));
  });
});

describe('entranceTransform new members', () => {
  it('supports the scale entrance', () => {
    const pack = withOverrides({entrance: 'scale'});
    expect(entranceTransform(pack, 0)).toBe('scale(0.85)');
  });

  it('supports the none entrance', () => {
    const pack = withOverrides({entrance: 'none'});
    expect(entranceTransform(pack, 0)).toBe('none');
  });

  it('honours motionScale 0 on rise', () => {
    const pack = withOverrides({entrance: 'rise', motionScale: 0});
    expect(entranceTransform(pack, 0)).toBe('translateY(0px)');
  });

  it('honours entranceAxis x on rise', () => {
    const pack = withOverrides({entrance: 'rise', entranceAxis: 'x'});
    expect(entranceTransform(pack, 0)).toMatch(/^translateX\(/);
  });
});

describe('registry wiring', () => {
  it('resolves editorial from the JSON registry, not the fallback', () => {
    // PROOF OF WIRING: the JSON is now the source. Mutating the exported map
    // must change what stylePack returns.
    const original = STYLE_PACKS.editorial;
    try {
      STYLE_PACKS.editorial = {...original, radius: 999};
      expect(stylePack('editorial').radius).toBe(999);
    } finally {
      STYLE_PACKS.editorial = original;
    }
    expect(stylePack('editorial').radius).toBe(18);
  });

  it('still falls back to editorial for an unknown name', () => {
    expect(stylePack('not-a-pack').radius).toBe(18);
  });
});
