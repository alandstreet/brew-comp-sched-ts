/// <reference lib="webworker" />
/**
 * Runs HiGHS (compiled to WebAssembly) off the main thread so the UI stays responsive
 * during a solve.
 */
import highsLoader from 'highs';
import highsWasmUrl from 'highs/runtime?url';
import { solveSchedule, type HighsLike } from './solve';
import type { ScheduleRequest, ScheduleResponse } from './types';

export interface SolveMessage {
  id: number;
  request: ScheduleRequest;
}
export interface SolveReply {
  id: number;
  response?: ScheduleResponse;
  error?: string;
}

// highs-js can be left in a bad state after a failed solve, so a fresh instance is
// created for each request. The .wasm file itself is cached by the browser.
async function loadHighs(): Promise<HighsLike> {
  return (await highsLoader({ locateFile: () => highsWasmUrl })) as unknown as HighsLike;
}

self.onmessage = async (event: MessageEvent<SolveMessage>) => {
  const { id, request } = event.data;
  try {
    const highs = await loadHighs();
    const response = solveSchedule(request, highs);
    (self as unknown as DedicatedWorkerGlobalScope).postMessage({ id, response } satisfies SolveReply);
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    (self as unknown as DedicatedWorkerGlobalScope).postMessage({ id, error } satisfies SolveReply);
  }
};
