import React from 'react';
import { UI_STRINGS } from '../../core/i18n';
import { GAL_PER_M3, inToMm, mmToIn } from '../../core/units';
import { useSimulatorStore } from '../../core/store';
import {
  AssumptionsAccordion,
  HygienicProfilePicker,
  PresetList,
  SegmentedToggle,
  SliderRow,
} from '../../components/studio/StudioFormPrimitives';
import { ROTARY_FILLER_PRESETS, type RotaryFillerParams } from './schema';
import { calculateRotaryFillerMetrics } from './formulas';

export const RotaryFillerSetupTab: React.FC = () => {
  const lang = useSimulatorStore((s) => s.lang);
  const units = useSimulatorStore((s) => s.units);
  const params = useSimulatorStore((s) => s.equipmentParams['rotary-filler']);
  const updateEquipmentParams = useSimulatorStore((s) => s.updateEquipmentParams);
  const setHygienicProfile = useSimulatorStore((s) => s.setHygienicProfile);
  const setPlaybackSpeed = useSimulatorStore((s) => s.setPlaybackSpeed);

  const updateParams = (patch: Partial<RotaryFillerParams>) =>
    updateEquipmentParams('rotary-filler', patch);

  const ui = UI_STRINGS[lang];
  const derived = calculateRotaryFillerMetrics(params);
  const isImp = units === 'imperial';

  return (
    <div className="space-y-3">
      <HygienicProfilePicker />

      <PresetList
        presets={ROTARY_FILLER_PRESETS}
        showProfileBadge
        onSelect={(preset) => {
          updateParams(preset.params);
          if (preset.profile) setHygienicProfile(preset.profile);
          if (preset.playbackSpeed) setPlaybackSpeed(preset.playbackSpeed);
        }}
      />

      {/* Architecture Toggles (Filling Valve & Capper) */}
      <div className="space-y-1.5 rounded-xl border border-sky-200/90 bg-sky-50/50 p-1.5">
        <div className="px-1 text-[9.5px] font-bold tracking-wider text-sky-900 uppercase">
          {lang === 'zh' ? '灌装架构' : 'Filling Technology'}
        </div>
        <SegmentedToggle
          value={params.fillerType}
          onChange={(fillerType) => updateParams({ fillerType })}
          options={[
            {
              value: 'gravity',
              label: lang === 'zh' ? '重力液位阀' : 'Gravity Valve',
              dataAttrName: 'data-filler-type',
            },
            {
              value: 'volumetricPiston',
              label: lang === 'zh' ? '容积柱塞阀' : 'Volumetric Piston',
              dataAttrName: 'data-filler-type',
            },
          ]}
        />

        <div className="px-1 pt-0.5 text-[9.5px] font-bold tracking-wider text-sky-900 uppercase">
          {lang === 'zh' ? '封盖机构' : 'Capping System'}
        </div>
        <SegmentedToggle
          value={params.capType}
          onChange={(capType) => updateParams({ capType })}
          options={[
            {
              value: 'screwCap',
              label: lang === 'zh' ? '伺服旋盖' : 'Servo Screw Cap',
              dataAttrName: 'data-cap-type',
            },
            {
              value: 'snapCap',
              label: lang === 'zh' ? '压盖扣盖' : 'Press Snap Cap',
              dataAttrName: 'data-cap-type',
            },
          ]}
        />
      </div>

      {/* Bidirectional Throughput Solver */}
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
            {lang === 'zh' ? '定瓶速→算班产' : 'bph → Volume'}
          </button>
          <button
            type="button"
            data-solver-mode="byShiftLiters"
            onClick={() => updateParams({ solverMode: 'byShiftLiters' })}
            className={`rounded-md px-1.5 py-1 text-[10px] font-bold cursor-pointer ${
              params.solverMode === 'byShiftLiters'
                ? 'bg-sky-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {lang === 'zh' ? '定班产→反推' : `${params.shiftHours}h → bph`}
          </button>
        </div>

        {params.solverMode === 'bySpeed' ? (
          <SliderRow
            testId="slider-speedBph"
            label={lang === 'zh' ? '整机瓶速' : 'Line Speed'}
            displayUnit="bph"
            value={params.speedBph}
            min={2000}
            max={24000}
            step={500}
            onChange={(v) => updateParams({ speedBph: v })}
          />
        ) : (
          <>
            <SliderRow
              testId="slider-targetShiftLiters"
              label={lang === 'zh' ? `目标 ${params.shiftHours}h 班产` : `Target ${params.shiftHours}h Vol`}
              displayUnit={isImp ? 'gal' : 'L'}
              displayDecimals={0}
              toDisplay={isImp ? (l) => (l / 1000) * GAL_PER_M3 : undefined}
              fromDisplay={isImp ? (gal) => (gal / GAL_PER_M3) * 1000 : undefined}
              value={params.targetShiftLiters}
              min={2000}
              max={150000}
              step={1000}
              onChange={(v) => updateParams({ targetShiftLiters: v })}
            />
            <SliderRow
              label={lang === 'zh' ? '反推瓶速' : 'Solved Speed'}
              valueDisplay={`${Math.round(derived.effectiveBph).toLocaleString('en-US')} bph`}
              value={Math.round(derived.effectiveBph)}
              min={2000}
              max={24000}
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

      {/* Container & Liquid Parameters */}
      <div className="space-y-2">
        <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
          {lang === 'zh' ? '瓶体与料液参数' : 'Bottle & Liquid Specs'}
        </div>
        <SliderRow
          testId="slider-fillVolumeMl"
          label={lang === 'zh' ? '单瓶灌装量' : 'Fill Volume'}
          displayUnit={isImp ? 'fl oz' : 'mL'}
          displayDecimals={isImp ? 1 : 0}
          toDisplay={isImp ? (ml) => ml / 29.5735296 : undefined}
          fromDisplay={isImp ? (oz) => oz * 29.5735296 : undefined}
          value={params.fillVolumeMl}
          min={150}
          max={2000}
          step={25}
          onChange={(v) => updateParams({ fillVolumeMl: v })}
        />
        <SliderRow
          testId="slider-bottleDiameterMm"
          label={lang === 'zh' ? '瓶身外径 Ø' : 'Bottle Ø'}
          displayUnit={isImp ? 'in' : 'mm'}
          displayDecimals={isImp ? 2 : 0}
          toDisplay={isImp ? mmToIn : undefined}
          fromDisplay={isImp ? inToMm : undefined}
          value={params.bottleDiameterMm}
          min={48}
          max={98}
          step={1}
          onChange={(v) => updateParams({ bottleDiameterMm: v })}
        />
        <SliderRow
          testId="slider-bottleHeightMm"
          label={lang === 'zh' ? '瓶体高度 H' : 'Bottle Height'}
          displayUnit={isImp ? 'in' : 'mm'}
          displayDecimals={isImp ? 2 : 0}
          toDisplay={isImp ? mmToIn : undefined}
          fromDisplay={isImp ? inToMm : undefined}
          value={params.bottleHeightMm}
          min={120}
          max={320}
          step={5}
          onChange={(v) => updateParams({ bottleHeightMm: v })}
        />
        <SliderRow
          testId="slider-viscosityCp"
          label={lang === 'zh' ? '物料粘度' : 'Viscosity'}
          displayUnit="cP"
          value={params.viscosityCp}
          min={1}
          max={2500}
          step={10}
          onChange={(v) => updateParams({ viscosityCp: v })}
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
          label={lang === 'zh' ? '工艺灌装阀数' : 'Valve Count'}
          displayUnit="ea"
          value={params.valveCount}
          min={12}
          max={36}
          step={2}
          onChange={(v) => updateParams({ valveCount: v })}
        />
        <SliderRow
          label={lang === 'zh' ? 'CIP 清洗周期' : 'CIP Cycle'}
          displayUnit="min"
          value={params.cipCycleMin}
          min={15}
          max={60}
          step={5}
          onChange={(v) => updateParams({ cipCycleMin: v })}
        />
      </AssumptionsAccordion>
    </div>
  );
};
