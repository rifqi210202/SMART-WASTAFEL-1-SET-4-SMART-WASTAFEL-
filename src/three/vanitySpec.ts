export type CountertopFinish = 'nero-marquina' | 'carrara' | 'terrazzo' | 'corian-white';
export type BasinStyle = 'soft-rect-vessel' | 'vessel-oval' | 'undermount';
export type FaucetFinish = 'polished-chrome' | 'matte-black' | 'brushed-brass';
export type MirrorStyle = 'brass-linear-led' | 'framed-black' | 'frameless-led';
export type CameraPresetId = 'hero' | 'front' | 'faucet' | 'plumbing' | 'top';
export type ActiveBasinSelection = 'all' | 0 | 1 | 2 | 3;

export interface VanityConfig {
  countertopFinish: CountertopFinish;
  basinStyle: BasinStyle;
  faucetFinish: FaucetFinish;
  mirrorStyle: MirrorStyle;
  mirrorLedOn: boolean;
  sensorActive: boolean;
  activeBasin: ActiveBasinSelection;
  waterTempC: number; // 18 (cold) to 50 (hot)
  explodedAmount: number; // 0 to 1
}

export interface VanityDimensions {
  /** Total vanity table width in meters (X axis) */
  tableWidth: number;
  /** Total vanity table depth in meters (Z axis) */
  tableDepth: number;
  /** Front left/right corner radius of the countertop & outer curved legs */
  frontCornerRadius: number;
  /** Countertop top surface height from floor in meters (Y axis) */
  counterTopY: number;
  /** Countertop dark marble slab thickness in meters */
  slabThickness: number;
  /** Recessed brushed brass trim strip height below slab */
  brassRevealHeight: number;
  /** Backsplash lip height above countertop */
  backsplashHeight: number;
  /** Upper navy apron fascia height below brass reveal */
  apronHeight: number;
  /** Open leg / bay height from floor to bottom of apron */
  legClearanceHeight: number;
  /** Brass plinth shoe height at bottom of all 4 legs */
  plinthShoeHeight: number;
  /** Panoramic mirror width in meters */
  mirrorWidth: number;
  /** Panoramic mirror height in meters */
  mirrorHeight: number;
  /** Mirror bottom edge Y coordinate */
  mirrorBottomY: number;
  /** Center X positions of the 4 basins */
  basinCentersX: [number, number, number, number];
  /** Center Z position of the basins (relative to table center) */
  basinCenterZ: number;
  /** Center Z position of the 4 automatic sensor faucets */
  faucetCenterZ: number;
}

export const VANITY_DIMENSIONS: VanityDimensions = {
  tableWidth: 2.86,
  tableDepth: 0.58,
  frontCornerRadius: 0.13,
  counterTopY: 0.84,
  slabThickness: 0.056,
  brassRevealHeight: 0.016,
  backsplashHeight: 0.082,
  apronHeight: 0.128,
  legClearanceHeight: 0.64, // 0.64 + 0.128 + 0.016 + 0.056 = 0.840m exact floor grounding
  plinthShoeHeight: 0.04,
  mirrorWidth: 2.58,
  mirrorHeight: 1.02,
  mirrorBottomY: 0.965, // sits ~4.3cm cleanly above backsplash top (0.922m)
  basinCentersX: [-0.96, -0.32, 0.32, 0.96],
  basinCenterZ: 0.04,
  faucetCenterZ: -0.185,
};

export const MOCKUP_REFERENCE_URL = '/assets/aistudio/1797257975736_6004af22.png';

export const DEFAULT_VANITY_CONFIG: VanityConfig = {
  countertopFinish: 'nero-marquina',
  basinStyle: 'soft-rect-vessel',
  faucetFinish: 'polished-chrome',
  mirrorStyle: 'brass-linear-led',
  mirrorLedOn: true,
  sensorActive: false,
  activeBasin: 'all',
  waterTempC: 24,
  explodedAmount: 0,
};

export interface CameraPreset {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const CAMERA_PRESETS: Record<CameraPresetId, CameraPreset> = {
  hero: {
    id: 'hero',
    label: 'Sudut Mockup',
    position: [0.14, 1.48, 4.18],
    target: [0, 0.86, -0.05],
  },
  front: {
    id: 'front',
    label: 'Isometrik',
    position: [2.72, 1.62, 3.65],
    target: [0, 0.84, -0.04],
  },
  faucet: {
    id: 'faucet',
    label: 'Kran Sensor',
    position: [-0.04, 1.12, 0.44],
    target: [-0.32, 0.97, -0.08],
  },
  plumbing: {
    id: 'plumbing',
    label: 'Bawah Meja',
    position: [1.35, 0.48, 1.75],
    target: [0, 0.44, -0.08],
  },
  top: {
    id: 'top',
    label: 'Atas',
    position: [0, 3.45, 1.45],
    target: [0, 0.85, -0.02],
  },
};

export interface ThermalReadout {
  tempC: number;
  normalized: number; // 0 = cold (18°C), 1 = hot (50°C)
  label: 'Dingin' | 'Hangat' | 'Panas';
  /** Lever rotation in radians: +0.62 rad (cold) to -0.62 rad (hot) */
  leverAngleRad: number;
  /** Hex color for thermal indicator */
  indicatorHex: string;
  /** RGB tint for water stream */
  waterHex: string;
  /** Opacity of rising steam wisps (0 below 37°C, ramps up to 0.55 at 50°C) */
  steamIntensity: number;
}

export const MIN_TEMP_C = 18;
export const MAX_TEMP_C = 50;

export function clampTemperature(tempC: number): number {
  if (!Number.isFinite(tempC)) return 24;
  return Math.min(MAX_TEMP_C, Math.max(MIN_TEMP_C, Math.round(tempC)));
}

export function computeThermalReadout(rawTempC: number): ThermalReadout {
  const tempC = clampTemperature(rawTempC);
  const normalized = (tempC - MIN_TEMP_C) / (MAX_TEMP_C - MIN_TEMP_C);

  let label: ThermalReadout['label'] = 'Hangat';
  let indicatorHex = '#D97706';
  let waterHex = '#CFE9F7';

  if (tempC <= 26) {
    label = 'Dingin';
    indicatorHex = '#2563EB';
    waterHex = '#BAE6FD';
  } else if (tempC >= 39) {
    label = 'Panas';
    indicatorHex = '#DC2626';
    waterHex = '#E0F2FE';
  }

  const leverAngleRad = (0.5 - normalized) * 1.24;
  const steamIntensity =
    tempC <= 37 ? 0 : Math.min(0.55, ((tempC - 37) / (MAX_TEMP_C - 37)) * 0.55);

  return {
    tempC,
    normalized,
    label,
    leverAngleRad,
    indicatorHex,
    waterHex,
    steamIntensity,
  };
}

export interface ExplodedOffsets {
  mirrorY: number;
  mirrorZ: number;
  faucetsY: number;
  basinsY: number;
  countertopY: number;
  cabinetY: number;
  plumbingY: number;
  plumbingZ: number;
}

/**
 * Computes deterministic vertical/depth separation offsets for exploded inspection view.
 * Keeps mirror moving forward slightly (+Z) so it never clips into the studio wall!
 */
export function computeExplodedOffsets(rawAmount: number): ExplodedOffsets {
  const t = Math.min(1, Math.max(0, Number.isFinite(rawAmount) ? rawAmount : 0));
  if (t === 0) {
    return {
      mirrorY: 0,
      mirrorZ: 0,
      faucetsY: 0,
      basinsY: 0,
      countertopY: 0,
      cabinetY: 0,
      plumbingY: 0,
      plumbingZ: 0,
    };
  }
  return {
    mirrorY: t * 0.24,
    mirrorZ: t * 0.04,
    faucetsY: t * 0.34,
    basinsY: t * 0.16,
    countertopY: t * 0.04,
    cabinetY: -t * 0.06,
    plumbingY: -t * 0.16,
    plumbingZ: t * 0.16,
  };
}

/**
 * Verifies that all 4 basins fit symmetrically within the vanity table width with exact floor stack height.
 */
export function computeBasinLayoutMetrics(dims: VanityDimensions, basinWidth = 0.52) {
  const [x0, x1, x2, x3] = dims.basinCentersX;
  const s01 = x1 - x0;
  const s12 = x2 - x1;
  const s23 = x3 - x2;
  const gapBetweenBasins = s01 - basinWidth;
  const sideMargin = dims.tableWidth / 2 - (Math.abs(x3) + basinWidth / 2);
  const totalHeight = dims.mirrorBottomY + dims.mirrorHeight + 0.055; // includes top LED bar

  const stackSum =
    dims.legClearanceHeight + dims.apronHeight + dims.brassRevealHeight + dims.slabThickness;

  return {
    basinCount: dims.basinCentersX.length,
    centerSpacing: Number(s01.toFixed(4)),
    gapBetweenBasins: Number(gapBetweenBasins.toFixed(4)),
    sideMargin: Number(sideMargin.toFixed(4)),
    isSymmetric:
      Math.abs(s01 - s12) < 1e-6 &&
      Math.abs(s12 - s23) < 1e-6 &&
      Math.abs(x0 + x3) < 1e-6 &&
      Math.abs(x1 + x2) < 1e-6,
    totalHeight: Number(totalHeight.toFixed(4)),
    countertopStackValid: Math.abs(stackSum - dims.counterTopY) < 1e-4,
  };
}

export function isFaucetRunning(
  sensorActive: boolean,
  activeBasin: ActiveBasinSelection,
  index: 0 | 1 | 2 | 3,
): boolean {
  if (!sensorActive) return false;
  return activeBasin === 'all' || activeBasin === index;
}

export function buildGlbFilename(config: VanityConfig): string {
  return `set-4-wastafel-${config.countertopFinish}-${config.faucetFinish}.glb`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const COUNTERTOP_FINISH_OPTIONS: Array<{
  id: CountertopFinish;
  label: string;
  swatch: string;
}> = [
  { id: 'nero-marquina', label: 'Marmer Hitam (Mockup)', swatch: '#23272C' },
  { id: 'carrara', label: 'Marmer Carrara', swatch: '#ECEAE5' },
  { id: 'terrazzo', label: 'Terrazzo Gelap', swatch: '#3C3F44' },
  { id: 'corian-white', label: 'Putih Solid', swatch: '#F7F7F5' },
];

export const BASIN_STYLE_OPTIONS: Array<{ id: BasinStyle; label: string }> = [
  { id: 'soft-rect-vessel', label: 'Kotak Lengkung (Mockup)' },
  { id: 'vessel-oval', label: 'Oval Halus' },
  { id: 'undermount', label: 'Tanam (Undermount)' },
];

export const FAUCET_FINISH_OPTIONS: Array<{
  id: FaucetFinish;
  label: string;
  swatch: string;
}> = [
  { id: 'polished-chrome', label: 'Krom Kilap (Mockup)', swatch: '#E2E7EC' },
  { id: 'brushed-brass', label: 'Kuningan Sikat', swatch: '#C6A364' },
  { id: 'matte-black', label: 'Hitam Doff', swatch: '#222428' },
];

export const MIRROR_STYLE_OPTIONS: Array<{ id: MirrorStyle; label: string }> = [
  { id: 'brass-linear-led', label: 'Kuningan + LED Atas (Mockup)' },
  { id: 'framed-black', label: 'Frame Hitam' },
  { id: 'frameless-led', label: 'Tanpa Frame' },
];
