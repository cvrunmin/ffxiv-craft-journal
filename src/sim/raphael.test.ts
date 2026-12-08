import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const bytes = readFileSync(new URL("../../public/wasm/raphael.wasm", import.meta.url));
const { instance } = await WebAssembly.instantiate(bytes, {});
const wasm = instance.exports as unknown as {
  readonly memory: WebAssembly.Memory;
  readonly alloc: (length: number) => number;
  readonly dealloc: (pointer: number, length: number) => void;
  readonly simulate: (pointer: number, length: number) => number;
};

function call(payload: unknown): unknown {
  const encoded = new TextEncoder().encode(JSON.stringify(payload));
  const inputPtr = wasm.alloc(encoded.length);
  new Uint8Array(wasm.memory.buffer, inputPtr, encoded.length).set(encoded);
  const outputPtr = wasm.simulate(inputPtr, encoded.length);
  const view = new DataView(wasm.memory.buffer);
  const length = view.getUint32(outputPtr, true);
  const text = new TextDecoder().decode(
    new Uint8Array(wasm.memory.buffer, outputPtr + 4, length),
  );
  wasm.dealloc(inputPtr, encoded.length);
  wasm.dealloc(outputPtr, length + 4);
  return JSON.parse(text);
}

test("raphael wasm simulates a basic synthesis and touch", () => {
  const result = call({
    settings: {
      maxCp: 700,
      maxDurability: 80,
      maxProgress: 3000,
      maxQuality: 12000,
      baseProgress: 236,
      baseQuality: 264,
      jobLevel: 100,
      specialist: false,
      stellarSteadyHandCharges: 0,
    },
    actions: [100001, 100002],
    candidates: [100002, 4631],
  }) as {
    ok: boolean;
    state: { progress: number; quality: number; cp: number };
    previews: Array<{ actionId: number; ok: boolean; state?: { quality: number } }>;
  };

  assert.equal(result.ok, true);
  assert.equal(result.state.progress, 283);
  assert.equal(result.state.quality, 264);
  assert.equal(result.state.cp, 682);
  assert.equal(result.previews.length, 2);
  assert.equal(result.previews[0]?.actionId, 100002);
  assert.equal(result.previews[0]?.ok, true);
});
