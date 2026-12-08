import { useEffect, useMemo, useRef, useState } from "react";

import {
  computeCharacterStats,
  configForJob,
  defaultCharacterConfig,
  useCharacterStore,
} from "../character.ts";
import { CharacterSettings } from "../components/CharacterSettings.tsx";
import { HqMaterials } from "../components/HqMaterials.tsx";
import { MaterialPopup } from "../components/MaterialPopup.tsx";
import { GearBuilder } from "../components/GearBuilder.tsx";
import {
  loadActions,
  loadCraftTypes,
  loadFood,
  loadGathering,
  loadGearItems,
  loadMaterialSources,
  loadLevelSync,
  loadMedicine,
  loadMateria,
  loadRlvls,
  loadSimIngredientItems,
  loadSimRecipes,
} from "../data.ts";
import { iconUrl } from "../logic.ts";
import { marketItemUrl } from "../market.ts";
import {
  actionErrorLabel,
  actionIconId,
  buildActionGroups,
  groupLabel,
  macroSeconds,
  macroText,
  SOLVER_ACTION_IDS,
} from "../sim/actions.ts";
import { buildSimConfig, computeInitialQuality } from "../sim/recipe.ts";
import { simulate } from "../sim/raphael.ts";
import type {
  RecipeLevelRecord,
  SimEffects,
  SimResult,
  SimState,
  SolveResult,
  SolverInput,
} from "../sim/types.ts";
import type {
  ActionRecord,
  ConsumableRecord,
  CraftTypes,
  GatheringData,
  GearItem,
  MaterialSource,
  MateriaRecord,
  SimIngredientItem,
  SimRecipe,
} from "../types.ts";

const SUMMARY_STATS = [70, 71, 11] as const;
const STAT_LABELS: Readonly<Record<number, string>> = {
  70: "作業精度",
  71: "加工精度",
  11: "CP",
};

const EMPTY_EFFECTS: SimEffects = {
  innerQuiet: 0,
  wasteNot: 0,
  innovation: 0,
  veneration: 0,
  greatStrides: 0,
  muscleMemory: 0,
  manipulation: 0,
  trainedPerfectionAvailable: false,
  trainedPerfectionActive: false,
  heartAndSoulAvailable: false,
  heartAndSoulActive: false,
  quickInnovationAvailable: false,
  combo: "None",
  expedience: false,
  stellarSteadyHand: 0,
  stellarSteadyHandCharges: 0,
};

const EFFECT_LABELS: ReadonlyArray<readonly [keyof SimEffects, string]> = [
  ["innerQuiet", "內靜"],
  ["wasteNot", "儉約"],
  ["innovation", "改革"],
  ["veneration", "崇敬"],
  ["greatStrides", "闊步"],
  ["manipulation", "掌握"],
  ["muscleMemory", "堅信"],
];

function parseSimRecipeId(): number | undefined {
  const match = window.location.hash.match(/^#\/craft\/sim\/(\d+)/);
  return match === null ? undefined : Number(match[1]);
}

type SimMode = "manual" | "auto";
type SolverTarget = "hq" | "progress" | "quality";
type SolverStatus = "idle" | "running";

interface SolverWorkerMessage {
  readonly requestId: number;
  readonly result?: SolveResult;
  readonly error?: string;
}

export function SimPage() {
  const [recipes, setRecipes] = useState<SimRecipe[]>();
  const [actions, setActions] = useState<ActionRecord[]>([]);
  const [rlvls, setRlvls] = useState<Record<string, RecipeLevelRecord>>({});
  const [levelSync, setLevelSync] = useState<Record<string, number>>({});
  const [craftTypes, setCraftTypes] = useState<CraftTypes>({});
  const [items, setItems] = useState<GearItem[]>();
  const [materia, setMateria] = useState<Readonly<Record<string, MateriaRecord>>>({});
  const [food, setFood] = useState<Readonly<Record<string, ConsumableRecord>>>({});
  const [medicine, setMedicine] = useState<Readonly<Record<string, ConsumableRecord>>>({});
  const [gathering, setGathering] = useState<GatheringData>();
  const [materialSources, setMaterialSources] = useState<Record<string, MaterialSource>>({});
  const [materialPopup, setMaterialPopup] = useState<
    (SimIngredientItem & { readonly id: number }) | undefined
  >();
  const [error, setError] = useState<string>();

  const [recipe, setRecipe] = useState<SimRecipe>();
  const [pendingRecipeId, setPendingRecipeId] = useState(parseSimRecipeId);
  const [ingredientItems, setIngredientItems] = useState<Record<string, SimIngredientItem>>({});
  const [hqAmounts, setHqAmounts] = useState<number[]>([]);
  const [mode, setMode] = useState<SimMode>("manual");
  const { store, setCurrentJob, updateConfig } = useCharacterStore();
  const config = recipe === undefined ? defaultCharacterConfig() : configForJob(store, recipe.job);

  const [steps, setSteps] = useState<number[]>([]);
  const [sim, setSim] = useState<SimResult>();
  const [simError, setSimError] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const [solverTarget, setSolverTarget] = useState<SolverTarget>("hq");
  const [solverQuality, setSolverQuality] = useState(0);
  const [solverUseManipulation, setSolverUseManipulation] = useState(true);
  const [solverUseHeartAndSoul, setSolverUseHeartAndSoul] = useState(true);
  const [solverUseQuickInnovation, setSolverUseQuickInnovation] = useState(true);
  const [solverUseTrainedEye, setSolverUseTrainedEye] = useState(true);
  const [solverStatus, setSolverStatus] = useState<SolverStatus>("idle");
  const [solverResult, setSolverResult] = useState<SolveResult>();
  const [solverError, setSolverError] = useState<string>();
  const [solverElapsed, setSolverElapsed] = useState(0);
  const solverWorkerRef = useRef<Worker | null>(null);
  const solverRequestRef = useRef(0);

  useEffect(() => {
    if (pendingRecipeId !== undefined) {
      loadSimRecipes().then(setRecipes).catch((cause: unknown) => setError(String(cause)));
    }
    loadActions().then(setActions).catch((cause: unknown) => setError(String(cause)));
    loadRlvls().then(setRlvls).catch((cause: unknown) => setError(String(cause)));
    loadLevelSync().then(setLevelSync).catch((cause: unknown) => setError(String(cause)));
    loadCraftTypes().then(setCraftTypes).catch(() => undefined);
    loadGearItems().then(setItems).catch((cause: unknown) => setError(String(cause)));
    loadMateria().then(setMateria).catch((cause: unknown) => setError(String(cause)));
    loadFood().then(setFood).catch((cause: unknown) => setError(String(cause)));
    loadMedicine().then(setMedicine).catch((cause: unknown) => setError(String(cause)));
    loadGathering().then(setGathering).catch((cause: unknown) => setError(String(cause)));
    loadMaterialSources()
      .then(setMaterialSources)
      .catch((cause: unknown) => setError(String(cause)));
    loadSimIngredientItems()
      .then(setIngredientItems)
      .catch((cause: unknown) => setError(String(cause)));
  }, []);

  useEffect(() => {
    if (recipes === undefined || pendingRecipeId === undefined || recipe !== undefined) return;
    const found = recipes.find((candidate) => candidate.id === pendingRecipeId);
    if (found !== undefined) {
      setRecipe(found);
      setCurrentJob(found.job);
      setSteps([]);
    }
    setPendingRecipeId(undefined);
  }, [pendingRecipeId, recipe, recipes]);

  useEffect(() => {
    setHqAmounts(recipe?.ingredients.map(() => 0) ?? []);
  }, [recipe?.id]);

  useEffect(() => {
    if (solverStatus !== "running") return;
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      setSolverElapsed(Math.floor((Date.now() - startedAt) / 1000));
    }, 250);
    return () => window.clearInterval(timer);
  }, [solverStatus]);

  useEffect(
    () => () => {
      solverWorkerRef.current?.terminate();
      solverWorkerRef.current = null;
    },
    [],
  );

  const stats = useMemo(
    () => computeCharacterStats(config, recipe?.job ?? 0, items ?? [], materia, food, medicine),
    [config, food, items, materia, medicine, recipe],
  );

  const effectiveHqAmounts = useMemo(() => {
    if (recipe === undefined) return [];
    return hqAmounts.length === recipe.ingredients.length
      ? hqAmounts
      : recipe.ingredients.map(() => 0);
  }, [hqAmounts, recipe]);

  const baseSimConfig = useMemo(() => {
    if (recipe === undefined) return undefined;
    return buildSimConfig(
      recipe,
      {
        jobLevel: config.level,
        craftsmanship: stats.final["70"] ?? 0,
        control: stats.final["71"] ?? 0,
        cp: stats.final["11"] ?? 0,
        specialist: config.specialist,
      },
      rlvls,
      levelSync,
    );
  }, [config.level, config.specialist, levelSync, recipe, rlvls, stats.final]);

  const initialQuality = useMemo(() => {
    if (recipe === undefined || baseSimConfig === undefined || !baseSimConfig.ok) return 0;
    return computeInitialQuality(
      recipe,
      baseSimConfig.target.maxQuality,
      effectiveHqAmounts,
      ingredientItems,
    );
  }, [baseSimConfig, effectiveHqAmounts, ingredientItems, recipe]);

  const simConfig = useMemo(() => {
    if (baseSimConfig === undefined || !baseSimConfig.ok) return baseSimConfig;
    return {
      ...baseSimConfig,
      settings: {
        ...baseSimConfig.settings,
        maxQuality: Math.max(0, baseSimConfig.settings.maxQuality - initialQuality),
      },
    };
  }, [baseSimConfig, initialQuality]);

  const actionById = useMemo(
    () => new Map(actions.map((action) => [action.id, action])),
    [actions],
  );
  const recipesByItem = useMemo(() => {
    const map = new Map<number, SimRecipe[]>();
    for (const candidate of recipes ?? []) {
      const list = map.get(candidate.item);
      if (list === undefined) map.set(candidate.item, [candidate]);
      else list.push(candidate);
    }
    return map;
  }, [recipes]);
  const palette = useMemo(() => {
    const available = actions.filter(
      (action) =>
        action.id !== 100283 ||
        (recipe !== undefined && recipe.jobLevel <= config.level - 10 && !recipe.expert),
    );
    return buildActionGroups(available, config.level, config.specialist);
  }, [actions, config.level, config.specialist, recipe]);
  const candidates = useMemo(
    () => palette.flatMap((group) => group.actions.map((action) => action.id)),
    [palette],
  );
  const previews = useMemo(
    () => new Map(sim?.previews?.map((preview) => [preview.actionId, preview]) ?? []),
    [sim],
  );
  const displayedSteps = useMemo(
    () =>
      mode === "auto"
        ? solverResult?.ok === true && solverResult.actions !== undefined
          ? solverResult.actions
          : []
        : steps,
    [mode, solverResult, steps],
  );
  const displayedMacro = useMemo(
    () => macroText(displayedSteps, actionById),
    [actionById, displayedSteps],
  );

  useEffect(() => {
    if (recipe === undefined || simConfig === undefined || !simConfig.ok || mode !== "manual") {
      setSim(undefined);
      setSimError(undefined);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setSimError(undefined);
    simulate({ settings: simConfig.settings, actions: steps, candidates })
      .then((result) => {
        if (cancelled) return;
        setSim(result);
        if (!result.ok) setSimError(result.error ?? "模擬失敗");
      })
      .catch((cause: unknown) => {
        if (!cancelled) setSimError(String(cause));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [candidates, mode, recipe, simConfig, steps]);

  useEffect(() => {
    if (mode === "auto") return;
    const worker = solverWorkerRef.current;
    if (worker === null) return;
    worker.terminate();
    solverWorkerRef.current = null;
    setSolverStatus("idle");
  }, [mode]);

  useEffect(() => {
    if (solverStatus === "running") {
      solverWorkerRef.current?.terminate();
      solverWorkerRef.current = null;
      setSolverStatus("idle");
      setSolverResult(undefined);
      setSolverError("角色數值或配方已變更，請重新求解。");
      return;
    }
    setSolverResult(undefined);
    setSolverError(undefined);
  }, [simConfig]);

  useEffect(() => {
    setSolverResult(undefined);
    setSolverError(undefined);
  }, [solverTarget, solverQuality, solverUseManipulation, solverUseHeartAndSoul, solverUseQuickInnovation, solverUseTrainedEye]);

  useEffect(() => {
    if (solverResult?.ok === true && solverResult.actions !== undefined) {
      setSteps([...solverResult.actions]);
      setCopied(false);
    }
  }, [solverResult]);

  const state: SimState =
    sim?.state ??
    (simConfig !== undefined && simConfig.ok
      ? {
          cp: simConfig.settings.maxCp,
          durability: simConfig.settings.maxDurability,
          progress: 0,
          quality: 0,
          isFinal: false,
          effects: EMPTY_EFFECTS,
        }
      : {
          cp: 0,
          durability: 0,
          progress: 0,
          quality: 0,
          isFinal: false,
          effects: EMPTY_EFFECTS,
        });

  const autoBaseState: SimState =
    simConfig !== undefined && simConfig.ok
      ? {
          cp: simConfig.settings.maxCp,
          durability: simConfig.settings.maxDurability,
          progress: 0,
          quality: 0,
          isFinal: false,
          effects: EMPTY_EFFECTS,
        }
      : {
          cp: 0,
          durability: 0,
          progress: 0,
          quality: 0,
          isFinal: false,
          effects: EMPTY_EFFECTS,
        };

  const autoResultState: SimState | undefined =
    solverResult?.ok === true
      ? {
          cp: solverResult.cp ?? 0,
          durability: solverResult.durability ?? 0,
          progress: solverResult.progress ?? 0,
          quality: solverResult.quality ?? 0,
          isFinal: true,
          effects: EMPTY_EFFECTS,
        }
      : undefined;

  const viewState = mode === "auto" ? autoResultState ?? autoBaseState : state;

  const addAction = (actionId: number) => {
    const preview = previews.get(actionId);
    if (preview === undefined || !preview.ok) return;
    setSteps((current) => [...current, actionId]);
    setCopied(false);
  };

  const goBack = () => {
    if (window.history.length > 1) {
      window.history.back();
      return;
    }
    window.location.hash = "#/craft/recipes";
  };

  const copyMacro = async () => {
    if (displayedMacro === "") return;
    try {
      await navigator.clipboard.writeText(displayedMacro);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setSimError("無法複製巨集（瀏覽器拒絕剪貼簿權限）");
    }
  };

  if (error !== undefined) {
    return (
      <section className="page">
        <p className="notice">{error}</p>
      </section>
    );
  }

  if (recipe === undefined) {
    return (
      <section className="page">
        <p className="notice">請從配方搜尋或宇宙探索的「模擬」進入。</p>
        <p className="sim-muted">
          <a href="#/craft/recipes">配方搜尋</a> · <a href="#/craft/wks">宇宙探索</a>
        </p>
      </section>
    );
  }

  const target = simConfig?.ok ? simConfig.target : undefined;
  const progressPct =
    target === undefined ? 0 : Math.min(100, (viewState.progress / target.maxProgress) * 100);
  const totalQuality = initialQuality + viewState.quality;
  const displayProgress =
    target === undefined ? viewState.progress : Math.min(target.maxProgress, viewState.progress);
  const displayQuality =
    target === undefined ? totalQuality : Math.min(target.maxQuality, totalQuality);
  const qualityPct =
    target === undefined ? 0 : Math.min(100, (totalQuality / target.maxQuality) * 100);
  const durabilityPct =
    target === undefined ? 0 : Math.min(100, (viewState.durability / target.maxDurability) * 100);
  const cpPct =
    target === undefined
      ? 0
      : Math.min(
          100,
          (viewState.cp / Math.max(1, simConfig?.ok ? simConfig.settings.maxCp : 1)) * 100,
        );
  const finished = target !== undefined && state.progress >= target.maxProgress;
  const failed = target !== undefined && !finished && state.durability === 0;
  const showConsumables = true;
  const requirementWarnings = [
    recipe.reqCraftsmanship > 0 && (stats.final["70"] ?? 0) < recipe.reqCraftsmanship
      ? `作業精度 ${(stats.final["70"] ?? 0).toLocaleString()}（需求 ${recipe.reqCraftsmanship.toLocaleString()}）`
      : null,
    recipe.reqControl > 0 && (stats.final["71"] ?? 0) < recipe.reqControl
      ? `加工精度 ${(stats.final["71"] ?? 0).toLocaleString()}（需求 ${recipe.reqControl.toLocaleString()}）`
      : null,
  ].filter((warning): warning is string => warning !== null);
  const manipulationReason =
    config.level < 65 ? "需要完成 Lv.65 職業任務" : undefined;
  const heartAndSoulReason = !config.specialist
    ? "需要專家之證"
    : config.level < 86
      ? "需要職業等級 86"
      : undefined;
  const quickInnovationReason = !config.specialist
    ? "需要專家之證"
    : config.level < 96
      ? "需要職業等級 96"
      : undefined;
  const trainedEyeReason =
    config.level < 80
      ? "需要職業等級 80"
      : recipe.expert
        ? "高難度配方不可用"
        : recipe.jobLevel > config.level - 10
          ? "配方等級需低於自身 10 級以上"
          : undefined;

  const solverTargetQuality =
    target === undefined
      ? 0
      : solverTarget === "hq"
        ? target.maxQuality
        : solverTarget === "progress"
          ? target.requiredQuality
          : Math.min(
              target.maxQuality,
              Math.max(0, Math.round(solverQuality > 0 ? solverQuality : target.maxQuality)),
            );
  const solverTotalQuality =
    solverResult?.quality === undefined ? undefined : initialQuality + solverResult.quality;

  const solverErrorText = (message: string | undefined): string => {
    if (message === undefined) return "求解失敗。";
    if (message === "NoSolution") return "找不到可行解：目前數值或目標下無法完成。";
    if (message === "Interrupted") return "求解已中斷。";
    if (message === "SearchQueueCapacityExceeded") return "搜尋佇列超出容量，請縮小目標。";
    return message;
  };

  const startSolver = () => {
    if (simConfig === undefined || !simConfig.ok || target === undefined) return;
    if (solverStatus === "running") return;

    const requestId = solverRequestRef.current + 1;
    solverRequestRef.current = requestId;
    const disabledActions: number[] = [];
    if (manipulationReason !== undefined || !solverUseManipulation) {
      disabledActions.push(SOLVER_ACTION_IDS.manipulation);
    }
    if (heartAndSoulReason !== undefined || !solverUseHeartAndSoul) {
      disabledActions.push(SOLVER_ACTION_IDS.heartAndSoul);
    }
    if (quickInnovationReason !== undefined || !solverUseQuickInnovation) {
      disabledActions.push(SOLVER_ACTION_IDS.quickInnovation);
    }
    if (trainedEyeReason !== undefined || !solverUseTrainedEye) {
      disabledActions.push(SOLVER_ACTION_IDS.trainedEye);
    }

    const input: SolverInput = {
      settings: {
        ...simConfig.settings,
        maxQuality: Math.max(0, solverTargetQuality - initialQuality),
      },
      disabledActions,
      allowNonMaxQualitySolutions: solverTarget !== "quality",
    };
    const wasmUrl = new URL("wasm/raphael-solver.wasm", document.baseURI).href;

    solverWorkerRef.current?.terminate();
    let worker: Worker;
    try {
      worker = new Worker(new URL("../sim/solver.worker.ts", import.meta.url), {
        type: "module",
      });
    } catch (cause) {
      setSolverError(cause instanceof Error ? cause.message : String(cause));
      return;
    }
    solverWorkerRef.current = worker;
    setSolverStatus("running");
    setSolverResult(undefined);
    setSolverError(undefined);
    setSolverElapsed(0);

    worker.onmessage = (event: MessageEvent<SolverWorkerMessage>) => {
      if (event.data.requestId !== requestId) return;
      worker.terminate();
      if (solverWorkerRef.current === worker) solverWorkerRef.current = null;
      setSolverStatus("idle");
      if (event.data.error !== undefined) {
        setSolverError(event.data.error);
        return;
      }
      if (event.data.result === undefined) {
        setSolverError("求解器沒有回傳結果。");
        return;
      }
      setSolverResult(event.data.result);
      if (!event.data.result.ok) {
        setSolverError(event.data.result.error ?? "求解失敗");
      }
    };
    worker.onerror = (event: ErrorEvent) => {
      worker.terminate();
      if (solverWorkerRef.current === worker) solverWorkerRef.current = null;
      setSolverStatus("idle");
      setSolverError(event.message === "" ? "求解器 worker 發生錯誤。" : event.message);
    };
    worker.postMessage({ requestId, wasmUrl, input });
  };

  const cancelSolver = () => {
    solverRequestRef.current += 1;
    solverWorkerRef.current?.terminate();
    solverWorkerRef.current = null;
    setSolverStatus("idle");
    setSolverError("已取消求解。");
  };

  const characterPanel = (
    <section className="sim-panel">
      <div className="sim-state-head">
        <h3>角色數值</h3>
        <span className="sim-muted">
          {config.mode === "gear" ? "來自配裝器" : "手動輸入"}
        </span>
      </div>
      <CharacterSettings
        config={config}
        onChange={(patch) => updateConfig(recipe.job, patch)}
        food={food}
        medicine={medicine}
        showConsumables={showConsumables}
        baseStats={stats.base}
        compact
      />

      <dl className="sim-character-stats">
        {SUMMARY_STATS.map((stat) => (
          <div key={stat}>
            <dt>{STAT_LABELS[stat]}</dt>
            <dd>{stats.final[String(stat)] ?? 0}</dd>
          </div>
        ))}
      </dl>
      <p className="sim-muted">
        {config.specialist ? "含專家之證" : "未含專家之證"}；食物／藥水加成為 +
        {(stats.foodBonus["70"] ?? 0) + (stats.medicineBonus["70"] ?? 0)} 作業、+
        {(stats.foodBonus["71"] ?? 0) + (stats.medicineBonus["71"] ?? 0)} 加工、+
        {(stats.foodBonus["11"] ?? 0) + (stats.medicineBonus["11"] ?? 0)} CP
      </p>

      <div className="sim-gear">
        <div className="sim-state-head">
          <h4>配裝</h4>
          <span className="sim-muted">
            {config.mode === "manual"
              ? "手動模式已停用"
              : `${Object.keys(config.gear).length} / 12`}
          </span>
        </div>
        {items === undefined ? (
          <p className="sim-muted">載入裝備中…</p>
        ) : (
          <GearBuilder
            items={items}
            materia={materia}
            job={recipe.job}
            level={config.level}
            value={config.gear}
            onChange={(gear) => updateConfig(recipe.job, { gear })}
            disabled={config.mode === "manual"}
            compact
          />
        )}
      </div>
    </section>
  );

  return (
    <section className="page page--sim">
      <header className="sim-header">
        <img src={iconUrl(recipe.icon)} alt="" width={44} height={44} />
        <div className="sim-header__text">
          <div className="sim-header__title">
            <h2>{recipe.name}</h2>
            {recipe.isUntradable ? null : (
              <a
                className="sim-header__market"
                href={marketItemUrl(recipe.item, recipe.name)}
                target="_blank"
                rel="noopener noreferrer"
                title="在新分頁開啟繁中市場工具"
              >
                繁中市場工具 ↗
              </a>
            )}
          </div>
          <p>
            Lv.{recipe.jobLevel}
            {recipe.stars > 0 ? ` ${"★".repeat(recipe.stars)}` : ""} ·{" "}
            {craftTypes[String(recipe.job)] ?? `職業 ${recipe.job}`}
            {target?.levelSynced ? ` · 等級同步（rlvl ${target.effectiveRlvl}）` : ""}
          </p>
          <p className="sim-header__targets">
            {target === undefined ? (
              <span>—</span>
            ) : (
              <>
                <span>難度 {target.maxProgress.toLocaleString()}</span>
                <span>
                  品質 {target.maxQuality.toLocaleString()}
                  {target.requiredQuality > 0
                    ? `（必要 ${target.requiredQuality.toLocaleString()}）`
                    : ""}
                </span>
                <span>耐久 {target.maxDurability}</span>
              </>
            )}
          </p>
        </div>
        <button type="button" className="text-button" onClick={goBack}>
          返回
        </button>
      </header>

      {simConfig !== undefined && !simConfig.ok ? (
        <p className="notice notice--error">{simConfig.error}</p>
      ) : null}
      {requirementWarnings.length > 0 ? (
        <div className="sim-warning" role="alert">
          <strong>目前配裝數值未達配方要求：</strong>
          <span>{requirementWarnings.join("、")}；仍可模擬。</span>
        </div>
      ) : null}

      <div className="sim-layout">
        <aside className="sim-side sim-side--left">


          <HqMaterials
            ingredients={recipe.ingredients}
            items={ingredientItems}
            amounts={effectiveHqAmounts}
            initialQuality={initialQuality}
            maxQuality={target?.maxQuality ?? 0}
            materialFactor={recipe.materialFactor}
            onChange={setHqAmounts}
            onOpenMaterial={setMaterialPopup}
          />

          {characterPanel}
        </aside>

        <div className="sim-content">
          <section className="sim-state-panel sim-panel">
            <div className="sim-state-head">
              <h3>製作狀態</h3>
              <span
                className={
                  mode === "auto"
                    ? solverResult?.ok === true
                      ? "sim-status sim-status--ok"
                      : "sim-status"
                    : finished
                      ? "sim-status sim-status--ok"
                      : failed
                        ? "sim-status sim-status--bad"
                        : "sim-status"
                }
              >
                {mode === "auto"
                  ? solverStatus === "running"
                    ? "求解中…"
                    : solverResult?.ok === true
                      ? "求解完成"
                      : "等待求解"
                  : finished
                    ? "已完成"
                    : failed
                      ? "耐久耗盡"
                      : loading
                        ? "計算中…"
                        : "進行中"}
              </span>
            </div>

            <div className="sim-bars">
              <div className="sim-bar">
                <span>進展</span>
                <div className="sim-bar__track">
                  <div
                    className="sim-bar__fill sim-bar__fill--progress"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <strong>
                  {displayProgress.toLocaleString()} /{" "}
                  {target?.maxProgress.toLocaleString() ?? "—"}
                </strong>
              </div>
              <div className="sim-bar">
                <span>品質</span>
                <div className="sim-bar__track">
                  <div
                    className="sim-bar__fill sim-bar__fill--quality"
                    style={{ width: `${qualityPct}%` }}
                  />
                  {target !== undefined && target.requiredQuality > 0 ? (
                    <span
                      className="sim-bar__marker"
                      style={{
                        left: `${Math.min(100, (target.requiredQuality / target.maxQuality) * 100)}%`,
                      }}
                      title="必要品質"
                    />
                  ) : null}
                </div>
                <strong>
                  {displayQuality.toLocaleString()} /{" "}
                  {target?.maxQuality.toLocaleString() ?? "—"}
                </strong>
              </div>
              <div className="sim-bar">
                <span>耐久</span>
                <div className="sim-bar__track">
                  <div
                    className="sim-bar__fill sim-bar__fill--durability"
                    style={{ width: `${durabilityPct}%` }}
                  />
                </div>
                <strong>
                  {viewState.durability} / {target?.maxDurability ?? "—"}
                </strong>
              </div>
              <div className="sim-bar">
                <span>CP</span>
                <div className="sim-bar__track">
                  <div
                    className="sim-bar__fill sim-bar__fill--cp"
                    style={{ width: `${cpPct}%` }}
                  />
                </div>
                <strong>
                  {viewState.cp} / {simConfig?.ok ? simConfig.settings.maxCp : "—"}
                </strong>
              </div>
            </div>

            <div className="sim-effects">
              {EFFECT_LABELS.map(([key, label]) => {
                const value = viewState.effects[key];
                if (typeof value !== "number" || value <= 0) return null;
                return (
                  <span className="sim-effect" key={key}>
                    {label} {value}
                  </span>
                );
              })}
              {viewState.effects.trainedPerfectionActive ? (
                <span className="sim-effect">工匠的絕技</span>
              ) : null}
              {viewState.effects.combo !== "None" && viewState.effects.combo !== "SynthesisBegin" ? (
                <span className="sim-effect">連擊 {viewState.effects.combo}</span>
              ) : null}
            </div>

            {simError !== undefined ? <p className="notice">{simError}</p> : null}
          </section>

          <div className="sim-work">
            <main className="sim-main">


          <section className="sim-panel">
            <div className="sim-state-head">
              <h3>動作</h3>
              <div className="sim-action-switch" role="group" aria-label="動作模式">
                <button
                  type="button"
                  className={mode === "manual" ? "chip chip--active" : "chip"}
                  onClick={() => setMode("manual")}
                >
                  手動動作
                </button>
                <button
                  type="button"
                  className={mode === "auto" ? "chip chip--active" : "chip"}
                  onClick={() => setMode("auto")}
                >
                  自動求解
                </button>
              </div>
            </div>

            {mode === "manual" ? (
              <>
                <p className="sim-muted">點擊加入手法；灰色代表目前不可用</p>
                {palette.map((group) =>
                  group.actions.length === 0 ? null : (
                    <div className="sim-action-group" key={group.group}>
                      <h4>{groupLabel(group.group)}</h4>
                      <div className="sim-action-grid">
                        {group.actions.map((action) => {
                          const preview = previews.get(action.id);
                          const next = preview?.state;
                          const deltaProgress =
                            next === undefined ? 0 : Math.max(0, next.progress - state.progress);
                          const deltaQuality =
                            next === undefined ? 0 : Math.max(0, next.quality - state.quality);
                          const deltaCp = next === undefined ? action.cost : state.cp - next.cp;
                          return (
                            <button
                              key={action.id}
                              type="button"
                              className="sim-action"
                              disabled={preview === undefined || !preview.ok}
                              title={
                                preview?.ok === false
                                  ? actionErrorLabel(preview.error)
                                  : action.description
                              }
                              onClick={() => addAction(action.id)}
                            >
                              <img
                                src={iconUrl(actionIconId(action, recipe.job))}
                                alt=""
                                width={28}
                                height={28}
                                loading="lazy"
                              />
                              <span className="sim-action__body">
                                <span className="sim-action__name">{action.name}</span>
                                <span className="sim-action__delta">
                                  {deltaProgress > 0 ? `+${deltaProgress} 進展` : ""}
                                  {deltaProgress > 0 && deltaQuality > 0 ? " · " : ""}
                                  {deltaQuality > 0 ? `+${deltaQuality} 品質` : ""}
                                  {deltaProgress === 0 && deltaQuality === 0 ? "—" : ""}
                                </span>
                              </span>
                              <span className="sim-action__cp">
                                {deltaCp > 0 ? `CP ${deltaCp}` : ""}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ),
                )}
              </>
            ) : (
              <div className="sim-auto">
                <div className="sim-auto__intro">
                  <span className="sim-muted">
                    使用目前角色數值與配方目標，在瀏覽器 worker 中計算；求解期間仍可取消。
                  </span>
                  <span className="sim-muted">
                    {solverStatus === "running" ? `求解中 ${solverElapsed}s` : "raphael-solver"}
                  </span>
                </div>

                <fieldset className="sim-auto__options" disabled={solverStatus === "running"}>
                  <legend>求解目標</legend>
                  <label>
                    <input
                      type="radio"
                      name="solver-target"
                      checked={solverTarget === "hq"}
                      onChange={() => setSolverTarget("hq")}
                    />
                    HQ 優先
                  </label>
                  <label>
                    <input
                      type="radio"
                      name="solver-target"
                      checked={solverTarget === "progress"}
                      onChange={() => setSolverTarget("progress")}
                    />
                    只求過
                  </label>
                  <label>
                    <input
                      type="radio"
                      name="solver-target"
                      checked={solverTarget === "quality"}
                      onChange={() => setSolverTarget("quality")}
                    />
                    指定品質
                  </label>
                  <label className="sim-auto__quality">
                    目標
                    <input
                      type="number"
                      min={0}
                      max={target?.maxQuality ?? 99999}
                      value={solverQuality > 0 ? solverQuality : ""}
                      placeholder={String(target?.maxQuality ?? "")}
                      disabled={solverTarget !== "quality"}
                      onChange={(event) => {
                        const next = Number(event.target.value);
                        setSolverQuality(
                          Number.isFinite(next) ? Math.max(0, Math.round(next)) : 0,
                        );
                      }}
                    />
                  </label>
                </fieldset>

                <fieldset className="sim-auto__options" disabled={solverStatus === "running"}>
                  <legend>技巧</legend>
                  <label className="sim-auto__technique" title={manipulationReason}>
                    <input
                      type="checkbox"
                      checked={manipulationReason === undefined && solverUseManipulation}
                      disabled={manipulationReason !== undefined}
                      onChange={(event) => setSolverUseManipulation(event.target.checked)}
                    />
                    <span className="sim-auto__technique-text">
                      使用掌握
                      <span className="sim-auto__reason">需要完成 Lv.65 職業任務</span>
                    </span>
                  </label>
                  <label className="sim-auto__technique" title={heartAndSoulReason}>
                    <input
                      type="checkbox"
                      checked={heartAndSoulReason === undefined && solverUseHeartAndSoul}
                      disabled={heartAndSoulReason !== undefined}
                      onChange={(event) => setSolverUseHeartAndSoul(event.target.checked)}
                    />
                    <span className="sim-auto__technique-text">
                      使用專心致志
                      {heartAndSoulReason !== undefined ? (
                        <span className="sim-auto__reason">{heartAndSoulReason}</span>
                      ) : null}
                    </span>
                  </label>
                  <label className="sim-auto__technique" title={quickInnovationReason}>
                    <input
                      type="checkbox"
                      checked={quickInnovationReason === undefined && solverUseQuickInnovation}
                      disabled={quickInnovationReason !== undefined}
                      onChange={(event) => setSolverUseQuickInnovation(event.target.checked)}
                    />
                    <span className="sim-auto__technique-text">
                      使用快速改革
                      {quickInnovationReason !== undefined ? (
                        <span className="sim-auto__reason">{quickInnovationReason}</span>
                      ) : null}
                    </span>
                  </label>
                  <label className="sim-auto__technique" title={trainedEyeReason}>
                    <input
                      type="checkbox"
                      checked={trainedEyeReason === undefined && solverUseTrainedEye}
                      disabled={trainedEyeReason !== undefined}
                      onChange={(event) => setSolverUseTrainedEye(event.target.checked)}
                    />
                    <span className="sim-auto__technique-text">
                      使用工匠的神速技巧
                      {trainedEyeReason !== undefined ? (
                        <span className="sim-auto__reason">{trainedEyeReason}</span>
                      ) : null}
                    </span>
                  </label>
                </fieldset>
                <p className="sim-auto__hint">
                  掌握需要完成 Lv.65 職業任務；專心致志需要專家之證與 Lv.86；快速改革需要專家之證與
                  Lv.96；工匠的神速技巧需要 Lv.80，且配方等級低於自身 10 級以上。
                </p>

                <div className="sim-auto__actions">
                  {solverStatus === "running" ? (
                    <button type="button" className="chip" onClick={cancelSolver}>
                      取消求解
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="chip chip--active"
                      onClick={startSolver}
                      disabled={simConfig === undefined || !simConfig.ok || target === undefined}
                    >
                      開始解析
                    </button>
                  )}
                  <span className="sim-muted">
                    目標品質 {solverTargetQuality.toLocaleString()}
                  </span>
                </div>

                {solverError !== undefined ? (
                  <p className="notice notice--error">{solverErrorText(solverError)}</p>
                ) : null}
              </div>
            )}
          </section>
        </main>

        <aside className="sim-side sim-side--right">
            <section className="sim-panel">
              <div className="sim-state-head">
                <h3>手法</h3>
                <span className="sim-muted">
                  {displayedSteps.length} 步 · 巨集約 {macroSeconds(displayedSteps.length)}s
                </span>
              </div>
              {displayedSteps.length === 0 ? (
                <p className="sim-muted">
                  {mode === "auto"
                    ? solverStatus === "running"
                      ? "求解中…"
                      : "尚未求解。"
                    : "還沒有步驟，從左邊選一個動作開始。"}
                </p>
              ) : (
                <ol className="sim-steps">
                  {displayedSteps.map((id, index) => {
                    const action = actionById.get(id);
                    if (action === undefined) return null;
                    return (
                      <li key={`${id}-${index}`}>
                        <span className="sim-step__index">{index + 1}</span>
                        <img
                          src={iconUrl(actionIconId(action, recipe.job))}
                          alt=""
                          width={22}
                          height={22}
                          loading="lazy"
                        />
                        <span>{action.name}</span>
                      </li>
                    );
                  })}
                </ol>
              )}
              {mode === "manual" ? (
                <div className="sim-step-actions">
                  <button
                    type="button"
                    className="chip"
                    disabled={steps.length === 0}
                    onClick={() => setSteps((current) => current.slice(0, -1))}
                  >
                    復原
                  </button>
                  <button
                    type="button"
                    className="chip"
                    disabled={steps.length === 0}
                    onClick={() => setSteps([])}
                  >
                    重設
                  </button>
                </div>
              ) : null}

              {mode === "auto" &&
              solverResult?.ok === true &&
              solverTotalQuality !== undefined &&
              solverTotalQuality < solverTargetQuality ? (
                <p className="notice">
                  未達目標品質（實際 {solverTotalQuality.toLocaleString()}）。
                </p>
              ) : null}
            </section>

            <section className="sim-panel">
              <div className="sim-state-head">
                <h3>巨集</h3>
                <button
                  type="button"
                  className="text-button"
                  disabled={displayedMacro === ""}
                  onClick={copyMacro}
                >
                  {copied ? "已複製" : "複製"}
                </button>
              </div>
              <pre className="sim-macro">{displayedMacro === "" ? "—" : displayedMacro}</pre>
            </section>
            </aside>
          </div>
        </div>
      </div>

      {materialPopup !== undefined ? (
        <MaterialPopup
          item={materialPopup}
          recipes={recipesByItem.get(materialPopup.id) ?? []}
          gatheringPoints={
            gathering === undefined
              ? []
              : (gathering.items[String(materialPopup.id)] ?? [])
                  .map((pointId) => gathering.points[String(pointId)])
                  .filter((point) => point !== undefined)
          }
          gatheringLoaded={gathering !== undefined}
          craftTypes={craftTypes}
          source={materialSources[String(materialPopup.id)]}
          onClose={() => setMaterialPopup(undefined)}
        />
      ) : null}
    </section>
  );
}
