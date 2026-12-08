import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const bytes = readFileSync(
  new URL("../../public/wasm/raphael-solver.wasm", import.meta.url),
);
const { instance } = await WebAssembly.instantiate(bytes, {});
const wasm = instance.exports as unknown as {
  readonly memory: WebAssembly.Memory;
  readonly alloc: (length: number) => number;
  readonly dealloc: (pointer: number, length: number) => void;
  readonly solve: (pointer: number, length: number) => number;
};

function call(payload: unknown): unknown {
  const encoded = new TextEncoder().encode(JSON.stringify(payload));
  const inputPtr = wasm.alloc(encoded.length);
  new Uint8Array(wasm.memory.buffer, inputPtr, encoded.length).set(encoded);
  const outputPtr = wasm.solve(inputPtr, encoded.length);
  const view = new DataView(wasm.memory.buffer);
  const length = view.getUint32(outputPtr, true);
  const text = new TextDecoder().decode(
    new Uint8Array(wasm.memory.buffer, outputPtr + 4, length),
  );
  wasm.dealloc(inputPtr, encoded.length);
  wasm.dealloc(outputPtr, length + 4);
  return JSON.parse(text);
}

test("raphael solver wasm returns a valid max-quality rotation", () => {
  const result = call({
    settings: {
      maxCp: 700,
      maxDurability: 80,
      maxProgress: 2838,
      maxQuality: 3000,
      baseProgress: 255,
      baseQuality: 226,
      jobLevel: 100,
      specialist: false,
      stellarSteadyHandCharges: 0,
    },
    disabledActions: [100283],
    allowNonMaxQualitySolutions: true,
  }) as {
    ok: boolean;
    actions: number[];
    quality: number;
    progress: number;
  };

  assert.equal(result.ok, true);
  assert.ok(result.actions.length > 0);
  assert.ok(result.progress >= 2838);
  assert.ok(result.quality >= 3000);
});
