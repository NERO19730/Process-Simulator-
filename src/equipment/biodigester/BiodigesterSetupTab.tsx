import React from 'react';
import { UI_STRINGS } from '../../core/i18n';
import {
  GAL_PER_M3,
  cToF,
  fToC,
  formatLengthM,
  ftToM,
  m3ToGal,
  mToFt,
} from '../../core/units';
import { useSimulatorStore } from '../../core/store';
import {
  AssumptionsAccordion,
  PresetList,
  SegmentedToggle,
  SliderRow,
} from '../../components/studio/StudioFormPrimitives';
import { BIODIGESTER_PRESETS, type BiodigesterParams } from './schema';
import { calculateBiodigesterMetrics } from './formulas';

export const BiodigesterSetupTab: React.FC = () => {
  const lang = useSimulatorStore((s) => s.lang);
  const units = useSimulatorStore((s) => s.units);
  const params = useSimulatorStore((s) => s.equipmentParams.biodigester);
  const updateEquipmentParams = useSimulatorStore((s) => s.updateEquipmentParams);
  const setPlaybackSpeed = useSimulatorStore((s) => s.setPlaybackSpeed);

  const updateParams = (patch: Partial<BiodigesterParams>) =>
    updateEquipmentParams('biodigester', patch);

  const ui = UI_STRINGS[lang];
  const derived = calculateBiodigesterMetrics(params);
  const isImp = units === 'imperial';

  return (
    <div className="space-y-3">
      <PresetList
        presets={BIODIGESTER_PRESETS}
        onSelect={(preset) => {
          updateParams(preset.params);
          if (preset.playbackSpeed) setPlaybackSpeed(preset.playbackSpeed);
        }}
      />

      {/* Architecture Toggles (Agitation & Heating Loop) */}
      <div className="space-y-1.5 rounded-xl border border-sky-200/90 bg-sky-50/50 p-1.5">
        <div className="px-1 text-[9.5px] font-bold tracking-wider text-sky-900 uppercase">
          {lang === 'zh' ? '搅拌架构' : 'Agitation Architecture'}
        </div>
        <SegmentedToggle
          value={params.agitatorType}
          onChange={(agitatorType) => updateParams({ agitatorType })}
          options={[
            {
              value: 'centralPaddle',
              label: lang === 'zh' ? '中心桨叶' : 'Central Paddle',
              dataAttrName: 'data-agitator-type',
            },
            {
              value: 'submersibleMast',
              label: lang === 'zh' ? '导杆潜水搅拌' : 'Submersible Mast',
              dataAttrName: 'data-agitator-type',
            },
          ]}
        />

        <div className="px-1 pt-0.5 text-[9.5px] font-bold tracking-wider text-sky-900 uppercase">
          {lang === 'zh' ? '加热方式' : 'Heating Loop'}
        </div>
        <SegmentedToggle
          value={params.heatingType}
          onChange={(heatingType) => updateParams({ heatingType })}
          options={[
            {
              value: 'internalCoil',
              label: lang === 'zh' ? '内壁盘管' : 'Internal Coils',
              dataAttrName: 'data-heating-type',
            },
            {
              value: 'externalExchanger',
              label: lang === 'zh' ? '外置套管换热' : 'External Exchanger',
              dataAttrName: 'data-heating-type',
            },
          ]}
        />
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
          displayUnit={isImp ? 'gal/d' : 'm³/d'}
          displayDecimals={isImp ? 0 : 1}
          toDisplay={isImp ? m3ToGal : undefined}
          fromDisplay={isImp ? (gal) => gal / GAL_PER_M3 : undefined}
          value={params.dailyFeedM3}
          min={2}
          max={80}
          step={0.5}
          onChange={(v) => updateParams({ dailyFeedM3: v })}
        />

        {params.solverMode === 'byVolume' ? (
          <>
            <SliderRow
              testId="slider-tankDiameter"
              label={lang === 'zh' ? '罐径 D' : 'Diameter (D)'}
              displayUnit={isImp ? 'ft' : 'm'}
              displayDecimals={1}
              toDisplay={isImp ? mToFt : undefined}
              fromDisplay={isImp ? ftToM : undefined}
              value={params.tankDiameter}
              min={3.2}
              max={15.0}
              step={0.2}
              onChange={(v) => updateParams({ tankDiameter: v })}
            />
            <SliderRow
              testId="slider-tankHeight"
              label={lang === 'zh' ? '直筒高 H' : 'Height (H)'}
              displayUnit={isImp ? 'ft' : 'm'}
              displayDecimals={1}
              toDisplay={isImp ? mToFt : undefined}
              fromDisplay={isImp ? ftToM : undefined}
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
              displayUnit="d"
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
          displayUnit="%"
          value={params.liquidFillPct}
          min={65}
          max={88}
          onChange={(v) => updateParams({ liquidFillPct: v })}
        />
        <SliderRow
          testId="slider-volatileSolidsKgM3"
          label={lang === 'zh' ? '挥发固含量 VS' : 'Volatile Solids'}
          displayUnit="kg/m³"
          value={params.volatileSolidsKgM3}
          min={20}
          max={120}
          step={2}
          onChange={(v) => updateParams({ volatileSolidsKgM3: v })}
        />
        <SliderRow
          testId="slider-operatingTempC"
          label={lang === 'zh' ? '反应温度' : 'Temperature'}
          displayUnit={isImp ? '°F' : '°C'}
          displayDecimals={1}
          toDisplay={isImp ? cToF : undefined}
          fromDisplay={isImp ? fToC : undefined}
          value={params.operatingTempC}
          min={32}
          max={58}
          step={0.5}
          onChange={(v) => updateParams({ operatingTempC: v })}
        />
        <SliderRow
          testId="slider-agitatorRpm"
          label={lang === 'zh' ? '搅拌转速' : 'Agitator'}
          displayUnit="rpm"
          value={params.agitatorRpm}
          min={6}
          max={48}
          onChange={(v) => updateParams({ agitatorRpm: v })}
        />
      </div>

      <AssumptionsAccordion>
        <SliderRow
          label={lang === 'zh' ? '比产气率' : 'Biogas Yield'}
          displayUnit="Nm³/kg"
          displayDecimals={2}
          value={params.biogasYieldNm3PerKgVs}
          min={0.25}
          max={0.95}
          step={0.02}
          onChange={(v) => updateParams({ biogasYieldNm3PerKgVs: v })}
        />
        <SliderRow
          label={lang === 'zh' ? '甲烷含量 CH₄' : 'CH₄ Fraction'}
          displayUnit="%"
          value={params.ch4FractionPct}
          min={45}
          max={75}
          onChange={(v) => updateParams({ ch4FractionPct: v })}
        />
        <SliderRow
          label={lang === 'zh' ? 'CHP 发电效率' : 'CHP Efficiency'}
          displayUnit="%"
          value={params.chpEfficiencyPct}
          min={28}
          max={46}
          onChange={(v) => updateParams({ chpEfficiencyPct: v })}
        />
        <SliderRow
          label={lang === 'zh' ? '室外环境温度' : 'Ambient Temp.'}
          displayUnit={isImp ? '°F' : '°C'}
          displayDecimals={0}
          toDisplay={isImp ? cToF : undefined}
          fromDisplay={isImp ? fToC : undefined}
          value={params.ambientTempC}
          min={-15}
          max={35}
          onChange={(v) => updateParams({ ambientTempC: v })}
        />
      </AssumptionsAccordion>
    </div>
  );
};
