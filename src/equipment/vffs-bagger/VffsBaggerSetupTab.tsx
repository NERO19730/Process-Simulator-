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
import { VFFS_BAGGER_PRESETS, type VffsBaggerParams } from './schema';
import { calculateVffsBaggerMetrics } from './formulas';

export const VffsBaggerSetupTab: React.FC = () => {
  const lang = useSimulatorStore((s) => s.lang);
  const units = useSimulatorStore((s) => s.units);
  const params = useSimulatorStore((s) => s.equipmentParams['vffs-bagger']);
  const updateEquipmentParams = useSimulatorStore((s) => s.updateEquipmentParams);
  const setHygienicProfile = useSimulatorStore((s) => s.setHygienicProfile);
  const setPlaybackSpeed = useSimulatorStore((s) => s.setPlaybackSpeed);

  const updateParams = (patch: Partial<VffsBaggerParams>) =>
    updateEquipmentParams('vffs-bagger', patch);

  const ui = UI_STRINGS[lang];
  const derived = calculateVffsBaggerMetrics(params);
  const isImp = units === 'imperial';

  return (
    <div className="space-y-3">
      <HygienicProfilePicker />

      <PresetList
        presets={VFFS_BAGGER_PRESETS}
        showProfileBadge
        onSelect={(preset) => {
          updateParams(preset.params);
          if (preset.profile) setHygienicProfile(preset.profile);
          if (preset.playbackSpeed) setPlaybackSpeed(preset.playbackSpeed);
        }}
      />

      {/* Architecture Toggles (Dosing Head & Bag Style) */}
      <div className="space-y-1.5 rounded-xl border border-sky-200/90 bg-sky-50/50 p-1.5">
        <div className="px-1 text-[9.5px] font-bold tracking-wider text-sky-900 uppercase">
          {lang === 'zh' ? '顶部计量架构' : 'Overhead Dosing Head'}
        </div>
        <SegmentedToggle
          value={params.dosingType}
          onChange={(dosingType) => updateParams({ dosingType })}
          options={[
            {
              value: 'multihead',
              label: lang === 'zh' ? '10斗多头组合秤' : '10-Head Weigher',
              dataAttrName: 'data-dosing-type',
            },
            {
              value: 'auger',
              label: lang === 'zh' ? '伺服螺杆充填' : 'Servo Auger',
              dataAttrName: 'data-dosing-type',
            },
          ]}
        />

        <div className="px-1 pt-0.5 text-[9.5px] font-bold tracking-wider text-sky-900 uppercase">
          {lang === 'zh' ? '袋型结构' : 'Pouch Style'}
        </div>
        <SegmentedToggle
          value={params.bagStyle}
          onChange={(bagStyle) => updateParams({ bagStyle })}
          options={[
            {
              value: 'pillow',
              label: lang === 'zh' ? '枕式背封袋' : 'Pillow Bag',
              dataAttrName: 'data-bag-style',
            },
            {
              value: 'gussetedBlock',
              label: lang === 'zh' ? '折边块底袋' : 'Block-Bottom',
              dataAttrName: 'data-bag-style',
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
            {lang === 'zh' ? '定袋速→算班产' : 'Speed → Mass'}
          </button>
          <button
            type="button"
            data-solver-mode="byShiftWeight"
            onClick={() => updateParams({ solverMode: 'byShiftWeight' })}
            className={`rounded-md px-1.5 py-1 text-[10px] font-bold cursor-pointer ${
              params.solverMode === 'byShiftWeight'
                ? 'bg-sky-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {lang === 'zh' ? '定班产→反推' : `${params.shiftHours}h → bpm`}
          </button>
        </div>

        {params.solverMode === 'bySpeed' ? (
          <SliderRow
            testId="slider-speedBpm"
            label={lang === 'zh' ? '制袋速度' : 'Bag Speed'}
            displayUnit="bpm"
            value={params.speedBpm}
            min={20}
            max={160}
            step={5}
            onChange={(v) => updateParams({ speedBpm: v })}
          />
        ) : (
          <>
            <SliderRow
              testId="slider-targetShiftKg"
              label={lang === 'zh' ? `目标 ${params.shiftHours}h 班产` : `Target ${params.shiftHours}h Mass`}
              displayUnit={isImp ? 'lb' : 'kg'}
              displayDecimals={0}
              toDisplay={isImp ? (kg) => kg * LB_PER_KG : undefined}
              fromDisplay={isImp ? (lb) => lb / LB_PER_KG : undefined}
              value={params.targetShiftKg}
              min={500}
              max={40000}
              step={250}
              onChange={(v) => updateParams({ targetShiftKg: v })}
            />
            <SliderRow
              label={lang === 'zh' ? '反推袋速' : 'Solved Speed'}
              valueDisplay={`${derived.effectiveBpm.toFixed(0)} bpm`}
              value={Math.round(derived.effectiveBpm)}
              min={20}
              max={160}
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

      {/* Pouch & Dose Geometry */}
      <div className="space-y-2">
        <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
          {lang === 'zh' ? '袋型与单袋克重' : 'Pouch & Dose Geometry'}
        </div>
        <SliderRow
          testId="slider-targetWeightG"
          label={lang === 'zh' ? '单袋目标克重' : 'Target Weight'}
          displayUnit={isImp ? 'oz' : 'g'}
          displayDecimals={isImp ? 1 : 0}
          toDisplay={isImp ? (g) => g / 28.349523 : undefined}
          fromDisplay={isImp ? (oz) => oz * 28.349523 : undefined}
          value={params.targetWeightG}
          min={20}
          max={2000}
          step={10}
          onChange={(v) => updateParams({ targetWeightG: v })}
        />
        <SliderRow
          testId="slider-bagWidthMm"
          label={lang === 'zh' ? '折平袋宽 W' : 'Bag Width (W)'}
          displayUnit={isImp ? 'in' : 'mm'}
          displayDecimals={isImp ? 2 : 0}
          toDisplay={isImp ? mmToIn : undefined}
          fromDisplay={isImp ? inToMm : undefined}
          value={params.bagWidthMm}
          min={80}
          max={320}
          step={5}
          onChange={(v) => updateParams({ bagWidthMm: v })}
        />
        <SliderRow
          testId="slider-bagLengthMm"
          label={lang === 'zh' ? '单袋长 L' : 'Bag Length (L)'}
          displayUnit={isImp ? 'in' : 'mm'}
          displayDecimals={isImp ? 2 : 0}
          toDisplay={isImp ? mmToIn : undefined}
          fromDisplay={isImp ? inToMm : undefined}
          value={params.bagLengthMm}
          min={100}
          max={360}
          step={5}
          onChange={(v) => updateParams({ bagLengthMm: v })}
        />
        {params.bagStyle === 'gussetedBlock' && (
          <SliderRow
            testId="slider-gussetDepthMm"
            label={lang === 'zh' ? '侧折边深度 G' : 'Gusset Depth (G)'}
            displayUnit={isImp ? 'in' : 'mm'}
            displayDecimals={isImp ? 2 : 0}
            toDisplay={isImp ? mmToIn : undefined}
            fromDisplay={isImp ? inToMm : undefined}
            value={params.gussetDepthMm}
            min={0}
            max={80}
            step={2}
            onChange={(v) => updateParams({ gussetDepthMm: v })}
          />
        )}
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
          label={lang === 'zh' ? '纵封搭接宽' : 'Fin Seal Lap'}
          displayUnit="mm"
          value={params.finSealMm}
          min={12}
          max={35}
          onChange={(v) => updateParams({ finSealMm: v })}
        />
        <SliderRow
          label={lang === 'zh' ? '单卷膜长' : 'Film Roll Length'}
          displayUnit="m"
          value={params.rollLengthM}
          min={500}
          max={5000}
          step={100}
          onChange={(v) => updateParams({ rollLengthM: v })}
        />
      </AssumptionsAccordion>
    </div>
  );
};
