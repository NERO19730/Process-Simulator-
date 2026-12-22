import React from 'react';
import { Calculator, Grid3X3, Layers, RotateCcw, Sliders, Sparkles } from 'lucide-react';
import { UI_STRINGS, t } from '../../core/i18n';
import {
  formatLengthM,
  formatLengthMm,
  formatNumber,
  formatTempC,
  formatVolumeM3,
} from '../../core/units';
import { useSimulatorStore } from '../../core/store';
import { FLOW_WRAPPER_PRESETS } from '../../equipment/flow-wrapper/schema';
import { calculateFlowWrapperMetrics } from '../../equipment/flow-wrapper/formulas';
import { BIODIGESTER_PRESETS } from '../../equipment/biodigester/schema';
import { calculateBiodigesterMetrics } from '../../equipment/biodigester/formulas';
import { CASE_PACKER_PRESETS } from '../../equipment/case-packer/schema';
import { calculateCasePackerMetrics } from '../../equipment/case-packer/formulas';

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

const FlowWrapperControls: React.FC = () => {
  const lang = useSimulatorStore((s) => s.lang);
  const units = useSimulatorStore((s) => s.units);
  const params = useSimulatorStore((s) => s.flowWrapperParams);
  const updateParams = useSimulatorStore((s) => s.updateFlowWrapperParams);
  const setPlaybackSpeed = useSimulatorStore((s) => s.setPlaybackSpeed);

  const ui = UI_STRINGS[lang];
  const derived = calculateFlowWrapperMetrics(params);

  return (
    <>
      {/* Presets */}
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
                if (preset.playbackSpeed) setPlaybackSpeed(preset.playbackSpeed);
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

      {/* Reverse Solver */}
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

      {/* Product Geometry */}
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

      {/* Cutaway & Explode */}
      <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
        <ExplodeHeader
          title={ui.visualizationTitle}
          explode={params.explode}
          onQuick={(pct) => updateParams({ explode: pct })}
        />
        <SliderRow
          testId="slider-explode"
          label={ui.explodeLabel}
          valueDisplay={`${params.explode}%`}
          value={params.explode}
          min={0}
          max={100}
          onChange={(v) => updateParams({ explode: v })}
        />
        <SliderRow
          testId="slider-guardOpacity"
          label={ui.guardOpacityLabel}
          valueDisplay={`${params.guardOpacity}%`}
          value={params.guardOpacity}
          min={0}
          max={100}
          onChange={(v) => updateParams({ guardOpacity: v })}
        />
        <SliderRow
          testId="slider-filmOpacity"
          label={lang === 'zh' ? '包装薄膜不透明度' : 'Packaging Film Opacity'}
          valueDisplay={`${params.filmOpacity}%`}
          value={params.filmOpacity}
          min={0}
          max={100}
          onChange={(v) => updateParams({ filmOpacity: v })}
        />
        <OverlayCheckboxes />
      </section>
    </>
  );
};

const BiodigesterControls: React.FC = () => {
  const lang = useSimulatorStore((s) => s.lang);
  const units = useSimulatorStore((s) => s.units);
  const params = useSimulatorStore((s) => s.biodigesterParams);
  const updateParams = useSimulatorStore((s) => s.updateBiodigesterParams);
  const setPlaybackSpeed = useSimulatorStore((s) => s.setPlaybackSpeed);

  const ui = UI_STRINGS[lang];
  const derived = calculateBiodigesterMetrics(params);

  return (
    <>
      <section>
        <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
          <Sparkles className="h-3.5 w-3.5 text-sky-600" />
          <span>{ui.presetsTitle}</span>
        </div>
        <div className="space-y-1.5">
          {BIODIGESTER_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              data-preset-id={preset.id}
              onClick={() => {
                updateParams(preset.params);
                if (preset.playbackSpeed) setPlaybackSpeed(preset.playbackSpeed);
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

      {/* Volume <-> HRT Unidirectional Solver */}
      <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-3">
        <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-600 uppercase">
          <Calculator className="h-3.5 w-3.5 text-sky-600" />
          <span>{ui.solverTitle}</span>
        </div>
        <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-white p-1">
          <button
            type="button"
            data-solver-mode="byVolume"
            onClick={() => updateParams({ solverMode: 'byVolume' })}
            className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
              params.solverMode === 'byVolume'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {lang === 'zh' ? '定罐容 → 算 HRT' : 'Tank Vol → HRT'}
          </button>
          <button
            type="button"
            data-solver-mode="byHRT"
            onClick={() => updateParams({ solverMode: 'byHRT' })}
            className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
              params.solverMode === 'byHRT'
                ? 'bg-sky-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {lang === 'zh' ? '定 HRT → 反推罐体' : 'Target HRT → Tank'}
          </button>
        </div>

        <SliderRow
          testId="slider-dailyFeedM3"
          label={lang === 'zh' ? '日进料流量 Q' : 'Daily Substrate Feed'}
          valueDisplay={`${formatVolumeM3(params.dailyFeedM3, units)}/d`}
          value={params.dailyFeedM3}
          min={2}
          max={80}
          step={1}
          onChange={(v) => updateParams({ dailyFeedM3: v })}
        />

        {params.solverMode === 'byVolume' ? (
          <>
            <SliderRow
              testId="slider-tankDiameter"
              label={lang === 'zh' ? '罐体外径 D' : 'Tank Diameter (D)'}
              valueDisplay={formatLengthM(params.tankDiameter, units)}
              value={params.tankDiameter}
              min={3.2}
              max={15.0}
              step={0.2}
              onChange={(v) => updateParams({ tankDiameter: v })}
            />
            <SliderRow
              testId="slider-tankHeight"
              label={lang === 'zh' ? '直筒高度 H' : 'Tank Cylinder Height'}
              valueDisplay={formatLengthM(params.tankHeight, units)}
              value={params.tankHeight}
              min={3.0}
              max={12.0}
              step={0.2}
              onChange={(v) => updateParams({ tankHeight: v })}
            />
          </>
        ) : (
          <>
            <SliderRow
              testId="slider-targetHrtDays"
              label={lang === 'zh' ? '目标停留时间 HRT' : 'Target Retention (HRT)'}
              valueDisplay={`${params.targetHrtDays} d`}
              value={params.targetHrtDays}
              min={10}
              max={45}
              step={1}
              onChange={(v) => updateParams({ targetHrtDays: v })}
            />
            <SliderRow
              label={lang === 'zh' ? '反推罐径 × 罐高' : 'Solved Tank Ø × H'}
              valueDisplay={`Ø${formatLengthM(derived.effectiveDiameterM, units, 1)} × ${formatLengthM(derived.effectiveHeightM, units, 1)}`}
              value={derived.effectiveDiameterM}
              min={3.2}
              max={15.0}
              disabled
              badge={ui.solvedBadge}
              onChange={() => {}}
            />
          </>
        )}
      </section>

      {/* Biological Process Conditions */}
      <section className="space-y-2.5">
        <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
          <Sliders className="h-3.5 w-3.5 text-sky-600" />
          <span>{ui.parametersTitle}</span>
        </div>
        <SliderRow
          testId="slider-liquidFillPct"
          label={lang === 'zh' ? '液位充装率' : 'Liquid Fill Level'}
          valueDisplay={`${params.liquidFillPct}%`}
          value={params.liquidFillPct}
          min={65}
          max={88}
          step={1}
          onChange={(v) => updateParams({ liquidFillPct: v })}
        />
        <SliderRow
          testId="slider-volatileSolidsKgM3"
          label={lang === 'zh' ? '挥发性固含量 (VS)' : 'Volatile Solids (VS)'}
          valueDisplay={`${params.volatileSolidsKgM3} kg/m³`}
          value={params.volatileSolidsKgM3}
          min={20}
          max={120}
          step={2}
          onChange={(v) => updateParams({ volatileSolidsKgM3: v })}
        />
        <SliderRow
          testId="slider-operatingTempC"
          label={lang === 'zh' ? '消化反应温度' : 'Digestion Temperature'}
          valueDisplay={formatTempC(params.operatingTempC, units)}
          value={params.operatingTempC}
          min={32}
          max={58}
          step={0.5}
          onChange={(v) => updateParams({ operatingTempC: v })}
        />
        <SliderRow
          testId="slider-agitatorRpm"
          label={lang === 'zh' ? '顶入搅拌桨转速' : 'Paddle Agitator Speed'}
          valueDisplay={`${params.agitatorRpm} rpm`}
          value={params.agitatorRpm}
          min={6}
          max={48}
          step={1}
          onChange={(v) => updateParams({ agitatorRpm: v })}
        />
      </section>

      {/* Solid Wall Cutaway & Explode */}
      <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
        <ExplodeHeader
          title={ui.visualizationTitle}
          explode={params.explode}
          onQuick={(pct) => updateParams({ explode: pct })}
        />
        <SliderRow
          testId="slider-cutawayAngleDeg"
          label={lang === 'zh' ? '实心壁厚半剖角 (θ)' : 'Solid Wall Cutaway Angle'}
          valueDisplay={`${params.cutawayAngleDeg}°`}
          value={params.cutawayAngleDeg}
          min={0}
          max={210}
          step={5}
          onChange={(v) => updateParams({ cutawayAngleDeg: v })}
        />
        <SliderRow
          testId="slider-explode"
          label={ui.explodeLabel}
          valueDisplay={`${params.explode}%`}
          value={params.explode}
          min={0}
          max={100}
          onChange={(v) => updateParams({ explode: v })}
        />
        <SliderRow
          testId="slider-guardOpacity"
          label={lang === 'zh' ? '双膜储气穹顶不透明度' : 'Biogas Dome Opacity'}
          valueDisplay={`${params.guardOpacity}%`}
          value={params.guardOpacity}
          min={0}
          max={100}
          onChange={(v) => updateParams({ guardOpacity: v })}
        />
        <OverlayCheckboxes />
      </section>
    </>
  );
};

const CasePackerControls: React.FC = () => {
  const lang = useSimulatorStore((s) => s.lang);
  const units = useSimulatorStore((s) => s.units);
  const params = useSimulatorStore((s) => s.casePackerParams);
  const updateParams = useSimulatorStore((s) => s.updateCasePackerParams);
  const setPlaybackSpeed = useSimulatorStore((s) => s.setPlaybackSpeed);

  const ui = UI_STRINGS[lang];
  const derived = calculateCasePackerMetrics(params);

  return (
    <>
      <section>
        <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
          <Sparkles className="h-3.5 w-3.5 text-sky-600" />
          <span>{ui.presetsTitle}</span>
        </div>
        <div className="space-y-1.5">
          {CASE_PACKER_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              data-preset-id={preset.id}
              onClick={() => {
                updateParams(preset.params);
                if (preset.playbackSpeed) setPlaybackSpeed(preset.playbackSpeed);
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

      {/* Top-Load vs Side-Load Architecture Switch */}
      <section className="rounded-xl border border-sky-200 bg-sky-50/50 p-2.5 space-y-1.5">
        <div className="text-[11px] font-bold tracking-wider text-sky-900 uppercase">
          {lang === 'zh' ? '装箱机构构型切换 (Architecture)' : 'Loader Architecture'}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            data-load-style="topLoad"
            onClick={() => updateParams({ loadStyle: 'topLoad' })}
            className={`rounded-lg border px-2 py-1.5 text-xs font-bold transition-all cursor-pointer ${
              params.loadStyle === 'topLoad'
                ? 'border-sky-600 bg-sky-600 text-white shadow-2xs'
                : 'border-slate-200 bg-white text-slate-700 hover:border-sky-400'
            }`}
          >
            {lang === 'zh' ? 'Top-Load 顶装龙门' : 'Top-Load Gantry'}
          </button>
          <button
            type="button"
            data-load-style="sideLoad"
            onClick={() => updateParams({ loadStyle: 'sideLoad' })}
            className={`rounded-lg border px-2 py-1.5 text-xs font-bold transition-all cursor-pointer ${
              params.loadStyle === 'sideLoad'
                ? 'border-sky-600 bg-sky-600 text-white shadow-2xs'
                : 'border-slate-200 bg-white text-slate-700 hover:border-sky-400'
            }`}
          >
            {lang === 'zh' ? 'Side-Load 卧式侧推' : 'Side-Load Pusher'}
          </button>
        </div>
      </section>

      {/* C x R x L Dynamic Collation Matrix */}
      <section className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-600 uppercase">
            <Grid3X3 className="h-3.5 w-3.5 text-sky-600" />
            {lang === 'zh' ? 'C×R×L 阵列编组' : 'C×R×L Collation Array'}
          </span>
          <span className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] font-bold text-sky-300">
            {derived.packsPerCase} {lang === 'zh' ? '包/箱' : 'pks/case'}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {[
            {
              key: 'colsC' as const,
              label: lang === 'zh' ? '列 C' : 'Cols C',
              val: params.colsC,
              min: 1,
              max: 5,
            },
            {
              key: 'rowsR' as const,
              label: lang === 'zh' ? '排 R' : 'Rows R',
              val: params.rowsR,
              min: 1,
              max: 4,
            },
            {
              key: 'layersL' as const,
              label: lang === 'zh' ? '层 L' : 'Layers L',
              val: params.layersL,
              min: 1,
              max: 4,
            },
          ].map((axis) => (
            <div
              key={axis.key}
              className="rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-center"
            >
              <div className="text-[10px] font-bold text-slate-500">{axis.label}</div>
              <div className="mt-1 flex items-center justify-between">
                <button
                  type="button"
                  data-matrix-dec={axis.key}
                  disabled={axis.val <= axis.min}
                  onClick={() => updateParams({ [axis.key]: axis.val - 1 })}
                  className="h-5 w-5 rounded border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                >
                  -
                </button>
                <span className="font-mono text-xs font-extrabold text-slate-900">
                  {axis.val}
                </span>
                <button
                  type="button"
                  data-matrix-inc={axis.key}
                  disabled={axis.val >= axis.max}
                  onClick={() => updateParams({ [axis.key]: axis.val + 1 })}
                  className="h-5 w-5 rounded border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Pack <-> Case Reverse Solver */}
      <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-3">
        <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-600 uppercase">
          <Calculator className="h-3.5 w-3.5 text-sky-600" />
          <span>{ui.solverTitle}</span>
        </div>
        <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-white p-1">
          <button
            type="button"
            data-solver-mode="byPackInfeed"
            onClick={() => updateParams({ solverMode: 'byPackInfeed' })}
            className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
              params.solverMode === 'byPackInfeed'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {lang === 'zh' ? '定进包 → 算出箱' : 'Packs → Cases'}
          </button>
          <button
            type="button"
            data-solver-mode="byCaseRate"
            onClick={() => updateParams({ solverMode: 'byCaseRate' })}
            className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
              params.solverMode === 'byCaseRate'
                ? 'bg-sky-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {lang === 'zh' ? '定出箱 → 反推进包' : 'Cases → Packs'}
          </button>
        </div>

        {params.solverMode === 'byPackInfeed' ? (
          <SliderRow
            testId="slider-infeedPacksPerMin"
            label={lang === 'zh' ? '上游来包速度' : 'Incoming Pack Speed'}
            valueDisplay={`${params.infeedPacksPerMin} ppm`}
            value={params.infeedPacksPerMin}
            min={20}
            max={360}
            step={4}
            onChange={(v) => updateParams({ infeedPacksPerMin: v })}
          />
        ) : (
          <>
            <SliderRow
              testId="slider-targetCasesPerMin"
              label={lang === 'zh' ? '目标出箱速度' : 'Target Case Output'}
              valueDisplay={`${params.targetCasesPerMin} cpm`}
              value={params.targetCasesPerMin}
              min={2}
              max={30}
              step={1}
              onChange={(v) => updateParams({ targetCasesPerMin: v })}
            />
            <SliderRow
              label={lang === 'zh' ? '反推所需进包速度' : 'Required Pack Infeed'}
              valueDisplay={`${derived.effectivePacksPerMin.toFixed(0)} ppm`}
              value={Math.round(derived.effectivePacksPerMin)}
              min={20}
              max={360}
              disabled
              badge={ui.solvedBadge}
              onChange={() => {}}
            />
          </>
        )}

        <SliderRow
          testId="slider-cp-efficiencyPct"
          label={lang === 'zh' ? '综合效率系数 (OEE)' : 'Line OEE Efficiency'}
          valueDisplay={`${params.efficiencyPct}%`}
          value={params.efficiencyPct}
          min={50}
          max={100}
          onChange={(v) => updateParams({ efficiencyPct: v })}
        />
      </section>

      {/* Unit Pack Dimensions */}
      <section className="space-y-2.5">
        <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
          <Sliders className="h-3.5 w-3.5 text-sky-600" />
          <span>{ui.parametersTitle}</span>
        </div>
        <SliderRow
          testId="slider-packLength"
          label={lang === 'zh' ? '单包长度 L' : 'Unit Pack Length'}
          valueDisplay={formatLengthMm(params.packLength, units)}
          value={params.packLength}
          min={80}
          max={260}
          step={5}
          onChange={(v) => updateParams({ packLength: v })}
        />
        <SliderRow
          testId="slider-packWidth"
          label={lang === 'zh' ? '单包宽度 W' : 'Unit Pack Width'}
          valueDisplay={formatLengthMm(params.packWidth, units)}
          value={params.packWidth}
          min={40}
          max={160}
          step={2}
          onChange={(v) => updateParams({ packWidth: v })}
        />
        <SliderRow
          testId="slider-packHeight"
          label={lang === 'zh' ? '单包高度 H' : 'Unit Pack Height'}
          valueDisplay={formatLengthMm(params.packHeight, units)}
          value={params.packHeight}
          min={15}
          max={100}
          step={2}
          onChange={(v) => updateParams({ packHeight: v })}
        />
      </section>

      {/* Explode & Opacity */}
      <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
        <ExplodeHeader
          title={ui.visualizationTitle}
          explode={params.explode}
          onQuick={(pct) => updateParams({ explode: pct })}
        />
        <SliderRow
          testId="slider-explode"
          label={ui.explodeLabel}
          valueDisplay={`${params.explode}%`}
          value={params.explode}
          min={0}
          max={100}
          onChange={(v) => updateParams({ explode: v })}
        />
        <SliderRow
          testId="slider-guardOpacity"
          label={ui.guardOpacityLabel}
          valueDisplay={`${params.guardOpacity}%`}
          value={params.guardOpacity}
          min={0}
          max={100}
          onChange={(v) => updateParams({ guardOpacity: v })}
        />
        <SliderRow
          testId="slider-caseOpacity"
          label={lang === 'zh' ? '瓦楞纸箱不透明度' : 'RSC Carton Opacity'}
          valueDisplay={`${params.caseOpacity}%`}
          value={params.caseOpacity}
          min={20}
          max={100}
          onChange={(v) => updateParams({ caseOpacity: v })}
        />
        <OverlayCheckboxes />
      </section>
    </>
  );
};

const ExplodeHeader: React.FC<{
  title: string;
  explode: number;
  onQuick: (pct: number) => void;
}> = ({ title, explode, onQuick }) => (
  <div className="flex items-center justify-between gap-1 min-w-0">
    <span className="flex min-w-0 flex-1 items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-600 uppercase">
      <Layers className="h-3.5 w-3.5 text-sky-600 shrink-0" />
      <span className="truncate">{title}</span>
    </span>
    <div className="flex gap-1 shrink-0">
      {[0, 50, 100].map((pct) => (
        <button
          key={pct}
          type="button"
          data-explode-quick={pct}
          onClick={() => onQuick(pct)}
          className={`rounded px-1.5 py-0.5 text-[10px] font-mono font-bold cursor-pointer ${
            explode === pct
              ? 'bg-sky-600 text-white'
              : 'bg-white text-slate-600 border border-slate-200 hover:border-sky-400'
          }`}
        >
          {pct}%
        </button>
      ))}
    </div>
  </div>
);

const OverlayCheckboxes: React.FC = () => {
  const lang = useSimulatorStore((s) => s.lang);
  const showSpecPins = useSimulatorStore((s) => s.showSpecPins);
  const setShowSpecPins = useSimulatorStore((s) => s.setShowSpecPins);
  const showPorts = useSimulatorStore((s) => s.showPorts);
  const setShowPorts = useSimulatorStore((s) => s.setShowPorts);
  const ui = UI_STRINGS[lang];

  return (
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
  );
};

export const ControlPanel: React.FC = () => {
  const equipmentId = useSimulatorStore((s) => s.equipmentId);
  const lang = useSimulatorStore((s) => s.lang);
  const resetDefaults = useSimulatorStore((s) => s.resetActiveEquipmentParams);
  const ui = UI_STRINGS[lang];

  return (
    <aside
      data-testid="control-panel"
      className="z-10 flex h-full w-80 shrink-0 flex-col border-r border-slate-300 bg-white/95 backdrop-blur-xs overflow-x-hidden"
    >
      <div className="flex-1 space-y-4 overflow-y-auto overflow-x-hidden p-3.5">
        {equipmentId === 'flow-wrapper' && <FlowWrapperControls />}
        {equipmentId === 'biodigester' && <BiodigesterControls />}
        {equipmentId === 'case-packer' && <CasePackerControls />}
      </div>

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
