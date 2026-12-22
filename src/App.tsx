import React from 'react';
import { useSimulatorStore } from './core/store';
import { useActiveEquipmentBundle } from './equipment/registry';
import { Header } from './components/studio/Header';
import { ControlPanel } from './components/studio/ControlPanel';
import { MetricsBar } from './components/studio/MetricsBar';
import { PlaybackBar } from './components/studio/PlaybackBar';
import { SpecInspector } from './components/studio/SpecInspector';
import { SceneViewport } from './components/viewport/SceneViewport';
import { ViewCube } from './components/viewport/ViewCube';

export const App: React.FC = () => {
  const presentationMode = useSimulatorStore((s) => s.presentationMode);
  const { descriptor, warnings } = useActiveEquipmentBundle();

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-slate-100 text-slate-900">
      <Header />

      {/* Full-width Engineering KPI & Soft Advisory Strip (zero overlap with 3D ViewCube) */}
      <MetricsBar metrics={descriptor.metrics} warnings={warnings} />

      <div className="relative flex flex-1 overflow-hidden">
        {!presentationMode && <ControlPanel />}

        {/* Central 3D CAD Stage (Single WebGL <Canvas> + HUD Overlays) */}
        <main className="relative flex-1 overflow-hidden">
          <SceneViewport descriptor={descriptor} />

          {/* Top-Right Interactive 14-View CAD ViewCube (z-40 above 3D Html Pins) */}
          <div className="pointer-events-none absolute top-3 right-3 z-40">
            <ViewCube />
          </div>

          {/* Bottom-Center Transport & Flow Direction Bar */}
          <div className="pointer-events-none absolute right-0 bottom-3.5 left-0 z-30 flex justify-center px-3">
            <PlaybackBar flowDirection={descriptor.flowDirection} />
          </div>
        </main>

        {!presentationMode && (
          <SpecInspector
            specs={descriptor.specs}
            ports={descriptor.ports}
            flowDirection={descriptor.flowDirection}
          />
        )}
      </div>
    </div>
  );
};

export default App;
