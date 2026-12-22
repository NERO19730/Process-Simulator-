import React from 'react';
import { Layers, RotateCcw, Sliders, Sparkles, Calculator } from 'lucide-react';
import { UI_STRINGS, t } from '../../core/i18n';
import { formatLengthMm, formatNumber } from '../../core/units';
import { useSimulatorStore } from '../../core/store';
import { FLOW_WRAPPER_PRESETS } from '../../equipment/flow-wrapper/schema';
import { calculateFlowWrapperMetrics } from '../../equipment/flow-wrapper/formulas';

interface SliderRowProps {
  label: string;
  valueDisplay: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  disabled?: boolean;
  badge?: string;
  testId?: string;
  onChange: (val: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({
  label,
  valueDisplay,
  value,
  min,
  max,
  step = 1,
  disabled = false,
  badge,
  testId,
  onChange,
}) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between gap-1 text-xs">
      <span className="font-medium text-slate-700">{label}</span>
      <span className="flex items-center gap-1.5 font-mono font-semibold text-slate-900">
        {badge && (
          <span className="rounded bg-sky-100 px-1.5 py-0.2 text-[10px] font-sans font-bold text-sky-700">
            {badge}
          </span>
        )}
        {valueDisplay}
      </span>
    </div>
    <input
      type="range"
      data-testid={testId}
      min={min}
      max={max}
      step={step}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(Number(e.target.value))}
      className={`h-1.5 w-full appearance-none rounded-lg accent-sky-600 ${
        disabled ? 'bg-slate-200 cursor-not-allowed opacity-65' : 'bg-slate-200 cursor-pointer'
      }`}
    />
  </div>
);

export const ControlPanel: React.FC = () => {
  const lang = useSimulatorStore((s) => s.lang);
  const units = useSimulatorStore((s) => s.units);
  const params = useSimulatorStore((s) => s.flowWrapperParams);
  const updateParams = useSimulatorStore((s) => s.updateFlowWrapperParams);
  const setPlaybackSpeed = useSimulatorStore((s) => s.setPlaybackSpeed);
  const resetDefaults = useSimulatorStore((s) => s.resetActiveEquipmentParams);
  const showSpecPins = useSimulatorStore((s) => s.showSpecPins);
  const setShowSpecPins = useSimulatorStore((s) => s.setShowSpecPins);
  const showPorts = useSimulatorStore((s) => s.showPorts);
  const setShowPorts = useSimulatorStore((s) => s.setShowPorts);

  const ui = UI_STRINGS[lang];
  const derived = calculateFlowWrapperMetrics(params);

  return (
    <aside
      data-testid="control-panel"
      className="z-10 flex h-full w-80 shrink-0 flex-col border-r border-slate-300 bg-white/95 backdrop-blur-xs"
    >
      <div className="flex-1 space-y-4 overflow-y-auto p-3.5">
        {/* 1. Industry Presets */}
        <section>
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
            <Sparkles className="h-3.5 w-3.5 text-sky-600" />
            <span>{ui.presetsTitle}</span>
          </div>
          <div className="space-y-1.5">
            {FLOW_WRAPPER_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                data-preset-id={preset.id}
                onClick={() => {
                  updateParams(preset.params);
                  if (preset.playbackSpeed) {
                    setPlaybackSpeed(preset.playbackSpeed);
                  }
                }}
                className="w-full rounded-lg border border-slate-200 bg-slate-50/80 px-2.5 py-2 text-left transition-all hover:border-sky-400 hover:bg-sky-50/60 cursor-pointer"
              >
                <div className="text-xs font-bold text-slate-800">{t(preset.name, lang)}</div>
                <div className="mt-0.5 text-[11px] text-slate-500 leading-snug">
                  {t(preset.description, lang)}
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* 2. Unidirectional Reverse Solver */}
        <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-3">
          <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-600 uppercase">
            <Calculator className="h-3.5 w-3.5 text-sky-600" />
            <span>{ui.solverTitle}</span>
          </div>

          <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-white p-1">
            <button
              type="button"
              data-solver-mode="bySpeed"
              onClick={() => updateParams({ solverMode: 'bySpeed' })}
              className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                params.solverMode === 'bySpeed'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {lang === 'zh' ? '定速度 → 算班产' : 'Speed → Output'}
            </button>
            <button
              type="button"
              data-solver-mode="byShiftOutput"
              onClick={() => updateParams({ solverMode: 'byShiftOutput' })}
              className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                params.solverMode === 'byShiftOutput'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {lang === 'zh' ? '定班产 → 反推速度' : '8h Target → Speed'}
            </button>
          </div>

          {params.solverMode === 'bySpeed' ? (
            <SliderRow
              testId="slider-speedPpm"
              label={lang === 'zh' ? '包装速度 (ppm)' : 'Machine Speed'}
              valueDisplay={`${params.speedPpm} ppm`}
              value={params.speedPpm}
              min={20}
              max={300}
              step={5}
              onChange={(v) => updateParams({ speedPpm: v })}
            />
          ) : (
            <>
              <SliderRow
                testId="slider-targetShiftPacks"
                label={lang === 'zh' ? '目标 8h 有效班产' : 'Target 8h Shift Output'}
                valueDisplay={`${formatNumber(params.targetShiftPacks)} pks`}
                value={params.targetShiftPacks}
                min={9600}
                max={144000}
                step={1200}
                onChange={(v) => updateParams({ targetShiftPacks: v })}
              />
              <SliderRow
                label={lang === 'zh' ? '反推所需速度' : 'Required Line Speed'}
                valueDisplay={`${derived.effectiveSpeedPpm.toFixed(0)} ppm`}
                value={Math.round(derived.effectiveSpeedPpm)}
                min={20}
                max={300}
                disabled
                badge={ui.solvedBadge}
                onChange={() => {}}
              />
            </>
          )}

          <SliderRow
            testId="slider-efficiencyPct"
            label={lang === 'zh' ? '综合效率系数 (OEE)' : 'Line OEE Efficiency'}
            valueDisplay={`${params.efficiencyPct}%`}
            value={params.efficiencyPct}
            min={50}
            max={100}
            step={1}
            onChange={(v) => updateParams({ efficiencyPct: v })}
          />
        </section>

        {/* 3. Product & Seal Geometry */}
        <section className="space-y-2.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
            <Sliders className="h-3.5 w-3.5 text-sky-600" />
            <span>{ui.parametersTitle}</span>
          </div>

          <SliderRow
            testId="slider-productLength"
            label={lang === 'zh' ? '产品长度 L' : 'Product Length (L)'}
            valueDisplay={formatLengthMm(params.productLength, units)}
            value={params.productLength}
            min={60}
            max={300}
            step={5}
            onChange={(v) => updateParams({ productLength: v })}
          />

          <SliderRow
            testId="slider-productWidth"
            label={lang === 'zh' ? '产品宽度 W' : 'Product Width (W)'}
            valueDisplay={formatLengthMm(params.productWidth, units)}
            value={params.productWidth}
            min={30}
            max={160}
            step={2}
            onChange={(v) => updateParams({ productWidth: v })}
          />

          <SliderRow
            testId="slider-productHeight"
            label={lang === 'zh' ? '产品高度 H' : 'Product Height (H)'}
            valueDisplay={formatLengthMm(params.productHeight, units)}
            value={params.productHeight}
            min={10}
            max={80}
            step={2}
            onChange={(v) => updateParams({ productHeight: v })}
          />

          <div className="pt-1">
            <div className="mb-1 text-xs font-medium text-slate-700">
              {lang === 'zh' ? '封口折角型式' : 'End-Seal Style'}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(['pillow', 'gusseted'] as const).map((style) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => updateParams({ sealStyle: style })}
                  className={`rounded-md border px-2 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    params.sealStyle === style
                      ? 'border-sky-600 bg-sky-50 text-sky-800'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                  }`}
                >
                  {style === 'pillow'
                    ? lang === 'zh'
                      ? '标准枕式封口'
                      : 'Pillow Pack'
                    : lang === 'zh'
                      ? '插角折边袋'
                      : 'Gusseted Tuck'}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* 4. Exploded View & Cutaway Opacity */}
        <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-600 uppercase">
              <Layers className="h-3.5 w-3.5 text-sky-600" />
              {ui.visualizationTitle}
            </span>
            <div className="flex gap-1">
              {[0, 50, 100].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  data-explode-quick={pct}
                  onClick={() => updateParams({ explode: pct })}
                  className={`rounded px-1.5 py-0.5 text-[10px] font-mono font-bold cursor-pointer ${
                    params.explode === pct
                      ? 'bg-sky-600 text-white'
                      : 'bg-white text-slate-600 border border-slate-200 hover:border-sky-400'
                  }`}
                >
                  {pct}%
                </button>
              ))}
            </div>
          </div>

          <SliderRow
            testId="slider-explode"
            label={ui.explodeLabel}
            valueDisplay={`${params.explode}%`}
            value={params.explode}
            min={0}
            max={100}
            step={1}
            onChange={(v) => updateParams({ explode: v })}
          />

          <SliderRow
            testId="slider-guardOpacity"
            label={ui.guardOpacityLabel}
            valueDisplay={`${params.guardOpacity}%`}
            value={params.guardOpacity}
            min={0}
            max={100}
            step={1}
            onChange={(v) => updateParams({ guardOpacity: v })}
          />

          <SliderRow
            testId="slider-filmOpacity"
            label={lang === 'zh' ? '包装薄膜不透明度' : 'Packaging Film Opacity'}
            valueDisplay={`${params.filmOpacity}%`}
            value={params.filmOpacity}
            min={0}
            max={100}
            step={1}
            onChange={(v) => updateParams({ filmOpacity: v })}
          />

          <div className="flex flex-col gap-1.5 pt-1 text-xs text-slate-700">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showSpecPins}
                onChange={(e) => setShowSpecPins(e.target.checked)}
                className="rounded accent-sky-600"
              />
              <span>{ui.showSpecPins}</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showPorts}
                onChange={(e) => setShowPorts(e.target.checked)}
                className="rounded accent-sky-600"
              />
              <span>{ui.showPorts}</span>
            </label>
          </div>
        </section>
      </div>

      {/* Footer Reset */}
      <div className="border-t border-slate-200 p-2.5">
        <button
          type="button"
          onClick={resetDefaults}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 py-1.5 text-xs font-semibold text-slate-700 hover:border-slate-400 hover:bg-slate-100 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>{ui.resetDefaults}</span>
        </button>
      </div>
    </aside>
  );
};
