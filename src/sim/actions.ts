import type { ActionRecord } from "../types.ts";

export type ActionGroup = "progress" | "quality" | "buff" | "repair" | "other";

const GROUP_IDS: Readonly<Record<ActionGroup, readonly number[]>> = {
  progress: [100001, 100379, 100203, 100403, 100363, 100315, 100427],
  quality: [
    100002, 100004, 100411, 100128, 100227, 100299, 100339, 100387, 100443,
    100451, 100355, 100435, 100283,
  ],
  buff: [260, 4574, 4631, 4639, 19004, 19297, 19012, 100419, 100459, 100475],
  repair: [100003, 100467],
  other: [100010, 100323, 100371, 100395],
};

/** Careful Observation is not in raphael-sim v0.29.3. */
const UNSUPPORTED = new Set([100395]);

const GROUP_OF = new Map<number, ActionGroup>();
for (const [group, ids] of Object.entries(GROUP_IDS)) {
  for (const id of ids) GROUP_OF.set(id, group as ActionGroup);
}

export interface ActionGroupEntry {
  readonly group: ActionGroup;
  readonly actions: readonly ActionRecord[];
}

export function groupLabel(group: ActionGroup): string {
  switch (group) {
    case "progress":
      return "進展";
    case "quality":
      return "品質";
    case "buff":
      return "Buff";
    case "repair":
      return "耐久回復";
    case "other":
      return "其他";
  }
}

export function buildActionGroups(
  actions: readonly ActionRecord[],
  jobLevel: number,
  specialist: boolean,
): ActionGroupEntry[] {
  const order: ActionGroup[] = ["progress", "quality", "buff", "repair", "other"];
  return order.map((group) => ({
    group,
    actions: actions
      .filter(
        (action) =>
          GROUP_OF.get(action.id) === group &&
          !UNSUPPORTED.has(action.id) &&
          action.level <= jobLevel &&
          (!action.specialist || specialist),
      )
      .sort((a, b) => a.level - b.level || a.id - b.id),
  }));
}

export function actionIconId(action: ActionRecord, job: number): number {
  return action.icons[String(job)] ?? action.icon;
}

export function macroText(
  steps: readonly number[],
  actionsById: ReadonlyMap<number, ActionRecord>,
): string {
  return steps
    .map((id) => actionsById.get(id)?.name)
    .filter((name): name is string => name !== undefined)
    .map((name) => `/ac "${name}" <wait.3>`)
    .join("\n");
}

export function macroSeconds(steps: number): number {
  return Math.max(0, steps - 1) * 3;
}

const ACTION_ERROR_LABELS: Readonly<Record<string, string>> = {
  Disabled: "動作未啟用",
  StateIsFinal: "製作已結束",
  InsufficientLevels: "等級不足",
  InsufficientCP: "CP 不足",
  UnreliableAction: "需要 100% 成功率（目前不支援）",
  NoRemainingUses: "次數已用完",
  QualityAfterProgress: "已推進展，不能再提升品質",
  ComboRequirementNotMet: "連擊／起始條件未滿足",
  SpecialConditionNotMet: "特殊條件未滿足",
};

export function actionErrorLabel(error: string | undefined): string | undefined {
  return error === undefined ? undefined : (ACTION_ERROR_LABELS[error] ?? error);
}

/** Action ids that the auto-solver options can toggle. */
export const SOLVER_ACTION_IDS = {
  manipulation: 4574,
  heartAndSoul: 100419,
  quickInnovation: 100459,
  trainedEye: 100283,
} as const;
