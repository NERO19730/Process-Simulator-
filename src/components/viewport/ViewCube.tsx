import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Compass, ChevronDown, ChevronUp } from 'lucide-react';
import { VIEW_PRESETS, VIEW_PRESET_MAP } from '../../core/views';
import type { CornerViewId, FaceViewId, ViewPresetId } from '../../core/types';
import { UI_STRINGS, t } from '../../core/i18n';
import { useSimulatorStore } from '../../core/store';
import { viewportBridge } from '../../core/cameraBus';

const HALF_CUBE_PX = 32;

const FACE_TRANSFORMS: Record<FaceViewId, string> = {
  front: `translateZ(${HALF_CUBE_PX}px)`,
  back: `rotateY(180deg) translateZ(${HALF_CUBE_PX}px)`,
  right: `rotateY(90deg) translateZ(${HALF_CUBE_PX}px)`,
  left: `rotateY(-90deg) translateZ(${HALF_CUBE_PX}px)`,
  top: `rotateX(90deg) translateZ(${HALF_CUBE_PX}px)`,
  bottom: `rotateX(-90deg) translateZ(${HALF_CUBE_PX}px)`,
};

const CORNER_COORDS: Array<{ id: CornerViewId; sx: number; sy: number; sz: number }> = [
  { id: 'iso_f_r_t', sx: 1, sy: 1, sz: 1 },
  { id: 'iso_f_l_t', sx: -1, sy: 1, sz: 1 },
  { id: 'iso_b_r_t', sx: 1, sy: 1, sz: -1 },
  { id: 'iso_b_l_t', sx: -1, sy: 1, sz: -1 },
  { id: 'iso_f_r_b', sx: 1, sy: -1, sz: 1 },
  { id: 'iso_f_l_b', sx: -1, sy: -1, sz: 1 },
  { id: 'iso_b_r_b', sx: 1, sy: -1, sz: -1 },
  { id: 'iso_b_l_b', sx: -1, sy: -1, sz: -1 },
];

/**
 * Interactive 14-View CAD ViewCube (6 Orthographic Faces + 8 Isometric Corners).
 * Uses CSS 3D matrix3d synced directly from the single WebGL camera quaternion
 * so zero extra WebGL <Canvas> contexts are created (Guardrail #10).
 */
export const ViewCube: React.FC = () => {
  const cubeRef = useRef<HTMLDivElement | null>(null);
  const lang = useSimulatorStore((s) => s.lang);
  const activeView = useSimulatorStore((s) => s.activeView);
  const projection = useSimulatorStore((s) => s.projection);
  const snapToView = useSimulatorStore((s) => s.snapToView);
  const toggleProjection = useSimulatorStore((s) => s.toggleProjection);
  const [matrixOpen, setMatrixOpen] = useState(false);

  const ui = UI_STRINGS[lang];

  useEffect(() => {
    const invQuat = new THREE.Quaternion();
    const rotMat = new THREE.Matrix4();

    return viewportBridge.subscribeOrientation((camQuat) => {
      const el = cubeRef.current;
      if (!el) return;

      invQuat.copy(camQuat).invert();
      rotMat.makeRotationFromQuaternion(invQuat);
      const e = rotMat.elements;

      // Convert Three.js (+Y up) view rotation into CSS 3D (+Y down): M_css = S_flip * M_view * S_flip
      const m00 = e[0];
      const m01 = -e[1];
      const m02 = e[2];

      const m10 = -e[4];
      const m11 = e[5];
      const m12 = -e[6];

      const m20 = e[8];
      const m21 = -e[9];
      const m22 = e[10];

      el.style.transform = `matrix3d(${m00},${m01},${m02},0,${m10},${m11},${m12},0,${m20},${m21},${m22},0,0,0,0,1)`;
    });
  }, []);

  const faces = VIEW_PRESETS.filter((v) => v.kind === 'face');
  const corners = VIEW_PRESETS.filter((v) => v.kind === 'corner');

  const handleSelect = (id: ViewPresetId) => {
    snapToView(id);
  };

  return (
    <div
      data-testid="viewcube-widget"
      className="pointer-events-auto flex flex-col items-end gap-1.5 select-none"
    >
      {/* Interactive 3D Cube Housing */}
      <div className="flex flex-col items-center rounded-xl border border-slate-300/90 bg-white/90 px-3 pt-2.5 pb-2 shadow-md backdrop-blur-sm">
        <div className="mb-1 flex w-full items-center justify-between gap-2 text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
          <span className="flex items-center gap-1">
            <Compass className="h-3 w-3 text-sky-600" />
            {t(VIEW_PRESET_MAP[activeView].shortLabel, lang)}
          </span>
          <button
            type="button"
            data-testid="projection-pill"
            onClick={toggleProjection}
            className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-700 hover:border-sky-500 hover:bg-sky-50 hover:text-sky-700 cursor-pointer"
          >
            {projection === 'perspective' ? ui.perspective : ui.orthographic}
          </button>
        </div>

        {/* CSS 3D Scene */}
        <div
          className="relative my-2 flex h-[86px] w-[86px] items-center justify-center"
          style={{ perspective: '320px' }}
        >
          <div
            ref={cubeRef}
            className="relative h-[64px] w-[64px]"
            style={{ transformStyle: 'preserve-3d' }}
          >
            {/* 6 Orthographic Faces */}
            {(Object.keys(FACE_TRANSFORMS) as FaceViewId[]).map((faceId) => {
              const preset = VIEW_PRESET_MAP[faceId];
              const isActive = activeView === faceId;
              return (
                <button
                  key={faceId}
                  type="button"
                  data-cube-face={faceId}
                  title={t(preset.label, lang)}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSelect(faceId);
                  }}
                  style={{
                    transform: FACE_TRANSFORMS[faceId],
                    backfaceVisibility: 'hidden',
                  }}
                  className={`absolute inset-0 flex items-center justify-center border text-[10px] font-extrabold tracking-wide transition-colors cursor-pointer ${
                    isActive
                      ? 'border-sky-600 bg-sky-100/95 text-sky-900'
                      : 'border-slate-400 bg-slate-100/95 text-slate-700 hover:bg-sky-50 hover:text-sky-700'
                  }`}
                >
                  {t(preset.shortLabel, lang)}
                </button>
              );
            })}

            {/* 8 Isometric Corner Hotspots directly on cube vertices */}
            {CORNER_COORDS.map(({ id, sx, sy, sz }) => {
              const preset = VIEW_PRESET_MAP[id];
              const isActive = activeView === id;
              const x = sx * HALF_CUBE_PX;
              const y = -sy * HALF_CUBE_PX;
              const z = sz * HALF_CUBE_PX;
              return (
                <button
                  key={id}
                  type="button"
                  data-cube-corner={id}
                  title={t(preset.label, lang)}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSelect(id);
                  }}
                  style={{
                    transform: `translate3d(${x}px, ${y}px, ${z}px)`,
                  }}
                  className={`absolute top-1/2 left-1/2 -mt-2 -ml-2 h-4 w-4 rounded-full border transition-transform hover:scale-125 cursor-pointer ${
                    isActive
                      ? 'border-white bg-sky-600 shadow ring-2 ring-sky-400'
                      : 'border-slate-600 bg-amber-400/95 hover:bg-sky-500 hover:border-white'
                  }`}
                  aria-label={t(preset.label, lang)}
                />
              );
            })}
          </div>
        </div>

        {/* Expandable 14-View Direct Snap Matrix */}
        <button
          type="button"
          data-testid="toggle-14view-matrix"
          onClick={() => setMatrixOpen((v) => !v)}
          className="mt-0.5 flex w-full items-center justify-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-600 hover:border-sky-400 hover:text-sky-700 cursor-pointer"
        >
          <span>{ui.viewCubeHeader}</span>
          {matrixOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        </button>
      </div>

      {/* 14-View Quick Snap Panel (all 6 faces + 8 isometric corners in 1 click) */}
      {matrixOpen && (
        <div
          data-testid="viewcube-14-panel"
          className="w-56 rounded-xl border border-slate-300/90 bg-white/95 p-2.5 shadow-lg backdrop-blur-sm"
        >
          <div className="mb-1 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
            {ui.facesGroup} (6)
          </div>
          <div className="mb-2 grid grid-cols-3 gap-1">
            {faces.map((preset) => (
              <button
                key={preset.id}
                type="button"
                data-view-preset={preset.id}
                onClick={() => handleSelect(preset.id)}
                className={`rounded border px-1.5 py-1 text-[10px] font-semibold transition-colors cursor-pointer ${
                  activeView === preset.id
                    ? 'border-sky-600 bg-sky-600 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-sky-400 hover:bg-sky-50'
                }`}
              >
                {t(preset.shortLabel, lang)}
              </button>
            ))}
          </div>

          <div className="mb-1 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
            {ui.cornersGroup} (8)
          </div>
          <div className="grid grid-cols-2 gap-1">
            {corners.map((preset) => (
              <button
                key={preset.id}
                type="button"
                data-view-preset={preset.id}
                onClick={() => handleSelect(preset.id)}
                className={`rounded border px-1.5 py-1 text-[10px] font-semibold transition-colors cursor-pointer ${
                  activeView === preset.id
                    ? 'border-sky-600 bg-sky-600 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-sky-400 hover:bg-sky-50'
                }`}
              >
                {t(preset.shortLabel, lang)}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
