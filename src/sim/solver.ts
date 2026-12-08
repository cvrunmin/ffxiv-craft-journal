import type { SolveResult, SolverInput } from "./types.ts";

interface WasmExports {
  readonly memory: WebAssembly.Memory;
  readonly alloc: (length: number) => number;
  readonly dealloc: (pointer: number, length: number) => void;
  readonly solve: (pointer: number, length: number) => number;
}

let wasmPromise: Promise<WasmExports> | undefined;

/** Load the standalone single-threaded raphael-solver wasm. */
export function loadSolverWasm(url: string): Promise<WasmExports> {
  wasmPromise ??= (async () => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`raphael-solver.wasm: HTTP ${response.status}`);
    const bytes = await response.arrayBuffer();
    const { instance } = await WebAssembly.instantiate(bytes, {});
    return instance.exports as unknown as WasmExports;
  })();
  return wasmPromise;
}

export async function solve(input: SolverInput, wasmUrl: string): Promise<SolveResult> {
  const wasm = await loadSolverWasm(wasmUrl);
  const encoded = new TextEncoder().encode(JSON.stringify(input));
  const inputPtr = wasm.alloc(encoded.length);
  new Uint8Array(wasm.memory.buffer, inputPtr, encoded.length).set(encoded);

  const outputPtr = wasm.solve(inputPtr, encoded.length);
  const view = new DataView(wasm.memory.buffer);
  const length = view.getUint32(outputPtr, true);
  const json = new TextDecoder().decode(
    new Uint8Array(wasm.memory.buffer, outputPtr + 4, length),
  );

  wasm.dealloc(inputPtr, encoded.length);
  wasm.dealloc(outputPtr, length + 4);

  return JSON.parse(json) as SolveResult;
}
