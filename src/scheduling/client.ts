import type { ScheduleRequest, ScheduleResponse } from './types';
import type { SolveMessage, SolveReply } from './solver.worker';

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, { resolve: (r: ScheduleResponse) => void; reject: (e: Error) => void }>();

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('./solver.worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (event: MessageEvent<SolveReply>) => {
    const { id, response, error } = event.data;
    const p = pending.get(id);
    if (!p) return;
    pending.delete(id);
    if (response) p.resolve(response);
    else p.reject(new Error(error ?? 'The solver failed.'));
  };
  worker.onerror = (event) => {
    const err = new Error(event.message || 'The solver could not be started.');
    for (const p of pending.values()) p.reject(err);
    pending.clear();
    worker?.terminate();
    worker = null;
  };
  return worker;
}

/** Solves a schedule in the background worker. */
export function requestSchedule(request: ScheduleRequest): Promise<ScheduleResponse> {
  return new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    // Plain JSON copy: reactive Vue proxies cannot be posted to a worker.
    getWorker().postMessage({ id, request: JSON.parse(JSON.stringify(request)) } satisfies SolveMessage);
  });
}
