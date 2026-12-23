import React from 'react';
import {
  Eye,
  GitCommitHorizontal,
  Grid3X3,
  ListChecks,
  PanelLeftClose,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import type { EquipmentPort, SubassemblySpec } from '../../core/types';
import { UI_STRINGS, t } from '../../core/i18n';
import {
  formatLengthM,
  formatLengthMm,
  formatNumber,
  formatTempC,
  formatVolumeM3,
} from '../../core/units';
import { useSimulatorStore, type DrawerTab } from '../../core/store';
import { FLOW_WRAPPER_PRESETS } from '../../equipment/flow-wrapper/schema';
import { calculateFlowWrapperMetrics } from '../../equipment/flow-wrapper/formulas';
import { BIODIGESTER_PRESETS } from '../../equipment/biodigester/schema';
import { calculateBiodigesterMetrics } from '../../equipment/biodigester/formulas';
import { CASE_PACKER_PRESETS } from '../../equipment/case-packer/schema';
import { calculateCasePackerMetrics } from '../../equipment/case-packer/formulas';

export interface ControlPanelProps {
  specs: readonly SubassemblySpec[];
  ports: readonly EquipmentPort[];
}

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
    <div className="flex items-center justify-between gap-1 text-[11px]">
      <span className="font-medium text-slate-600">{label}</span>
      <span className="flex items-center gap-1 font-mono font-bold text-slate-900">
        {badge && (
          <span className="rounded bg-sky-100 px-1 py-0.2 text-[9px] font-sans font-bold text-sky-700">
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
        disabled ? 'bg-slate-200 cursor-not-allowed opacity-60' : 'bg-slate-200 cursor-pointer'
      }`}
    />
  </div>
);

const FlowWrapperSetupTab: React.FC = () => {
  const lang = useSimulatorStore((s) => s.lang);
  const units = useSimulatorStore((s) => s.units);
  const params = useSimulatorStore((s) => s.flowWrapperParams);
  const updateParams = useSimulatorStore((s) => s.updateFlowWrapperParams);
  const setPlaybackSpeed = useSimulatorStore((s) => s.setPlaybackSpeed);
  const ui = UI_STRINGS[lang];
  const derived = calculateFlowWrapperMetrics(params);

  return (
    <div className="space-y-3.5">
      {/* Compact Preset Picker */}
      <div>
        <div className="mb-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
          {ui.presetsTitle}
        </div>
        <div className="flex flex-col gap-1">
          {FLOW_WRAPPER_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              data-preset-id={preset.id}
              onClick={() => {
                updateParams(preset.params);
                if (preset.playbackSpeed) setPlaybackSpeed(preset.playbackSpeed);
              }}
              className="rounded-lg border border-slate-200/90 bg-slate-50/70 px-2.5 py-1.5 text-left text-[11px] font-semibold text-slate-700 transition-colors hover:border-sky-400 hover:bg-sky-50 cursor-pointer"
            >
              {t(preset.name, lang)}
            </button>
          ))}
        </div>
      </div>

      {/* Solver */}
      <div className="space-y-2.5 rounded-xl border border-slate-200/80 bg-slate-50/60 p-2.5">
        <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-white p-0.5">
          <button
            type="button"
            data-solver-mode="bySpeed"
            onClick={() => updateParams({ solverMode: 'bySpeed' })}
            className={`rounded-md px-1.5 py-1 text-[10px] font-bold cursor-pointer ${
              params.solverMode === 'bySpeed'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {lang === 'zh' ? '定速度→算班产' : 'Speed → Out'}
          </button>
          <button
            type="button"
            data-solver-mode="byShiftOutput"
            onClick={() => updateParams({ solverMode: 'byShiftOutput' })}
            className={`rounded-md px-1.5 py-1 text-[10px] font-bold cursor-pointer ${
              params.solverMode === 'byShiftOutput'
                ? 'bg-sky-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {lang === 'zh' ? '定班产→反推' : '8h → Speed'}
          </button>
        </div>

        {params.solverMode === 'bySpeed' ? (
          <SliderRow
            testId="slider-speedPpm"
            label={lang === 'zh' ? '包装速度' : 'Line Speed'}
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
              label={lang === 'zh' ? '目标 8h 班产' : 'Target 8h Shift'}
              valueDisplay={`${formatNumber(params.targetShiftPacks)} pks`}
              value={params.targetShiftPacks}
              min={9600}
              max={144000}
              step={1200}
              onChange={(v) => updateParams({ targetShiftPacks: v })}
            />
            <SliderRow
              label={lang === 'zh' ? '反推速度' : 'Solved Speed'}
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
          label="OEE"
          valueDisplay={`${params.efficiencyPct}%`}
          value={params.efficiencyPct}
          min={50}
          max={100}
          onChange={(v) => updateParams({ efficiencyPct: v })}
        />
      </div>

      {/* Product Dimensions */}
      <div className="space-y-2">
        <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
          {lang === 'zh' ? '产品几何尺寸' : 'Product Dimensions'}
        </div>
        <SliderRow
          testId="slider-productLength"
          label={lang === 'zh' ? '长度 L' : 'Length (L)'}
          valueDisplay={formatLengthMm(params.productLength, units)}
          value={params.productLength}
          min={60}
          max={300}
          step={5}
          onChange={(v) => updateParams({ productLength: v })}
        />
        <SliderRow
          testId="slider-productWidth"
          label={lang === 'zh' ? '宽度 W' : 'Width (W)'}
          valueDisplay={formatLengthMm(params.productWidth, units)}
          value={params.productWidth}
          min={30}
          max={160}
          step={2}
          onChange={(v) => updateParams({ productWidth: v })}
        />
        <SliderRow
          testId="slider-productHeight"
          label={lang === 'zh' ? '高度 H' : 'Height (H)'}
          valueDisplay={formatLengthMm(params.productHeight, units)}
          value={params.productHeight}
          min={10}
          max={80}
          step={2}
          onChange={(v) => updateParams({ productHeight: v })}
        />
        <div className="grid grid-cols-2 gap-1 pt-0.5">
          {(['pillow', 'gusseted'] as const).map((style) => (
            <button
              key={style}
              type="button"
              onClick={() => updateParams({ sealStyle: style })}
              className={`rounded-lg border px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                params.sealStyle === style
                  ? 'border-sky-500 bg-sky-50 text-sky-800'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
              }`}
            >
              {style === 'pillow'
                ? lang === 'zh'
                  ? '枕式封口'
                  : 'Pillow'
                : lang === 'zh'
                  ? '插角袋'
                  : 'Gusseted'}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

const BiodigesterSetupTab: React.FC = () => {
  const lang = useSimulatorStore((s) => s.lang);
  const units = useSimulatorStore((s) => s.units);
  const params = useSimulatorStore((s) => s.biodigesterParams);
  const updateParams = useSimulatorStore((s) => s.updateBiodigesterParams);
  const setPlaybackSpeed = useSimulatorStore((s) => s.setPlaybackSpeed);
  const ui = UI_STRINGS[lang];
  const derived = calculateBiodigesterMetrics(params);

  return (
    <div className="space-y-3.5">
      <div>
        <div className="mb-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
          {ui.presetsTitle}
        </div>
        <div className="flex flex-col gap-1">
          {BIODIGESTER_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              data-preset-id={preset.id}
              onClick={() => {
                updateParams(preset.params);
                if (preset.playbackSpeed) setPlaybackSpeed(preset.playbackSpeed);
              }}
              className="rounded-lg border border-slate-200/90 bg-slate-50/70 px-2.5 py-1.5 text-left text-[11px] font-semibold text-slate-700 transition-colors hover:border-sky-400 hover:bg-sky-50 cursor-pointer"
            >
              {t(preset.name, lang)}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2.5 rounded-xl border border-slate-200/80 bg-slate-50/60 p-2.5">
        <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-white p-0.5">
          <button
            type="button"
            data-solver-mode="byVolume"
            onClick={() => updateParams({ solverMode: 'byVolume' })}
            className={`rounded-md px-1.5 py-1 text-[10px] font-bold cursor-pointer ${
              params.solverMode === 'byVolume'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {lang === 'zh' ? '定罐容→HRT' : 'Vol → HRT'}
          </button>
          <button
            type="button"
            data-solver-mode="byHRT"
            onClick={() => updateParams({ solverMode: 'byHRT' })}
            className={`rounded-md px-1.5 py-1 text-[10px] font-bold cursor-pointer ${
              params.solverMode === 'byHRT'
                ? 'bg-sky-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {lang === 'zh' ? '定HRT→罐体' : 'HRT → Tank'}
          </button>
        </div>

        <SliderRow
          testId="slider-dailyFeedM3"
          label={lang === 'zh' ? '日进料 Q' : 'Daily Feed'}
          valueDisplay={`${formatVolumeM3(params.dailyFeedM3, units)}/d`}
          value={params.dailyFeedM3}
          min={2}
          max={80}
          onChange={(v) => updateParams({ dailyFeedM3: v })}
        />

        {params.solverMode === 'byVolume' ? (
          <>
            <SliderRow
              testId="slider-tankDiameter"
              label={lang === 'zh' ? '罐径 D' : 'Diameter (D)'}
              valueDisplay={formatLengthM(params.tankDiameter, units)}
              value={params.tankDiameter}
              min={3.2}
              max={15.0}
              step={0.2}
              onChange={(v) => updateParams({ tankDiameter: v })}
            />
            <SliderRow
              testId="slider-tankHeight"
              label={lang === 'zh' ? '直筒高 H' : 'Height (H)'}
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
              label={lang === 'zh' ? '目标 HRT' : 'Target HRT'}
              valueDisplay={`${params.targetHrtDays} d`}
              value={params.targetHrtDays}
              min={10}
              max={45}
              onChange={(v) => updateParams({ targetHrtDays: v })}
            />
            <SliderRow
              label={lang === 'zh' ? '反推 Ø×H' : 'Solved Ø×H'}
              valueDisplay={`Ø${formatLengthM(derived.effectiveDiameterM, units, 1)}×${formatLengthM(derived.effectiveHeightM, units, 1)}`}
              value={derived.effectiveDiameterM}
              min={3.2}
              max={15.0}
              disabled
              badge={ui.solvedBadge}
              onChange={() => {}}
            />
          </>
        )}
      </div>

      <div className="space-y-2">
        <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
          {lang === 'zh' ? '厌氧工艺条件' : 'Process Conditions'}
        </div>
        <SliderRow
          testId="slider-liquidFillPct"
          label={lang === 'zh' ? '液位充装率' : 'Fill Level'}
          valueDisplay={`${params.liquidFillPct}%`}
          value={params.liquidFillPct}
          min={65}
          max={88}
          onChange={(v) => updateParams({ liquidFillPct: v })}
        />
        <SliderRow
          testId="slider-volatileSolidsKgM3"
          label={lang === 'zh' ? '挥发固含量 VS' : 'Volatile Solids'}
          valueDisplay={`${params.volatileSolidsKgM3} kg/m³`}
          value={params.volatileSolidsKgM3}
          min={20}
          max={120}
          step={2}
          onChange={(v) => updateParams({ volatileSolidsKgM3: v })}
        />
        <SliderRow
          testId="slider-operatingTempC"
          label={lang === 'zh' ? '反应温度' : 'Temperature'}
          valueDisplay={formatTempC(params.operatingTempC, units)}
          value={params.operatingTempC}
          min={32}
          max={58}
          step={0.5}
          onChange={(v) => updateParams({ operatingTempC: v })}
        />
        <SliderRow
          testId="slider-agitatorRpm"
          label={lang === 'zh' ? '搅拌转速' : 'Agitator'}
          valueDisplay={`${params.agitatorRpm} rpm`}
          value={params.agitatorRpm}
          min={6}
          max={48}
          onChange={(v) => updateParams({ agitatorRpm: v })}
        />
      </div>
    </div>
  );
};

const CasePackerSetupTab: React.FC = () => {
  const lang = useSimulatorStore((s) => s.lang);
  const units = useSimulatorStore((s) => s.units);
  const params = useSimulatorStore((s) => s.casePackerParams);
  const updateParams = useSimulatorStore((s) => s.updateCasePackerParams);
  const setPlaybackSpeed = useSimulatorStore((s) => s.setPlaybackSpeed);
  const ui = UI_STRINGS[lang];
  const derived = calculateCasePackerMetrics(params);

  return (
    <div className="space-y-3.5">
      <div>
        <div className="mb-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
          {ui.presetsTitle}
        </div>
        <div className="flex flex-col gap-1">
          {CASE_PACKER_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              data-preset-id={preset.id}
              onClick={() => {
                updateParams(preset.params);
                if (preset.playbackSpeed) setPlaybackSpeed(preset.playbackSpeed);
              }}
              className="rounded-lg border border-slate-200/90 bg-slate-50/70 px-2.5 py-1.5 text-left text-[11px] font-semibold text-slate-700 transition-colors hover:border-sky-400 hover:bg-sky-50 cursor-pointer"
            >
              {t(preset.name, lang)}
            </button>
          ))}
        </div>
      </div>

      {/* Loader Architecture Toggle */}
      <div className="grid grid-cols-2 gap-1 rounded-xl border border-sky-200/90 bg-sky-50/50 p-1">
        <button
          type="button"
          data-load-style="topLoad"
          onClick={() => updateParams({ loadStyle: 'topLoad' })}
          className={`rounded-lg px-2 py-1.5 text-[11px] font-bold cursor-pointer ${
            params.loadStyle === 'topLoad'
              ? 'bg-sky-600 text-white shadow-2xs'
              : 'text-slate-700 hover:bg-white'
          }`}
        >
          {lang === 'zh' ? '顶装龙门' : 'Top-Load'}
        </button>
        <button
          type="button"
          data-load-style="sideLoad"
          onClick={() => updateParams({ loadStyle: 'sideLoad' })}
          className={`rounded-lg px-2 py-1.5 text-[11px] font-bold cursor-pointer ${
            params.loadStyle === 'sideLoad'
              ? 'bg-sky-600 text-white shadow-2xs'
              : 'text-slate-700 hover:bg-white'
          }`}
        >
          {lang === 'zh' ? '卧式侧推' : 'Side-Load'}
        </button>
      </div>

      {/* C x R x L Matrix */}
      <div className="rounded-xl border border-slate-200/80 bg-white p-2.5 space-y-1.5">
        <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 uppercase">
          <span className="flex items-center gap-1">
            <Grid3X3 className="h-3 w-3 text-sky-600" />
            {lang === 'zh' ? 'C×R×L 阵列' : 'C×R×L Array'}
          </span>
          <span className="rounded bg-slate-900 px-1.5 py-0.2 font-mono text-sky-300">
            {derived.packsPerCase} {lang === 'zh' ? '包/箱' : 'pks/cs'}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1">
          {[
            { key: 'colsC' as const, label: 'C', val: params.colsC, min: 1, max: 5 },
            { key: 'rowsR' as const, label: 'R', val: params.rowsR, min: 1, max: 4 },
            { key: 'layersL' as const, label: 'L', val: params.layersL, min: 1, max: 4 },
          ].map((axis) => (
            <div
              key={axis.key}
              className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-1 py-1"
            >
              <button
                type="button"
                data-matrix-dec={axis.key}
                disabled={axis.val <= axis.min}
                onClick={() => updateParams({ [axis.key]: axis.val - 1 })}
                className="h-5 w-5 rounded bg-white text-[11px] font-bold text-slate-700 border border-slate-200 disabled:opacity-40 cursor-pointer"
              >
                -
              </button>
              <span className="font-mono text-[11px] font-extrabold text-slate-900">
                {axis.label}{axis.val}
              </span>
              <button
                type="button"
                data-matrix-inc={axis.key}
                disabled={axis.val >= axis.max}
                onClick={() => updateParams({ [axis.key]: axis.val + 1 })}
                className="h-5 w-5 rounded bg-white text-[11px] font-bold text-slate-700 border border-slate-200 disabled:opacity-40 cursor-pointer"
              >
                +
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Solver */}
      <div className="space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/60 p-2.5">
        <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-white p-0.5">
          <button
            type="button"
            data-solver-mode="byPackInfeed"
            onClick={() => updateParams({ solverMode: 'byPackInfeed' })}
            className={`rounded-md px-1.5 py-1 text-[10px] font-bold cursor-pointer ${
              params.solverMode === 'byPackInfeed'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {lang === 'zh' ? '进包→出箱' : 'Packs → Cs'}
          </button>
          <button
            type="button"
            data-solver-mode="byCaseRate"
            onClick={() => updateParams({ solverMode: 'byCaseRate' })}
            className={`rounded-md px-1.5 py-1 text-[10px] font-bold cursor-pointer ${
              params.solverMode === 'byCaseRate'
                ? 'bg-sky-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {lang === 'zh' ? '出箱→进包' : 'Cs → Packs'}
          </button>
        </div>

        {params.solverMode === 'byPackInfeed' ? (
          <SliderRow
            testId="slider-infeedPacksPerMin"
            label={lang === 'zh' ? '进包速度' : 'Pack Infeed'}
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
              label={lang === 'zh' ? '目标出箱' : 'Target Cases'}
              valueDisplay={`${params.targetCasesPerMin} cpm`}
              value={params.targetCasesPerMin}
              min={2}
              max={30}
              onChange={(v) => updateParams({ targetCasesPerMin: v })}
            />
            <SliderRow
              label={lang === 'zh' ? '反推进包' : 'Req. Infeed'}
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
          testId="slider-packLength"
          label={lang === 'zh' ? '单包长 L' : 'Pack Length'}
          valueDisplay={formatLengthMm(params.packLength, units)}
          value={params.packLength}
          min={80}
          max={260}
          step={5}
          onChange={(v) => updateParams({ packLength: v })}
        />
        <SliderRow
          testId="slider-packWidth"
          label={lang === 'zh' ? '单包宽 W' : 'Pack Width'}
          valueDisplay={formatLengthMm(params.packWidth, units)}
          value={params.packWidth}
          min={40}
          max={160}
          step={2}
          onChange={(v) => updateParams({ packWidth: v })}
        />
      </div>
    </div>
  );
};

const ViewTabContent: React.FC = () => {
  const equipmentId = useSimulatorStore((s) => s.equipmentId);
  const lang = useSimulatorStore((s) => s.lang);
  const units = useSimulatorStore((s) => s.units);
  const showSpecPins = useSimulatorStore((s) => s.showSpecPins);
  const setShowSpecPins = useSimulatorStore((s) => s.setShowSpecPins);
  const showPorts = useSimulatorStore((s) => s.showPorts);
  const setShowPorts = useSimulatorStore((s) => s.setShowPorts);
  const showOperatorAccess = useSimulatorStore((s) => s.showOperatorAccess);
  const setShowOperatorAccess = useSimulatorStore((s) => s.setShowOperatorAccess);
  const serviceAccessMode = useSimulatorStore((s) => s.serviceAccessMode);
  const setServiceAccessMode = useSimulatorStore((s) => s.setServiceAccessMode);
  const setSelectedSpecId = useSimulatorStore((s) => s.setSelectedSpecId);

  const fw = useSimulatorStore((s) => s.flowWrapperParams);
  const updFw = useSimulatorStore((s) => s.updateFlowWrapperParams);
  const bio = useSimulatorStore((s) => s.biodigesterParams);
  const updBio = useSimulatorStore((s) => s.updateBiodigesterParams);
  const cp = useSimulatorStore((s) => s.casePackerParams);
  const updCp = useSimulatorStore((s) => s.updateCasePackerParams);

  const ui = UI_STRINGS[lang];
  const explodeVal =
    equipmentId === 'flow-wrapper' ? fw.explode : equipmentId === 'biodigester' ? bio.explode : cp.explode;

  const setExplode = (pct: number) => {
    if (equipmentId === 'flow-wrapper') updFw({ explode: pct });
    else if (equipmentId === 'biodigester') updBio({ explode: pct });
    else updCp({ explode: pct });
  };

  const accessItems: Array<{
    code: string;
    specId: string;
    title: string;
    clearance: string;
    badgeColor: string;
  }> =
    equipmentId === 'flow-wrapper'
      ? [
          {
            code: 'A1',
            specId: 'infeed-conveyor',
            title: lang === 'zh' ? '进料放料与快拆推指' : 'Infeed & Quick-Lug Access',
            clearance: `${formatLengthM(0.9, units)} deck · ≥ ${formatLengthM(0.9, units)} aisle`,
            badgeColor: 'bg-sky-600',
          },
          {
            code: 'A2',
            specId: 'film-unwind',
            title: lang === 'zh' ? '胸高上膜与接膜切刀台' : 'Film Roll & Splicing Table',
            clearance: `${formatLengthM(1.44, units)} chuck · +${formatLengthM(0.48, units)} pull`,
            badgeColor: 'bg-teal-600',
          },
          {
            code: 'A2+',
            specId: 'safety-guarding',
            title: lang === 'zh' ? '鸥翼防护罩上翻清障' : 'Gull-Wing Hood Jam Clear',
            clearance: `Max H ${formatLengthM(1.92, units)} · STO PLe`,
            badgeColor: 'bg-teal-600',
          },
          {
            code: 'A3',
            specId: 'hmi-arm',
            title: lang === 'zh' ? '270° 旋转HMI与出料抽检' : '270° Swivel HMI & Pack QC',
            clearance: `HMI ${formatLengthM(1.47, units)} · Deck ${formatLengthM(0.9, units)}`,
            badgeColor: 'bg-sky-600',
          },
          {
            code: 'M1',
            specId: 'frame-cabinet',
            title: lang === 'zh' ? '后置电控柜对开门检修' : 'Rear Servo Cabinet Doors',
            clearance: `${formatLengthM(0.54, units)} door · ≥ ${formatLengthM(1.0, units)} IEC 60204`,
            badgeColor: 'bg-amber-600',
          },
        ]
      : equipmentId === 'case-packer'
        ? [
            {
              code: 'A1',
              specId: 'blank-magazine',
              title: lang === 'zh' ? '倾斜纸板仓人工补箱' : 'Blank Carton Magazine Refill',
              clearance: `${formatLengthM(1.06, units)} load · ≥ ${formatLengthM(0.95, units)} aisle`,
              badgeColor: 'bg-teal-600',
            },
            {
              code: 'A2',
              specId: 'hmi-beacon',
              title: lang === 'zh' ? '旋转HMI与前安全门清障' : 'HMI & Front Guard Access',
              clearance: `HMI ${formatLengthM(1.36, units)} · STO Interlock`,
              badgeColor: 'bg-sky-600',
            },
            {
              code: 'M1',
              specId: 'portal-frame',
              title: lang === 'zh' ? '后置运动控制柜检修' : 'Rear Motion Cabinet Service',
              clearance: `≥ ${formatLengthM(1.0, units)} IEC 60204-1`,
              badgeColor: 'bg-amber-600',
            },
          ]
        : [
            {
              code: 'A1',
              specId: 'feed-manifold',
              title: lang === 'zh' ? '进料螺杆泵定子拔出检修' : 'Feed Pump Stator Pull-Out',
              clearance: `≥ ${formatLengthM(1.2, units)} axial service`,
              badgeColor: 'bg-sky-600',
            },
            {
              code: 'M1',
              specId: 'insulated-shell',
              title: lang === 'zh' ? 'DN600 侧人孔与爬梯通道' : 'DN600 Manway & Ladder Access',
              clearance: `≥ ${formatLengthM(1.2, units)} rescue zone`,
              badgeColor: 'bg-amber-600',
            },
            {
              code: 'A2',
              specId: 'effluent-gas-skid',
              title: lang === 'zh' ? '沼气冷凝罐排污与取样' : 'Condensate Drain & Sampling',
              clearance: `≥ ${formatLengthM(0.9, units)} perimeter`,
              badgeColor: 'bg-teal-600',
            },
          ];

  return (
    <div className="space-y-3.5">
      {/* Ergonomics & Accessibility Card */}
      <div className="space-y-2 rounded-xl border border-sky-200/90 bg-sky-50/55 p-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold tracking-wider text-sky-900 uppercase">
            {lang === 'zh' ? '人机交互与可达性 (Accessibility)' : 'Operator & Accessibility'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            data-testid="panel-toggle-operator"
            onClick={() => setShowOperatorAccess(!showOperatorAccess)}
            className={`rounded-lg border px-2 py-1 text-[10px] font-bold cursor-pointer ${
              showOperatorAccess
                ? 'border-sky-600 bg-sky-600 text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:border-sky-300'
            }`}
          >
            {lang === 'zh'
              ? showOperatorAccess
                ? '✓ 操作员与分区'
                : '显示人机分区'
              : showOperatorAccess
                ? '✓ Operator ON'
                : 'Show Operator'}
          </button>
          <button
            type="button"
            data-testid="panel-toggle-service-doors"
            onClick={() => {
              const next = !serviceAccessMode;
              setServiceAccessMode(next);
              if (next && !showOperatorAccess) setShowOperatorAccess(true);
            }}
            className={`rounded-lg border px-2 py-1 text-[10px] font-bold cursor-pointer ${
              serviceAccessMode
                ? 'border-amber-600 bg-amber-500 text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:border-amber-400'
            }`}
          >
            {lang === 'zh'
              ? serviceAccessMode
                ? '✓ 护罩/柜门已开'
                : '打开护罩/检修门'
              : serviceAccessMode
                ? '✓ Doors Open'
                : 'Open Guards/Doors'}
          </button>
        </div>

        <div className="space-y-1 pt-0.5">
          {accessItems.map((item) => (
            <button
              key={item.code}
              type="button"
              onClick={() => setSelectedSpecId(item.specId)}
              className="flex w-full items-start gap-1.5 rounded-lg border border-slate-200/80 bg-white/90 px-2 py-1.5 text-left transition-colors hover:border-sky-400 cursor-pointer"
            >
              <span
                className={`mt-0.5 shrink-0 rounded px-1 py-0.5 font-mono text-[9px] font-extrabold text-white ${item.badgeColor}`}
              >
                {item.code}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[10px] font-bold text-slate-800">
                  {item.title}
                </span>
                <span className="block truncate font-mono text-[9px] text-slate-500">
                  {item.clearance}
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2.5 rounded-xl border border-slate-200/80 bg-slate-50/60 p-2.5">
        <div className="flex items-center justify-between gap-1">
          <span className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
            {ui.explodeLabel}
          </span>
          <div className="flex gap-1">
            {[0, 50, 100].map((pct) => (
              <button
                key={pct}
                type="button"
                data-explode-quick={pct}
                onClick={() => setExplode(pct)}
                className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold cursor-pointer ${
                  explodeVal === pct
                    ? 'bg-sky-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:border-sky-400'
                }`}
              >
                {pct}%
              </button>
            ))}
          </div>
        </div>
        <SliderRow
          testId="slider-explode"
          label={lang === 'zh' ? '拆解程度' : 'Separation'}
          valueDisplay={`${explodeVal}%`}
          value={explodeVal}
          min={0}
          max={100}
          onChange={setExplode}
        />
      </div>

      <div className="space-y-2.5">
        {equipmentId === 'flow-wrapper' && (
          <>
            <SliderRow
              testId="slider-guardOpacity"
              label={ui.guardOpacityLabel}
              valueDisplay={`${fw.guardOpacity}%`}
              value={fw.guardOpacity}
              min={0}
              max={100}
              onChange={(v) => updFw({ guardOpacity: v })}
            />
            <SliderRow
              testId="slider-filmOpacity"
              label={lang === 'zh' ? '包装膜透明度' : 'Film Opacity'}
              valueDisplay={`${fw.filmOpacity}%`}
              value={fw.filmOpacity}
              min={0}
              max={100}
              onChange={(v) => updFw({ filmOpacity: v })}
            />
          </>
        )}

        {equipmentId === 'biodigester' && (
          <>
            <SliderRow
              testId="slider-cutawayAngleDeg"
              label={lang === 'zh' ? '实心半剖角 (θ)' : 'Cutaway Angle (θ)'}
              valueDisplay={`${bio.cutawayAngleDeg}°`}
              value={bio.cutawayAngleDeg}
              min={0}
              max={210}
              step={5}
              onChange={(v) => updBio({ cutawayAngleDeg: v })}
            />
            <SliderRow
              testId="slider-guardOpacity"
              label={lang === 'zh' ? '双膜穹顶透明度' : 'Dome Opacity'}
              valueDisplay={`${bio.guardOpacity}%`}
              value={bio.guardOpacity}
              min={0}
              max={100}
              onChange={(v) => updBio({ guardOpacity: v })}
            />
          </>
        )}

        {equipmentId === 'case-packer' && (
          <>
            <SliderRow
              testId="slider-guardOpacity"
              label={ui.guardOpacityLabel}
              valueDisplay={`${cp.guardOpacity}%`}
              value={cp.guardOpacity}
              min={0}
              max={100}
              onChange={(v) => updCp({ guardOpacity: v })}
            />
            <SliderRow
              testId="slider-caseOpacity"
              label={lang === 'zh' ? '纸箱透明度' : 'Carton Opacity'}
              valueDisplay={`${cp.caseOpacity}%`}
              value={cp.caseOpacity}
              min={20}
              max={100}
              onChange={(v) => updCp({ caseOpacity: v })}
            />
          </>
        )}
      </div>

      <div className="space-y-1.5 border-t border-slate-200 pt-2.5 text-[11px] text-slate-700">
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
    </div>
  );
};

const SpecsTabContent: React.FC<{
  specs: readonly SubassemblySpec[];
  ports: readonly EquipmentPort[];
}> = ({ specs, ports }) => {
  const lang = useSimulatorStore((s) => s.lang);
  const selectedSpecId = useSimulatorStore((s) => s.selectedSpecId);
  const setSelectedSpecId = useSimulatorStore((s) => s.setSelectedSpecId);
  const ui = UI_STRINGS[lang];

  return (
    <div className="space-y-3">
      <div className="space-y-1">
        {specs.map((spec) => {
          const isSelected = spec.id === selectedSpecId;
          return (
            <button
              key={spec.id}
              type="button"
              data-spec-list-item={spec.id}
              onClick={() => setSelectedSpecId(isSelected ? null : spec.id)}
              className={`flex w-full items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-[11px] transition-colors cursor-pointer ${
                isSelected
                  ? 'border-sky-500 bg-sky-50 font-bold text-sky-950'
                  : 'border-slate-200/80 bg-white text-slate-700 hover:border-sky-300 hover:bg-slate-50'
              }`}
            >
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full border border-slate-700/25"
                style={{ backgroundColor: spec.colorHex }}
              />
              <span className="font-mono text-[10px] font-bold text-slate-400">
                {spec.index}.
              </span>
              <span className="truncate">{t(spec.name, lang)}</span>
            </button>
          );
        })}
      </div>

      <div className="space-y-1.5 border-t border-slate-200 pt-2.5">
        <div className="flex items-center gap-1 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
          <GitCommitHorizontal className="h-3 w-3 text-sky-600" />
          <span>{ui.portsSectionTitle}</span>
        </div>
        {ports.map((port) => (
          <div
            key={port.id}
            data-port-card={port.id}
            className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-2 py-1.5 text-[10px]"
          >
            <div className="flex items-center justify-between font-semibold text-slate-800">
              <span>{t(port.label, lang)}</span>
              <span className="font-mono text-slate-500">{port.media}</span>
            </div>
            <div className="mt-0.5 font-mono text-slate-500">
              [{port.position.map((v) => v.toFixed(2)).join(', ')}] m
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const ControlPanel: React.FC<ControlPanelProps> = ({ specs, ports }) => {
  const equipmentId = useSimulatorStore((s) => s.equipmentId);
  const lang = useSimulatorStore((s) => s.lang);
  const drawerOpen = useSimulatorStore((s) => s.drawerOpen);
  const toggleDrawerOpen = useSimulatorStore((s) => s.toggleDrawerOpen);
  const activeTab = useSimulatorStore((s) => s.activeDrawerTab);
  const setActiveTab = useSimulatorStore((s) => s.setActiveDrawerTab);
  const resetDefaults = useSimulatorStore((s) => s.resetActiveEquipmentParams);
  const ui = UI_STRINGS[lang];

  if (!drawerOpen) {
    return (
      <button
        type="button"
        data-testid="open-control-drawer"
        onClick={toggleDrawerOpen}
        className="pointer-events-auto absolute top-[58px] left-3 z-30 flex items-center gap-1.5 rounded-full border border-slate-300/90 bg-white/90 px-3 py-1.5 text-xs font-bold text-slate-800 shadow-md backdrop-blur-md hover:border-sky-500 hover:text-sky-700 cursor-pointer"
      >
        <SlidersHorizontal className="h-3.5 w-3.5 text-sky-600" />
        <span>{lang === 'zh' ? '参数面板' : 'Configure'}</span>
      </button>
    );
  }

  const tabs: Array<{ id: DrawerTab; label: string; icon: React.ReactNode }> = [
    {
      id: 'setup',
      label: lang === 'zh' ? '工况' : 'Setup',
      icon: <SlidersHorizontal className="h-3 w-3" />,
    },
    {
      id: 'view',
      label: lang === 'zh' ? '视图' : 'View',
      icon: <Eye className="h-3 w-3" />,
    },
    {
      id: 'specs',
      label: lang === 'zh' ? '结构' : 'Specs',
      icon: <ListChecks className="h-3 w-3" />,
    },
  ];

  return (
    <aside
      data-testid="control-panel"
      className="pointer-events-auto absolute top-[58px] bottom-[68px] left-3 z-30 flex w-[280px] flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white/90 shadow-lg backdrop-blur-md"
    >
      {/* Tab Bar + Collapse Button */}
      <div className="flex items-center justify-between gap-1 border-b border-slate-200/80 px-2 py-1.5">
        <div className="flex flex-1 items-center gap-0.5 rounded-lg bg-slate-100/90 p-0.5">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              data-drawer-tab={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-1 items-center justify-center gap-1 rounded-md py-1 text-[11px] font-bold transition-all cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          data-testid="collapse-control-drawer"
          onClick={toggleDrawerOpen}
          title={lang === 'zh' ? '收起面板' : 'Collapse panel'}
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 cursor-pointer"
        >
          <PanelLeftClose className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Scrollable Tab Body */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden p-3">
        {activeTab === 'setup' && equipmentId === 'flow-wrapper' && <FlowWrapperSetupTab />}
        {activeTab === 'setup' && equipmentId === 'biodigester' && <BiodigesterSetupTab />}
        {activeTab === 'setup' && equipmentId === 'case-packer' && <CasePackerSetupTab />}
        {activeTab === 'view' && <ViewTabContent />}
        {activeTab === 'specs' && <SpecsTabContent specs={specs} ports={ports} />}
      </div>

      {/* Subtle Footer Reset */}
      <div className="border-t border-slate-200/80 px-3 py-2">
        <button
          type="button"
          onClick={resetDefaults}
          className="flex w-full items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50/80 py-1 text-[11px] font-semibold text-slate-600 hover:border-slate-300 hover:bg-slate-100 cursor-pointer"
        >
          <RotateCcw className="h-3 w-3" />
          <span>{ui.resetDefaults}</span>
        </button>
      </div>
    </aside>
  );
};
