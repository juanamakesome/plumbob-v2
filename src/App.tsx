import { useState } from "react";
import type { ExtractedSave } from "@/model/types";
import { parseSaveInWorker } from "@/parser/client";

export function App() {
  const [result, setResult] = useState<ExtractedSave | null>(null);
  const [status, setStatus] = useState<string>("Drop a Sims 4 .save file to inspect it locally — nothing leaves your browser.");
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File) {
    setError(null);
    setStatus(`Parsing ${file.name}...`);
    try {
      const buf = await file.arrayBuffer();
      const extracted = await parseSaveInWorker(buf, file.name, (step, pct) => {
        setStatus(`${step} (${pct}%)`);
      });
      setResult(extracted);
      setStatus(
        `Parsed ${extracted.simCount} sims (${extracted.totalSimCount} total in save), ${extracted.householdCount} households, ${extracted.familyGroups.length} family groups.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setStatus("Failed to parse save file.");
    }
  }

  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <h1 className="text-3xl font-bold tracking-tight text-emerald-400">Plumbob Lineage v2</h1>
      <p className="mt-2 text-stone-400">
        100% client-side Sims 4 .save parser &amp; lineage companion. Zero uploads, zero login wall.
      </p>

      <label className="mt-8 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-stone-700 bg-stone-900/60 p-10 transition hover:border-emerald-500">
        <span className="text-sm font-medium text-stone-200">Select a Sims 4 .save file</span>
        <input
          type="file"
          accept=".save"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFile(file);
          }}
        />
      </label>

      <p className="mt-4 text-sm text-stone-300">{status}</p>
      {error && <p className="mt-2 text-sm text-rose-400">{error}</p>}

      {result && (
        <section className="mt-6 rounded-xl border border-stone-800 bg-stone-900/50 p-5">
          <h2 className="text-lg font-semibold text-stone-100">
            Slot {result.saveSlotId} ({result.saveFile})
          </h2>
          <p className="mt-1 text-xs text-stone-400">
            Worlds: {Object.keys(result.worlds).length} · Played households: {result.playedHouseholdCount}
          </p>
        </section>
      )}
    </main>
  );
}
