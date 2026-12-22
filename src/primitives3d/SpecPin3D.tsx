import React from 'react';
import { Html } from '@react-three/drei';
import type { Language, SubassemblySpec } from '../core/types';
import { t } from '../core/i18n';

const CIRCLED_NUMERALS = ['⓪', '①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'];

export interface SpecPin3DProps {
  spec: SubassemblySpec;
  lang: Language;
  position: [number, number, number];
  selected: boolean;
  visible: boolean;
  onSelect: (specId: string) => void;
}

/**
 * Guardrail #7: Must be mounted as a child inside the target subassembly's 3D <group>,
 * so it automatically tracks exploded offsets and L2R/R2L flowSign positions.
 */
export const SpecPin3D: React.FC<SpecPin3DProps> = ({
  spec,
  lang,
  position,
  selected,
  visible,
  onSelect,
}) => {
  if (!visible) return null;

  const badge = CIRCLED_NUMERALS[spec.index] ?? `(${spec.index})`;

  return (
    <group position={position}>
      <Html center zIndexRange={[8, 0]} style={{ pointerEvents: 'auto' }}>
        <button
          type="button"
          data-spec-pin={spec.id}
          onClick={(e) => {
            e.stopPropagation();
            onSelect(spec.id);
          }}
          title={t(spec.name, lang)}
          className={`group flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-semibold shadow-sm transition-all select-none whitespace-nowrap cursor-pointer ${
            selected
              ? 'border-sky-600 bg-slate-900 text-white ring-2 ring-sky-400/60 scale-105'
              : 'border-slate-300 bg-white/95 text-slate-800 hover:border-sky-500 hover:bg-sky-50'
          }`}
        >
          <span
            className="inline-block h-2.5 w-2.5 rounded-full shrink-0 border border-slate-700/30"
            style={{ backgroundColor: spec.colorHex }}
          />
          <span>{badge}</span>
          <span
            className={`max-w-[140px] truncate text-[11px] font-medium ${
              selected ? 'inline text-sky-200' : 'hidden group-hover:inline text-slate-600'
            }`}
          >
            {t(spec.name, lang)}
          </span>
        </button>
      </Html>
    </group>
  );
};
