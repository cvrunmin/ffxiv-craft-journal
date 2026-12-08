/** Types shared by the simulator page and the raphael wasm ABI. */

export interface SimSettingsInput {
  readonly maxCp: number;
  readonly maxDurability: number;
  readonly maxProgress: number;
  readonly maxQuality: number;
  readonly baseProgress: number;
  readonly baseQuality: number;
  readonly jobLevel: number;
  readonly specialist: boolean;
  readonly stellarSteadyHandCharges: number;
}

export interface SimEffects {
  readonly innerQuiet: number;
  readonly wasteNot: number;
  readonly innovation: number;
  readonly veneration: number;
  readonly greatStrides: number;
  readonly muscleMemory: number;
  readonly manipulation: number;
  readonly trainedPerfectionAvailable: boolean;
  readonly trainedPerfectionActive: boolean;
  readonly heartAndSoulAvailable: boolean;
  readonly heartAndSoulActive: boolean;
  readonly quickInnovationAvailable: boolean;
  readonly combo: string;
  readonly expedience: boolean;
  readonly stellarSteadyHand: number;
  readonly stellarSteadyHandCharges: number;
}

export interface SimState {
  readonly cp: number;
  readonly durability: number;
  readonly progress: number;
  readonly quality: number;
  readonly isFinal: boolean;
  readonly effects: SimEffects;
}

export interface SimPreview {
  readonly actionId: number;
  readonly ok: boolean;
  readonly error?: string;
  readonly state?: SimState;
}

export interface SimResult {
  readonly ok: boolean;
  readonly state?: SimState;
  readonly previews?: readonly SimPreview[];
  readonly error?: string;
  readonly step?: number;
}

export interface RecipeLevelRecord {
  readonly jobLevel: number;
  readonly maxProgress: number;
  readonly maxQuality: number;
  readonly maxDurability: number;
  readonly progressDiv: number;
  readonly qualityDiv: number;
  readonly progressMod: number;
  readonly qualityMod: number;
  readonly conditions: number;
  readonly stars: number;
}

export interface SimStats {
  readonly jobLevel: number;
  readonly craftsmanship: number;
  readonly control: number;
  readonly cp: number;
  readonly specialist: boolean;
}

export interface SolverInput {
  readonly settings: SimSettingsInput;
  readonly disabledActions: readonly number[];
  readonly allowNonMaxQualitySolutions: boolean;
}

export interface SolveResult {
  readonly ok: boolean;
  readonly actions?: readonly number[];
  readonly quality?: number;
  readonly progress?: number;
  readonly cp?: number;
  readonly durability?: number;
  readonly steps?: number;
  readonly error?: string;
}
