// Dedicated Web Worker for off-main-thread Sims 4 .save parsing.

import type { ExtractedSave } from "@/model/types";
import { parseSaveFile } from "./extract";

export interface ParseWorkerRequest {
  buffer: ArrayBuffer;
  fileName: string;
  importDepth?: 1 | 2 | 3 | 4;
}

export type ParseWorkerResponse =
  | { type: "progress"; step: string; percent: number }
  | { type: "result"; data: ExtractedSave }
  | { type: "error"; message: string };

self.onmessage = (event: MessageEvent<ParseWorkerRequest>) => {
  const { buffer, fileName, importDepth } = event.data;
  try {
    const bytes = new Uint8Array(buffer);
    const data = parseSaveFile(bytes, {
      fileName,
      importDepth,
      onProgress: (step, percent) => {
        self.postMessage({ type: "progress", step, percent } satisfies ParseWorkerResponse);
      },
    });
    self.postMessage({ type: "result", data } satisfies ParseWorkerResponse);
  } catch (err) {
    self.postMessage({
      type: "error",
      message: err instanceof Error ? err.message : String(err),
    } satisfies ParseWorkerResponse);
  }
};
