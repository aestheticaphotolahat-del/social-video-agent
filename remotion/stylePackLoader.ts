import type {StylePack} from './stylePacks';

export const PACK_SCHEMA_VERSION = 1;

type PackInput = Record<string, unknown>;

const NUMERIC: Record<string, [number, number]> = {
  radius: [0, 200], weight: [100, 900], letterSpacing: [-5, 20],
  sizeScale: [0.5, 2], lineHeight: [0.8, 2], opacity: [0, 1],
  borderWidth: [0, 40], marginPct: [0, 45], maxWidthPct: [20, 100],
  motionScale: [0, 3], entranceDistance: [0, 400], springDamping: [4, 60],
};

const ENUMS: Record<string, readonly string[]> = {
  border: ['left', 'top', 'none'],
  entrance: ['rise', 'pop', 'slide', 'scale', 'none'],
  cardPosition: ['over', 'below', 'side'],
  shadow: ['none', 'soft', 'medium', 'hard'],
  glow: ['none', 'accent', 'dark'],
  gradient: ['none', 'vertical', 'diagonal'],
  align: ['left', 'center', 'right'],
  accentShape: ['square', 'rounded', 'pill', 'none'],
  iconStyle: ['filled', 'outline', 'duotone', 'none'],
  cornerStyle: ['square', 'soft', 'round', 'cut'],
  wordAnim: ['pop', 'box', 'slide', 'none'],
  entranceAxis: ['x', 'y'],
  caseMode: ['as-is', 'title'],
};

const BOOLEANS = ['uppercase', 'italic'];

export type ValidationResult =
  | {ok: true; pack: Partial<StylePack>}
  | {ok: false; errors: string[]};

export const validatePack = (name: string, entry: unknown): ValidationResult => {
  if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
    return {ok: false, errors: [`${name}: expected an object`]};
  }
  const raw = entry as PackInput;
  const errors: string[] = [];
  const pack: PackInput = {};

  for (const [field, [min, max]] of Object.entries(NUMERIC)) {
    if (!(field in raw)) continue;
    const value = raw[field];
    // lineHeight is validated in its own block below, where `null` is a valid
    // value meaning "leave the call site's line-height alone". Do not route it
    // through the numeric gate.
    if (field === 'lineHeight' && value === null) continue;
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      errors.push(`${name}.${field}: expected number, got ${typeof value}`);
    } else if (value < min || value > max) {
      errors.push(`${name}.${field}: ${value} outside ${min}..${max}`);
    } else {
      pack[field] = value;
    }
  }

  for (const [field, allowed] of Object.entries(ENUMS)) {
    if (!(field in raw)) continue;
    const value = raw[field];
    if (typeof value !== 'string' || !allowed.includes(value)) {
      errors.push(`${name}.${field}: ${JSON.stringify(value)} is not one of ${allowed.join(', ')}`);
    } else {
      pack[field] = value;
    }
  }

  for (const field of BOOLEANS) {
    if (!(field in raw)) continue;
    const value = raw[field];
    if (typeof value !== 'boolean') {
      errors.push(`${name}.${field}: expected boolean, got ${typeof value}`);
    } else {
      pack[field] = value;
    }
  }

  if ('card' in raw) {
    const value = raw.card;
    if (typeof value !== 'string' || value.length === 0) {
      errors.push(`${name}.card: expected a CSS colour or "accent"`);
    } else {
      pack.card = value;
    }
  }

  if ('fontFamilyOverride' in raw) {
    const value = raw.fontFamilyOverride;
    if (value !== null && (typeof value !== 'string' || value.length === 0)) {
      errors.push(`${name}.fontFamilyOverride: expected string or null`);
    } else {
      pack.fontFamilyOverride = value as string | null;
    }
  }

  if ('lineHeight' in raw) {
    // `null` is valid here: it means "leave the call site's line-height alone".
    const value = raw.lineHeight;
    if (value === null) pack.lineHeight = undefined;
    else if (typeof value === 'number' && Number.isFinite(value)) pack.lineHeight = value;
  }

  const known = new Set([
    ...Object.keys(NUMERIC), ...Object.keys(ENUMS), ...BOOLEANS,
    'card', 'fontFamilyOverride', 'lineHeight',
  ]);
  for (const key of Object.keys(raw)) {
    if (!known.has(key)) {
      console.warn(`[style-packs] ${name}.${key}: unknown field (ignored)`);
    }
  }

  return errors.length
    ? {ok: false, errors: errors.map((e) => `[style-packs] ${e}`)}
    : {ok: true, pack: pack as Partial<StylePack>};
};

export const loadRegistry = (raw: unknown): Record<string, Partial<StylePack>> => {
  if (typeof raw !== 'object' || raw === null) {
    throw new Error('[style-packs] root must be an object');
  }
  const root = raw as PackInput;
  if (root.schemaVersion !== PACK_SCHEMA_VERSION) {
    throw new Error(
      `[style-packs] schemaVersion ${String(root.schemaVersion)} != ${PACK_SCHEMA_VERSION}`,
    );
  }
  const packs = root.packs;
  if (typeof packs !== 'object' || packs === null || Array.isArray(packs)) {
    throw new Error('[style-packs] "packs" must be an object');
  }

  const out: Record<string, Partial<StylePack>> = {};
  const problems: string[] = [];
  for (const [name, entry] of Object.entries(packs as PackInput)) {
    const result = validatePack(name, entry);
    if (result.ok) out[name] = result.pack;
    else problems.push(...result.errors);
  }

  if (problems.length) console.warn('[style-packs] problems:\n' + problems.join('\n'));
  if (Object.keys(out).length === 0) {
    throw new Error('[style-packs] no valid pack; the catalogue would be empty');
  }
  return out;
};
