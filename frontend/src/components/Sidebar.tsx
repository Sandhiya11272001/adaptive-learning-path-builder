import { CheckSquare, Flag, FlagOff, Info, Layers, Square } from "lucide-react";
import { useEffect } from "react";

import { useBuilderStore } from "../store";
import type { ComponentItem } from "../types";

const DRAG_MIME = "application/x-alpb-component";

function QuickAddCard({
  icon,
  accent,
  title,
  subtitle,
  onDragStart,
}: {
  icon: React.ReactNode;
  accent: string;
  title: string;
  subtitle: string;
  onDragStart: (event: React.DragEvent) => void;
}) {
  return (
    <div
      draggable
      onDragStart={onDragStart}
      className="flex cursor-grab items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-2.5 shadow-sm transition hover:border-indigo-300 hover:shadow active:cursor-grabbing"
    >
      <div
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-white"
        style={{ backgroundColor: accent }}
      >
        {icon}
      </div>
      <div>
        <div className="text-sm font-medium text-slate-800">{title}</div>
        <div className="text-[11px] leading-tight text-slate-500">{subtitle}</div>
      </div>
    </div>
  );
}

function ComponentCard({ component }: { component: ComponentItem }) {
  const onDragStart = (event: React.DragEvent) => {
    event.dataTransfer.setData(DRAG_MIME, JSON.stringify(component));
    event.dataTransfer.effectAllowed = "move";
  };

  const isAssessment = component.type === "assessment";
  const accent = isAssessment ? "#7e22ce" : "#2563eb";
  const badgeClass = isAssessment
    ? "bg-purple-100 text-purple-700"
    : "bg-blue-100 text-blue-700";

  return (
    <div
      draggable
      onDragStart={onDragStart}
      className="flex cursor-grab items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-3 shadow-sm transition hover:border-indigo-300 hover:shadow active:cursor-grabbing"
    >
      <div
        className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-white"
        style={{ backgroundColor: accent }}
      >
        {isAssessment ? <CheckSquare size={13} /> : <Square size={13} />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${badgeClass}`}>
            {component.type}
          </span>
          <span className="shrink-0 text-[11px] text-slate-400">
            {component.approximateDurationMinutes} min
          </span>
        </div>
        <div className="mt-1 truncate text-sm font-medium text-slate-800">{component.title}</div>
        <div className="mt-0.5 text-xs text-slate-500 line-clamp-2">{component.shortDescription}</div>
      </div>
    </div>
  );
}

function SystemNodeCard({ type }: { type: "start" | "end" }) {
  const onDragStart = (event: React.DragEvent) => {
    event.dataTransfer.setData(DRAG_MIME, JSON.stringify({ systemType: type }));
    event.dataTransfer.effectAllowed = "move";
  };
  const isStart = type === "start";
  return (
    <div
      draggable
      onDragStart={onDragStart}
      className={`flex cursor-grab items-center justify-center gap-1.5 rounded-lg border border-dashed p-2 text-xs font-medium active:cursor-grabbing ${
        isStart
          ? "border-emerald-300 bg-emerald-50 text-emerald-700 hover:border-emerald-400"
          : "border-slate-300 bg-slate-50 text-slate-600 hover:border-slate-400"
      }`}
    >
      {isStart ? <Flag size={13} /> : <FlagOff size={13} />}
      {isStart ? "Start node" : "End node"}
    </div>
  );
}

function SatExamplePanel() {
  return (
    <div className="mx-3.5 mb-3.5 rounded-lg border border-slate-200 bg-white p-3">
      <p className="mb-2 text-xs font-semibold text-slate-700">Example: SAT Adaptive Test</p>
      <div className="space-y-1.5">
        <div className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-600">
          <div className="font-medium text-slate-700">Math Module 1</div>
          <div className="text-slate-400">Regular section</div>
        </div>
        <div className="rounded-md border border-purple-200 bg-purple-50 px-2.5 py-1.5 text-[11px] text-purple-700">
          Math Module 2 (Group)
        </div>
        <div className="ml-3 space-y-1 border-l-2 border-purple-200 pl-2.5">
          <div className="rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11px] text-blue-700">
            <div className="font-medium">Easy Version</div>
            <div className="text-blue-400">If score &lt; 50%</div>
          </div>
          <div className="rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11px] text-blue-700">
            <div className="font-medium">Advanced</div>
            <div className="text-blue-400">If score &ge; 50%</div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Sidebar() {
  const { components, componentsLoading, componentsError, loadComponents } = useBuilderStore();

  useEffect(() => {
    loadComponents();
  }, [loadComponents]);

  const dragStartFor = (payload: object) => (event: React.DragEvent) => {
    event.dataTransfer.setData(DRAG_MIME, JSON.stringify(payload));
    event.dataTransfer.effectAllowed = "move";
  };

  return (
    <aside className="flex h-full w-72 flex-col overflow-y-auto border-r border-slate-200 bg-slate-50">
      <div className="border-b border-slate-200 px-3.5 py-3">
        <h2 className="text-sm font-semibold text-slate-800">Add Components</h2>
        <p className="text-xs text-slate-500">Drag or click to add to canvas</p>
      </div>

      <div className="space-y-2 px-3.5 pt-3">
        <QuickAddCard
          icon={<Square size={13} />}
          accent="#2563eb"
          title="Section"
          subtitle="Add a quiz/assessment section"
          onDragStart={dragStartFor({ quickAdd: "section" })}
        />
        <QuickAddCard
          icon={<Layers size={13} />}
          accent="#9333ea"
          title="Group"
          subtitle="Group sections for conditional routing"
          onDragStart={dragStartFor({ quickAdd: "group" })}
        />
      </div>

      <div className="grid grid-cols-2 gap-2 px-3.5 pt-3">
        <SystemNodeCard type="start" />
        <SystemNodeCard type="end" />
      </div>

      <div className="mb-1 mt-3 border-t border-slate-200 px-3.5 pt-3">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
          Content library
        </p>
      </div>

      <div className="space-y-2 px-3.5 pb-3">
        {componentsLoading && <p className="text-xs text-slate-400">Loading content...</p>}
        {componentsError && (
          <p className="text-xs text-red-500">Couldn't load content: {componentsError}</p>
        )}
        {!componentsLoading &&
          !componentsError &&
          components.map((c) => <ComponentCard key={c.id} component={c} />)}
      </div>

      <div className="mx-3.5 mb-3.5 rounded-lg border border-indigo-100 bg-indigo-50 p-3 text-[11.5px] leading-relaxed text-indigo-900">
        <div className="mb-1 flex items-center gap-1.5 font-semibold">
          <Info size={13} />
          How it works
        </div>
        <ul className="list-disc space-y-1 pl-4">
          <li>Drag a Section or Group onto the canvas</li>
          <li>Use a Group to branch multiple sections where only one is shown</li>
          <li>Set conditions based on a previous section's score</li>
          <li>The system routes learners automatically at runtime</li>
        </ul>
      </div>

      <SatExamplePanel />
    </aside>
  );
}

export { DRAG_MIME };
