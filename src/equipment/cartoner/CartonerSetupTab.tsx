import React from 'react';
import { UI_STRINGS } from '../../core/i18n';
import { inToMm, mmToIn } from '../../core/units';
import { useSimulatorStore } from '../../core/store';
import {
  AssumptionsAccordion,
  HygienicProfilePicker,
  PresetList,
  SegmentedToggle,
  SliderRow,
} from '../../components/studio/StudioFormPrimitives';
import { CARTONER_PRESETS, type CartonerParams } from './schema';
import { calculateCartonerMetrics } from './formulas';

export const CartonerSetupTab: React.FC = () => {
  const lang = useSimulatorStore((s) => s.lang);
  const units = useSimulatorStore((s) => s.units);
  const params = useSimulatorStore((s) => s.equipmentParams.cartoner);
  const updateEquipmentParams = useSimulatorStore((s) => s.updateEquipmentParams);
  const setHygienicProfile = useSimulatorStore((s) => s.setHygienicProfile);
  const setPlaybackSpeed = useSimulatorStore((s) => s.setPlaybackSpeed);

  const updateParams = (patch: Partial<CartonerParams>) =>
    updateEquipmentParams('cartoner', patch);

  const ui = UI_STRINGS[lang];
  const derived = calculateCartonerMetrics(params);
  const isImp = units === 'imperial';

  return (
    <div className="space-y-3">
      <HygienicProfilePicker />

      <PresetList
        presets={CARTONER_PRESETS}
        showProfileBadge
        onSelect={(preset) => {
          updateParams(preset.params);
          if (preset.profile) setHygienicProfile(preset.profile);
          if (preset.playbackSpeed) setPlaybackSpeed(preset.playbackSpeed);
        }}
      />

      {/* Architecture Toggles (Motion Mode, Closure & Leaflet) */}
      <div className="space-y-1.5 rounded-xl border border-amber-200/90 bg-amber-50/50 p-1.5">
        <div className="px-1 text-[9.5px] font-bold tracking-wider text-amber-900 uppercase">
          {lang === 'zh' ? '推料运行模式' : 'Motion Mode'}
        </div>
        <SegmentedToggle
          value={params.motionMode}
          onChange={(motionMode) => updateParams({ motionMode })}
          options={[
            {
              value: 'continuous',
              label: lang === 'zh' ? '连续凸轮推料' : 'Continuous Cam',
              dataAttrName: 'data-motion-mode',
              activeClassName: 'bg-amber-600 text-white shadow-2xs',
            },
            {
              value: 'intermittent',
              label: lang === 'zh' ? '间歇步进推料' : 'Intermittent Servo',
              dataAttrName: 'data-motion-mode',
              activeClassName: 'bg-amber-600 text-white shadow-2xs',
            },
          ]}
        />

        <div className="px-1 pt-0.5 text-[9.5px] font-bold tracking-wider text-amber-900 uppercase">
          {lang === 'zh' ? '彩盒封口方式' : 'Carton Closure'}
        </div>
        <SegmentedToggle
          value={params.closureType}
          onChange={(closureType) => updateParams({ closureType })}
          options={[
            {
              value: 'hotMelt',
              label: lang === 'zh' ? '热熔胶封盒' : 'Hot-Melt Glue',
              dataAttrName: 'data-closure-type',
              activeClassName: 'bg-amber-600 text-white shadow-2xs',
            },
            {
              value: 'tuckIn',
              label: lang === 'zh' ? '机械插舌封盒' : 'Tuck-In Flaps',
              dataAttrName: 'data-closure-type',
              activeClassName: 'bg-amber-600 text-white shadow-2xs',
            },
          ]}
        />

        <button
          type="button"
          data-leaflet-toggle="true"
          onClick={() => updateParams({ includeLeaflet: !params.includeLeaflet })}
          className={`mt-1 flex w-full items-center justify-between rounded-lg border px-2.5 py-1 text-[10.5px] font-bold transition-colors cursor-pointer ${
            params.includeLeaflet
              ? 'border-amber-500 bg-amber-600 text-white'
              : 'border-amber-200 bg-white text-slate-700 hover:bg-amber-50'
          }`}
        >
          <span>{lang === 'zh' ? '折页说明书插入机' : 'Leaflet Inserter'}</span>
          <span className="font-mono text-[10px]">
            {params.includeLeaflet ? (lang === 'zh' ? '已启用' : 'ON') : lang === 'zh' ? '关闭' : 'OFF'}
          </span>
        </button>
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
            {lang === 'zh' ? '定盒速→算班产' : 'cpm → Shift'}
          </button>
          <button
            type="button"
            data-solver-mode="byShiftCartons"
            onClick={() => updateParams({ solverMode: 'byShiftCartons' })}
            className={`rounded-md px-1.5 py-1 text-[10px] font-bold cursor-pointer ${
              params.solverMode === 'byShiftCartons'
                ? 'bg-sky-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {lang === 'zh' ? '定班产→反推' : `${params.shiftHours}h → cpm`}
          </button>
        </div>

        {params.solverMode === 'bySpeed' ? (
          <SliderRow
            testId="slider-speedCpm"
            label={lang === 'zh' ? '装盒速度' : 'Carton Speed'}
            displayUnit="cpm"
            value={params.speedCpm}
            min={20}
            max={240}
            step={5}
            onChange={(v) => updateParams({ speedCpm: v })}
          />
        ) : (
          <>
            <SliderRow
              testId="slider-targetShiftCartons"
              label={lang === 'zh' ? `目标 ${params.shiftHours}h 产量` : `Target ${params.shiftHours}h Qty`}
              displayUnit="ctn"
              value={params.targetShiftCartons}
              min={5000}
              max={150000}
              step={1000}
              onChange={(v) => updateParams({ targetShiftCartons: v })}
            />
            <SliderRow
              label={lang === 'zh' ? '反推盒速' : 'Solved Speed'}
              valueDisplay={`${derived.effectiveCpm.toFixed(0)} cpm`}
              value={Math.round(derived.effectiveCpm)}
              min={20}
              max={240}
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

      {/* Carton Dimensions */}
      <div className="space-y-2">
        <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
          {lang === 'zh' ? '彩盒尺寸' : 'Carton Dimensions'}
        </div>
        <SliderRow
          testId="slider-cartonLengthMm"
          label={lang === 'zh' ? '插装深度 L (Z向)' : 'Depth L (Z)'}
          displayUnit={isImp ? 'in' : 'mm'}
          displayDecimals={isImp ? 2 : 0}
          toDisplay={isImp ? mmToIn : undefined}
          fromDisplay={isImp ? inToMm : undefined}
          value={params.cartonLengthMm}
          min={60}
          max={240}
          step={5}
          onChange={(v) => updateParams({ cartonLengthMm: v })}
        />
        <SliderRow
          testId="slider-cartonWidthMm"
          label={lang === 'zh' ? '节距宽度 W (X向)' : 'Width W (X)'}
          displayUnit={isImp ? 'in' : 'mm'}
          displayDecimals={isImp ? 2 : 0}
          toDisplay={isImp ? mmToIn : undefined}
          fromDisplay={isImp ? inToMm : undefined}
          value={params.cartonWidthMm}
          min={30}
          max={110}
          step={1}
          onChange={(v) => updateParams({ cartonWidthMm: v })}
        />
        <SliderRow
          testId="slider-cartonHeightMm"
          label={lang === 'zh' ? '彩盒高度 H (Y向)' : 'Height H (Y)'}
          displayUnit={isImp ? 'in' : 'mm'}
          displayDecimals={isImp ? 2 : 0}
          toDisplay={isImp ? mmToIn : undefined}
          fromDisplay={isImp ? inToMm : undefined}
          value={params.cartonHeightMm}
          min={20}
          max={95}
          step={1}
          onChange={(v) => updateParams({ cartonHeightMm: v })}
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
          label={lang === 'zh' ? '料仓容量' : 'Magazine Capacity'}
          displayUnit="pcs"
          value={params.magazineCapacity}
          min={250}
          max={1200}
          step={50}
          onChange={(v) => updateParams({ magazineCapacity: v })}
        />
        {params.closureType === 'hotMelt' && (
          <SliderRow
            label={lang === 'zh' ? '单盒胶量' : 'Glue per Carton'}
            displayUnit="g"
            displayDecimals={1}
            value={params.glueGramsPerCarton}
            min={0.2}
            max={2.0}
            step={0.1}
            onChange={(v) => updateParams({ glueGramsPerCarton: v })}
          />
        )}
      </AssumptionsAccordion>
    </div>
  );
};
