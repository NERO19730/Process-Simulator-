import React from 'react';
import { useSimulatorStore } from './core/store';
import { useActiveEquipmentBundle } from './equipment/registry';
import { Header } from './components/studio/Header';
import { ControlPanel } from './components/studio/ControlPanel';
import { CompareModal } from './components/studio/CompareModal';
import { MetricsBar } from './components/studio/MetricsBar';
import { PlaybackBar } from './components/studio/PlaybackBar';
import { SpecInspector } from './components/studio/SpecInspector';
import { VendorReferencesDrawer } from './components/studio/VendorReferencesDrawer';
import { SceneViewport } from './components/viewport/SceneViewport';
import { ViewCube } from './components/viewport/ViewCube';

export const App: React.FC = () => {
  const presentationMode = useSimulatorStore((s) => s.presentationMode);
  const { descriptor, warnings } = useActiveEquipmentBundle();

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#F4F7FA] text-slate-900">
      <Header descriptor={descriptor} />

      {/* Full-bleed 3D CAD Stage with floating focus-first HUD overlays */}
      <main className="relative flex-1 overflow-hidden">
        <SceneViewport descriptor={descriptor} />

        {/* Top-Left Compact 3-KPI Glass Pill */}
        {!presentationMode && (
          <div className="pointer-events-none absolute top-3 left-3 right-36 z-[35]">
            <MetricsBar
              metrics={descriptor.metrics}
              utilities={descriptor.utilities}
              warnings={warnings}
            />
          </div>
        )}

        {/* Top-Right Compact ViewCube Companion Pill (directly below WebGL 3D ViewCube3D) */}
        <div className="pointer-events-none absolute top-[132px] right-3 z-30">
          <ViewCube />
        </div>

        {/* Left Collapsible Tabbed Control Drawer (Setup / View / Specs) */}
        {!presentationMode && <ControlPanel descriptor={descriptor} />}

        {/* Right Contextual Floating Spec Card (visible ONLY when a subassembly is selected) */}
        {!presentationMode && <SpecInspector specs={descriptor.specs} />}

        {/* Right Link-Only Real-OEM Vendor References Drawer (available in both normal & Presentation Mode) */}
        <VendorReferencesDrawer descriptor={descriptor} />

        {/* Bottom-Center Transport & Quick-Annotation Dock (slimmed automatically in Presentation Mode) */}
        <div className="pointer-events-none absolute right-0 bottom-3.5 left-0 z-30 flex justify-center px-3">
          <PlaybackBar
            flowDirection={descriptor.flowDirection}
            vendorRefsCount={descriptor.vendorReferences.length}
          />
        </div>

        {/* Scenario Snapshot Compare Modal */}
        <CompareModal descriptor={descriptor} />
      </main>
    </div>
  );
};

export default App;
