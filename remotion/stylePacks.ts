import {loadRegistry} from './stylePackLoader';
import registryJson from './style-packs.json';

/**
 * Visual families for the motion layer. Every pack takes the brand's accent,
 * text colour, background and font from the contract; the pack decides shape,
 * weight, entrance and how cards sit on the picture.
 */
export type Entrance = 'rise' | 'pop' | 'slide' | 'scale' | 'none';
export type CardPosition = 'over' | 'below' | 'side';
export type ShadowLevel = 'none' | 'soft' | 'medium' | 'hard';
export type GlowKind = 'none' | 'accent' | 'dark';
export type GradientKind = 'none' | 'vertical' | 'diagonal';
export type Align = 'left' | 'center' | 'right';
export type AccentShape = 'square' | 'rounded' | 'pill' | 'none';
export type IconStyle = 'filled' | 'outline' | 'duotone' | 'none';
export type CornerStyle = 'square' | 'soft' | 'round' | 'cut';
export type WordAnim = 'pop' | 'box' | 'slide' | 'none';

export type StylePack = {
  // legacy 7 — semantics frozen
  radius: number;
  card: string; // 'accent' sentinel, else a CSS colour
  border: 'left' | 'top' | 'none';
  weight: number;
  entrance: Entrance;
  uppercase: boolean;
  letterSpacing: number;

  // typography
  fontFamilyOverride: string | null;
  sizeScale: number;
  lineHeight: number | undefined; // undefined = leave the call site's literal alone
  italic: boolean;
  caseMode: 'as-is' | 'title';

  // surface
  shadow: ShadowLevel;
  glow: GlowKind;
  gradient: GradientKind;
  opacity: number;
  borderWidth: number; // 0 = use the legacy 12 (left) / 8 (top)

  // placement
  cardPosition: CardPosition;
  marginPct: number;
  maxWidthPct: number;
  align: Align;

  // motion
  motionScale: number;
  entranceDistance: number;
  entranceAxis: 'x' | 'y';
  springDamping: number;

  // identity
  accentShape: AccentShape;
  iconStyle: IconStyle;
  cornerStyle: CornerStyle;
  wordAnim: WordAnim;
};

/** The 22 fields a legacy seven-key pack inherits at resolve time. */
export const LEGACY_DEFAULTS: Omit<
  StylePack,
  'radius' | 'card' | 'border' | 'weight' | 'entrance' | 'uppercase' | 'letterSpacing'
> = {
  fontFamilyOverride: null,
  sizeScale: 1,
  lineHeight: undefined, // MUST be present as a key with value undefined
  italic: false,
  caseMode: 'as-is',
  shadow: 'medium', // HEAD boxShadow is '0 18px 50px rgba(0,0,0,0.28)'
  glow: 'none',
  gradient: 'none',
  opacity: 1,
  borderWidth: 0,
  cardPosition: 'over',
  marginPct: 18, // HEAD uses height * 0.18
  maxWidthPct: 100,
  align: 'center',
  motionScale: 1,
  entranceDistance: 32,
  entranceAxis: 'y',
  springDamping: 20,
  accentShape: 'rounded',
  iconStyle: 'outline',
  cornerStyle: 'soft',
  wordAnim: 'pop',
};

/**
 * Legacy packs stay seven keys on purpose; they are partial until resolved.
 * The annotation is relaxed to `Partial<StylePack>` so the frozen literals do
 * not have to restate the 22 inherited fields.
 */
const LEGACY_PACKS: Record<string, Partial<StylePack>> = {
  editorial: {
    radius: 18,
    card: 'rgba(10, 11, 14, 0.82)',
    border: 'left',
    weight: 800,
    entrance: 'rise',
    uppercase: false,
    letterSpacing: 0,
  },
  'bold-social': {
    radius: 30,
    card: 'accent',
    border: 'none',
    weight: 900,
    entrance: 'pop',
    uppercase: true,
    letterSpacing: 1,
  },
  'tech-minimal': {
    radius: 6,
    card: 'rgba(8, 10, 14, 0.9)',
    border: 'top',
    weight: 600,
    entrance: 'slide',
    uppercase: false,
    letterSpacing: 0.5,
    entranceAxis: 'x', // explicit: the legacy slide travelled on X
  },
};

const LOADED: Record<string, Partial<StylePack>> = (() => {
  try {
    return loadRegistry(registryJson);
  } catch (error) {
    console.warn(`[style-packs] registry unavailable, using built-in packs: ${String(error)}`);
    return LEGACY_PACKS;
  }
})();

export const STYLE_PACKS: Record<string, Partial<StylePack>> = LOADED;

export const withDefaults = (pack: Partial<StylePack>): StylePack =>
  ({...LEGACY_DEFAULTS, ...pack}) as StylePack;

export const stylePack = (name: string | undefined): StylePack => {
  const key = name === 'editorial_clean' || !name ? 'editorial' : name;
  return withDefaults(STYLE_PACKS[key] ?? STYLE_PACKS.editorial ?? LEGACY_PACKS.editorial);
};

type EntranceFn = (pack: StylePack, progress: number) => string;

const axisFn = (pack: StylePack): 'translateX' | 'translateY' =>
  pack.entranceAxis === 'x' ? 'translateX' : 'translateY';
const travel = (pack: StylePack): number => pack.entranceDistance * pack.motionScale;

export const ENTRANCE_TRANSFORMS: Record<Entrance, EntranceFn> = {
  rise: (p, t) => `${axisFn(p)}(${(1 - t) * travel(p)}px)`,
  // The 2.5 factor is load-bearing: 32 * 1 * 2.5 = 80, which reproduces the
  // legacy `translateX(-80px)` slide distance.
  slide: (p, t) => `${axisFn(p)}(${(1 - t) * -(travel(p) * 2.5)}px)`,
  pop: (_p, t) => `scale(${0.7 + 0.3 * t})`,
  scale: (_p, t) => `scale(${0.85 + 0.15 * t})`,
  none: () => 'none',
};

export const entranceTransform = (pack: StylePack, progress: number): string =>
  (ENTRANCE_TRANSFORMS[pack.entrance] ?? ENTRANCE_TRANSFORMS.rise)(pack, progress);

/** The CSS text-transform this pack asks for. `uppercase` wins over `caseMode`. */
export const textTransform = (pack: StylePack): 'uppercase' | 'capitalize' | 'none' =>
  pack.uppercase ? 'uppercase' : pack.caseMode === 'title' ? 'capitalize' : 'none';
