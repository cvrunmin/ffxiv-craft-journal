import type { SimResult, SimSettingsInput } from "./types.ts";

export interface SimInput {
  readonly settings: SimSettingsInput;
  readonly actions: readonly number[];
  readonly candidates: readonly number[];
}

interface WasmExports {
  readonly memory: WebAssembly.Memory;
  readonly alloc: (length: number) => number;
  readonly dealloc: (pointer: number, length: number) => void;
  readonly simulate: (pointer: number, length: number) => number;
}

let wasmPromise: Promise<WasmExports> | undefined;

/** Load the single-threaded raphael-sim wasm (no COOP/COEP required). */
export function loadRaphaelWasm(): Promise<WasmExports> {
  wasmPromise ??= (async () => {
    const url = new URL("wasm/raphael.wasm", document.baseURI);
    const response = await fetch(url);
    if (!response.ok) throw new Error(`raphael.wasm: HTTP ${response.status}`);
    const bytes = await response.arrayBuffer();
    const { instance } = await WebAssembly.instantiate(bytes, {});
    return instance.exports as unknown as WasmExports;
  })();
  return wasmPromise;
}

export async function simulate(input: SimInput): Promise<SimResult> {
  const wasm = await loadRaphaelWasm();
  const encoded = new TextEncoder().encode(JSON.stringify(input));
  const inputPtr = wasm.alloc(encoded.length);
  new Uint8Array(wasm.memory.buffer, inputPtr, encoded.length).set(encoded);

  const outputPtr = wasm.simulate(inputPtr, encoded.length);
  const view = new DataView(wasm.memory.buffer);
  const length = view.getUint32(outputPtr, true);
  const json = new TextDecoder().decode(
    new Uint8Array(wasm.memory.buffer, outputPtr + 4, length),
  );

  wasm.dealloc(inputPtr, encoded.length);
  wasm.dealloc(outputPtr, length + 4);

  return JSON.parse(json) as SimResult;
}
