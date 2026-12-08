import { solve } from "./solver.ts";
import type { SolveResult, SolverInput } from "./types.ts";

interface SolverRequest {
  readonly requestId: number;
  readonly wasmUrl: string;
  readonly input: SolverInput;
}

interface SolverResponse {
  readonly requestId: number;
  readonly result?: SolveResult;
  readonly error?: string;
}

self.onmessage = async (event: MessageEvent<SolverRequest>) => {
  const { requestId, wasmUrl, input } = event.data;
  try {
    const result = await solve(input, wasmUrl);
    self.postMessage({ requestId, result } satisfies SolverResponse);
  } catch (cause) {
    self.postMessage({
      requestId,
      error: cause instanceof Error ? cause.message : String(cause),
    } satisfies SolverResponse);
  }
};
