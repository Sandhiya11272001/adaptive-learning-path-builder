import { CanvasBuilder } from "./components/CanvasBuilder";
import { PropertiesPanel } from "./components/PropertiesPanel";
import { Sidebar } from "./components/Sidebar";
import { Toolbar } from "./components/Toolbar";
import { useBuilderStore } from "./store";

export default function App() {
  const previewMode = useBuilderStore((s) => s.previewMode);

  return (
    <div className="flex h-screen w-screen flex-col bg-slate-100">
      <Toolbar />
      <div className="flex min-h-0 flex-1">
        {!previewMode && <Sidebar />}
        <main className="relative min-w-0 flex-1">
          <CanvasBuilder />
        </main>
        {!previewMode && <PropertiesPanel />}
      </div>
    </div>
  );
}
