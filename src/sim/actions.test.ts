import assert from "node:assert/strict";
import { test } from "node:test";

import {
  buildActionGroups,
  groupLabel,
  macroSeconds,
  macroText,
} from "./actions.ts";
import type { ActionRecord } from "../types.ts";

function action(overrides: Partial<ActionRecord> & Pick<ActionRecord, "id" | "name">): ActionRecord {
  return {
    description: "",
    icon: 0,
    icons: {},
    level: 1,
    cost: 0,
    specialist: false,
    ...overrides,
  };
}

const actions: ActionRecord[] = [
  action({ id: 100001, name: "製作", level: 1 }),
  action({ id: 100002, name: "加工", level: 5 }),
  action({ id: 4631, name: "儉約", level: 15 }),
  action({ id: 100395, name: "設計變動", level: 55, specialist: true }),
  action({ id: 100419, name: "專心致志", level: 86, specialist: true }),
];

test("buildActionGroups filters level and unsupported specialist actions", () => {
  const groups = buildActionGroups(actions, 20, false);
  const names = groups.flatMap((group) => group.actions.map((entry) => entry.name));
  assert.deepEqual(names, ["製作", "加工", "儉約"]);
  assert.equal(groups.find((group) => group.group === "buff")?.actions[0]?.name, "儉約");
});

test("specialist actions appear only when enabled", () => {
  const names = buildActionGroups(actions, 100, true)
    .flatMap((group) => group.actions.map((entry) => entry.name));
  assert.ok(names.includes("專心致志"));
  assert.ok(!names.includes("設計變動"));
});

test("macro text and time", () => {
  const map = new Map(actions.map((entry) => [entry.id, entry]));
  assert.equal(
    macroText([100001, 100002], map),
    '/ac "製作" <wait.3>\n/ac "加工" <wait.3>',
  );
  assert.equal(macroSeconds(2), 3);
  assert.equal(groupLabel("progress"), "進展");
});
