import React from 'react';
import { UI_STRINGS } from '../../core/i18n';
import { LB_PER_KG, inToMm, mmToIn } from '../../core/units';
import { useSimulatorStore } from '../../core/store';
import {
  AssumptionsAccordion,
  HygienicProfilePicker,
  PresetList,
  SegmentedToggle,
  SliderRow,
} from '../../components/studio/StudioFormPrimitives';
import { PALLETIZER_PRESETS, type PalletizerParams } from './schema';
import { calculatePalletizerMetrics } from './formulas';

export const PalletizerSetupTab: React.FC = () => {
  const lang = useSimulatorStore((s) => s.lang);
  const units = useSimulatorStore((s) => s.units);
  const params = useSimulatorStore((s) => s.equipmentParams.palletizer);
  const updateEquipmentParams = useSimulatorStore((s) => s.updateEquipmentParams);
  const setHygienicProfile = useSimulatorStore((s) => s.setHygienicProfile);
  const setPlaybackSpeed = useSimulatorStore((s) => s.setPlaybackSpeed);

  const updateParams = (patch: Partial<PalletizerParams>) =>
    updateEquipmentParams('palletizer', patch);

  const ui = UI_STRINGS[lang];
  const derived = calculatePalletizerMetrics(params);
  const isImp = units === 'imperial';

  return (
    <div className="space-y-3">
      <HygienicProfilePicker />

      <PresetList
        presets={PALLETIZER_PRESETS}
        showProfileBadge
        onSelect={(preset) => {
          updateParams(preset.params);
          if (preset.profile) setHygienicProfile(preset.profile);
          if (preset.playbackSpeed) setPlaybackSpeed(preset.playbackSpeed);
        }}
      />

      {/* Architecture Toggles (Mechanism, Pallet Standard & Layer Pattern) */}
      <div className="space-y-1.5 rounded-xl border border-amber-200/90 bg-amber-50/50 p-1.5">
        <div className="px-1 text-[9.5px] font-bold tracking-wider text-amber-900 uppercase">
          {lang === 'zh' ? '码垛机构架构' : 'Palletizer Architecture'}
        </div>
        <SegmentedToggle
          value={params.palletizerType}
          onChange={(palletizerType) => updateParams({ palletizerType })}
          options={[
            {
              value: 'robotic4Axis',
              label: lang === 'zh' ? '4轴码垛机器人' : '4-Axis Robot',
              dataAttrName: 'data-palletizer-type',
              activeClassName: 'bg-amber-600 text-white shadow-2xs',
            },
            {
              value: 'highLevelLayer',
              label: lang === 'zh' ? '高位整层码垛' : 'High-Level Layer',
              dataAttrName: 'data-palletizer-type',
              activeClassName: 'bg-amber-600 text-white shadow-2xs',
            },
          ]}
        />

        <div className="px-1 pt-0.5 text-[9.5px] font-bold tracking-wider text-amber-900 uppercase">
          {lang === 'zh' ? '托盘标准' : 'Pallet Standard'}
        </div>
        <SegmentedToggle
          value={params.palletStandard}
          onChange={(palletStandard) => updateParams({ palletStandard })}
          options={[
            {
              value: 'EUR',
              label: 'EUR 1200×800',
              dataAttrName: 'data-pallet-std',
              activeClassName: 'bg-amber-600 text-white shadow-2xs',
            },
            {
              value: 'GMA',
              label: 'GMA 1219×1016',
              dataAttrName: 'data-pallet-std',
              activeClassName: 'bg-amber-600 text-white shadow-2xs',
            },
          ]}
        />

        <div className="px-1 pt-0.5 text-[9.5px] font-bold tracking-wider text-amber-900 uppercase">
          {lang === 'zh' ? '垛形排布模式' : 'Stack Pattern'}
        </div>
        <SegmentedToggle
          value={params.layerPattern}
          onChange={(layerPattern) => updateParams({ layerPattern })}
          options={[
            {
              value: 'interlocked',
              label: lang === 'zh' ? '交错互锁码垛' : 'Interlocked',
              dataAttrName: 'data-layer-pattern',
              activeClassName: 'bg-amber-600 text-white shadow-2xs',
            },
            {
              value: 'column',
              label: lang === 'zh' ? '对齐立柱码垛' : 'Column',
              dataAttrName: 'data-layer-pattern',
              activeClassName: 'bg-amber-600 text-white shadow-2xs',
            },
          ]}
        />
      </div>

      {/* Bidirectional Throughput Solver */}
      <div className="space-y-2.5 rounded-xl border border-slate-200/80 bg-slate-50/60 p-2.5">
        <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-white p-0.5">
          <button
            type="button"
            data-solver-mode="byCaseRate"
            onClick={() => updateParams({ solverMode: 'byCaseRate' })}
            className={`rounded-md px-1.5 py-1 text-[10px] font-bold cursor-pointer ${
              params.solverMode === 'byCaseRate'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {lang === 'zh' ? '定箱速→算托数' : 'cpm → Pallets'}
          </button>
          <button
            type="button"
            data-solver-mode="byShiftPallets"
            onClick={() => updateParams({ solverMode: 'byShiftPallets' })}
            className={`rounded-md px-1.5 py-1 text-[10px] font-bold cursor-pointer ${
              params.solverMode === 'byShiftPallets'
                ? 'bg-sky-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {lang === 'zh' ? '定班托→反推' : `${params.shiftHours}h → cpm`}
          </button>
        </div>

        {params.solverMode === 'byCaseRate' ? (
          <SliderRow
            testId="slider-caseRateCpm"
            label={lang === 'zh' ? '进箱节拍' : 'Case Rate'}
            displayUnit="cpm"
            value={params.caseRateCpm}
            min={4}
            max={45}
            step={1}
            onChange={(v) => updateParams({ caseRateCpm: v })}
          />
        ) : (
          <>
            <SliderRow
              testId="slider-targetShiftPallets"
              label={lang === 'zh' ? `目标 ${params.shiftHours}h 托数` : `Target ${params.shiftHours}h Pallets`}
              displayUnit="pal"
              value={params.targetShiftPallets}
              min={10}
              max={400}
              step={5}
              onChange={(v) => updateParams({ targetShiftPallets: v })}
            />
            <SliderRow
              label={lang === 'zh' ? '反推箱速' : 'Solved Rate'}
              valueDisplay={`${derived.effectiveCaseRateCpm.toFixed(0)} cpm`}
              value={Math.round(derived.effectiveCaseRateCpm)}
              min={4}
              max={45}
              disabled
              badge={ui.solvedBadge}
              onChange={() => {}}
            />
          </>
        )}

        <SliderRow
          testId="slider-efficiencyPct"
          label="OEE"
          displayUnit="%"
          value={params.efficiencyPct}
          min={50}
          max={100}
          onChange={(v) => updateParams({ efficiencyPct: v })}
        />
      </div>

      {/* Case & Stack Dimensions */}
      <div className="space-y-2">
        <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
          {lang === 'zh' ? '纸箱规格与层数' : 'Case & Stack Specs'}
        </div>
        <SliderRow
          testId="slider-caseLengthMm"
          label={lang === 'zh' ? '箱长 L' : 'Length (L)'}
          displayUnit={isImp ? 'in' : 'mm'}
          displayDecimals={isImp ? 2 : 0}
          toDisplay={isImp ? mmToIn : undefined}
          fromDisplay={isImp ? inToMm : undefined}
          value={params.caseLengthMm}
          min={220}
          max={520}
          step={10}
          onChange={(v) => updateParams({ caseLengthMm: v })}
        />
        <SliderRow
          testId="slider-caseWidthMm"
          label={lang === 'zh' ? '箱宽 W' : 'Width (W)'}
          displayUnit={isImp ? 'in' : 'mm'}
          displayDecimals={isImp ? 2 : 0}
          toDisplay={isImp ? mmToIn : undefined}
          fromDisplay={isImp ? inToMm : undefined}
          value={params.caseWidthMm}
          min={160}
          max={380}
          step={10}
          onChange={(v) => updateParams({ caseWidthMm: v })}
        />
        <SliderRow
          testId="slider-caseHeightMm"
          label={lang === 'zh' ? '箱高 H' : 'Height (H)'}
          displayUnit={isImp ? 'in' : 'mm'}
          displayDecimals={isImp ? 2 : 0}
          toDisplay={isImp ? mmToIn : undefined}
          fromDisplay={isImp ? inToMm : undefined}
          value={params.caseHeightMm}
          min={140}
          max={360}
          step={10}
          onChange={(v) => updateParams({ caseHeightMm: v })}
        />
        <SliderRow
          testId="slider-caseWeightKg"
          label={lang === 'zh' ? '单箱重量' : 'Case Weight'}
          displayUnit={isImp ? 'lb' : 'kg'}
          displayDecimals={isImp ? 1 : 0}
          toDisplay={isImp ? (kg) => kg * LB_PER_KG : undefined}
          fromDisplay={isImp ? (lb) => lb / LB_PER_KG : undefined}
          value={params.caseWeightKg}
          min={2}
          max={30}
          step={1}
          onChange={(v) => updateParams({ caseWeightKg: v })}
        />
        <SliderRow
          testId="slider-layersCount"
          label={lang === 'zh' ? '码垛层数' : 'Layers Count'}
          displayUnit="L"
          value={params.layersCount}
          min={2}
          max={8}
          step={1}
          onChange={(v) => updateParams({ layersCount: v })}
        />
      </div>

      {/* Basis & Assumptions */}
      <AssumptionsAccordion>
        <div className="flex items-center justify-between text-[10px] font-semibold text-slate-600">
          <span>{lang === 'zh' ? '班次时长' : 'Shift Hours'}</span>
          <div className="flex gap-1">
            {[8, 10, 12].map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => updateParams({ shiftHours: h })}
                className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold cursor-pointer ${
                  params.shiftHours === h
                    ? 'bg-sky-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-600'
                }`}
              >
                {h}h
              </button>
            ))}
          </div>
        </div>
        <SliderRow
          label={lang === 'zh' ? '限高上限' : 'Max Stack Height'}
          displayUnit="mm"
          value={params.maxStackHeightMm}
          min={1200}
          max={2200}
          step={50}
          onChange={(v) => updateParams({ maxStackHeightMm: v })}
        />
        <SliderRow
          label={lang === 'zh' ? '空托盘皮重' : 'Pallet Tare Weight'}
          displayUnit="kg"
          value={params.palletTareKg}
          min={18}
          max={32}
          step={1}
          onChange={(v) => updateParams({ palletTareKg: v })}
        />
      </AssumptionsAccordion>
    </div>
  );
};
