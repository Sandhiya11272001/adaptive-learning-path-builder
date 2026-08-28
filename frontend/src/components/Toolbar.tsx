import { FolderOpen, Play, Save } from "lucide-react";
import { useState } from "react";

import { useBuilderStore } from "../store";

export function Toolbar() {
  const {
    name,
    status,
    pathId,
    previewMode,
    setPreviewMode,
    isSaving,
    lastError,
    lastSavedAt,
    setMeta,
    savePath,
    loadPath,
    newPath,
  } = useBuilderStore();
  const [loadId, setLoadId] = useState("");
  const [showLoad, setShowLoad] = useState(false);

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="flex items-center justify-between px-4 py-3">
        <div>
          <div className="flex items-center gap-2">
            <input
              className="border-none bg-transparent p-0 text-base font-semibold text-slate-800 focus:outline-none focus:ring-0"
              value={name}
              onChange={(e) => setMeta({ name: e.target.value })}
            />
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                status === "published"
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-slate-100 text-slate-500"
              }`}
            >
              {status}
            </span>
          </div>
          <p className="text-xs text-slate-400">
            Create conditional adaptive flows with branching logic
            {pathId ? ` \u00b7 ID: ${pathId}` : ""}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {lastError && <span className="max-w-xs truncate text-xs text-red-500">{lastError}</span>}
          {!lastError && lastSavedAt && <span className="text-xs text-emerald-600">Saved</span>}

          <div className="flex items-center gap-1 rounded-md bg-slate-100 p-0.5">
            <button
              className={`rounded px-3 py-1 text-xs font-medium transition ${
                !previewMode ? "bg-white text-slate-800 shadow-sm" : "text-slate-500 hover:text-slate-700"
              }`}
              onClick={() => setPreviewMode(false)}
            >
              Builder
            </button>
            <button
              className={`rounded px-3 py-1 text-xs font-medium transition ${
                previewMode ? "bg-white text-slate-800 shadow-sm" : "text-slate-500 hover:text-slate-700"
              }`}
              onClick={() => setPreviewMode(true)}
            >
              Preview
            </button>
          </div>

          <div className="relative">
            <button
              className="flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              onClick={() => setShowLoad((v) => !v)}
            >
              <FolderOpen size={15} />
              Load
            </button>
            {showLoad && (
              <div className="absolute right-0 z-20 mt-1.5 flex w-56 flex-col gap-1.5 rounded-md border border-slate-200 bg-white p-2 shadow-lg">
                <input
                  autoFocus
                  className="rounded-md border border-slate-300 px-2 py-1 text-xs focus:border-indigo-400 focus:outline-none"
                  placeholder="Path id"
                  value={loadId}
                  onChange={(e) => setLoadId(e.target.value)}
                />
                <button
                  className="rounded-md bg-slate-900 px-2 py-1 text-xs font-medium text-white hover:bg-slate-800"
                  onClick={() => {
                    if (loadId) loadPath(loadId);
                    setShowLoad(false);
                  }}
                >
                  Load path
                </button>
                <button
                  className="rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-500 hover:bg-slate-50"
                  onClick={() => {
                    newPath();
                    setShowLoad(false);
                  }}
                >
                  Start a new path
                </button>
              </div>
            )}
          </div>

          <button
            className="flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            disabled={isSaving}
            onClick={() => savePath("draft")}
          >
            <Save size={15} />
            Save Draft
          </button>
          <button
            className="flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            disabled={isSaving}
            onClick={() => savePath("published")}
          >
            <Play size={15} />
            Publish
          </button>
        </div>
      </div>
    </header>
  );
}
