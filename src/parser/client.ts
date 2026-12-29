// Promise wrapper around the dedicated .save parser Web Worker with hard timeout.

import type { ExtractedSave } from "@/model/types";
import type { ParseWorkerRequest, ParseWorkerResponse } from "./worker";

const DEFAULT_PARSE_TIMEOUT_MS = 60_000;

export function parseSaveInWorker(
  buffer: ArrayBuffer,
  fileName: string,
  onProgress?: (step: string, percent: number) => void,
  options: { importDepth?: 1 | 2 | 3 | 4; timeoutMs?: number } = {},
): Promise<ExtractedSave> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    const timeoutMs = options.timeoutMs ?? DEFAULT_PARSE_TIMEOUT_MS;

    const timer = globalThis.setTimeout(() => {
      worker.terminate();
      reject(new Error(`Save parsing timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    const cleanup = () => {
      globalThis.clearTimeout(timer);
      worker.terminate();
    };

    worker.onmessage = (event: MessageEvent<ParseWorkerResponse>) => {
      const msg = event.data;
      if (msg.type === "progress") {
        onProgress?.(msg.step, msg.percent);
      } else if (msg.type === "result") {
        cleanup();
        resolve(msg.data);
      } else if (msg.type === "error") {
        cleanup();
        reject(new Error(msg.message));
      }
    };

    worker.onerror = (err) => {
      cleanup();
      reject(new Error(err.message || "Worker execution error"));
    };

    const req: ParseWorkerRequest = {
      buffer,
      fileName,
      importDepth: options.importDepth,
    };
    worker.postMessage(req, [buffer]);
  });
}
