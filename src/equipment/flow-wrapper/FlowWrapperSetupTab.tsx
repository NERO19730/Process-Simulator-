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
import { FLOW_WRAPPER_PRESETS, type FlowWrapperParams } from './schema';
import { calculateFlowWrapperMetrics } from './formulas';

export const FlowWrapperSetupTab: React.FC = () => {
  const lang = useSimulatorStore((s) => s.lang);
  const units = useSimulatorStore((s) => s.units);
  const params = useSimulatorStore((s) => s.equipmentParams['flow-wrapper']);
  const updateEquipmentParams = useSimulatorStore((s) => s.updateEquipmentParams);
  const setHygienicProfile = useSimulatorStore((s) => s.setHygienicProfile);
  const setPlaybackSpeed = useSimulatorStore((s) => s.setPlaybackSpeed);
  const sendFlowWrapperToCasePacker = useSimulatorStore((s) => s.sendFlowWrapperToCasePacker);

  const updateParams = (patch: Partial<FlowWrapperParams>) =>
    updateEquipmentParams('flow-wrapper', patch);

  const ui = UI_STRINGS[lang];
  const derived = calculateFlowWrapperMetrics(params);
  const isImp = units === 'imperial';

  return (
    <div className="space-y-3">
      <HygienicProfilePicker />

      <PresetList
        presets={FLOW_WRAPPER_PRESETS}
        showProfileBadge
        onSelect={(preset) => {
          updateParams(preset.params);
          if (preset.profile) setHygienicProfile(preset.profile);
          if (preset.playbackSpeed) setPlaybackSpeed(preset.playbackSpeed);
        }}
      />

      {/* Architecture Toggles (Infeed & End-Sealing Head) */}
      <div className="space-y-1.5 rounded-xl border border-sky-200/90 bg-sky-50/50 p-1.5">
        <div className="px-1 text-[9.5px] font-bold tracking-wider text-sky-900 uppercase">
          {lang === 'zh' ? '进料机构' : 'Infeed Architecture'}
        </div>
        <SegmentedToggle
          value={params.infeedType}
          onChange={(infeedType) => updateParams({ infeedType })}
          options={[
            {
              value: 'lugChain',
              label: lang === 'zh' ? '推杆链条' : 'Lug Chain',
              dataAttrName: 'data-infeed-type',
            },
            {
              value: 'smartBelt',
              label: lang === 'zh' ? '智能皮带' : 'Smart Belt',
              dataAttrName: 'data-infeed-type',
            },
          ]}
        />

        <div className="px-1 pt-0.5 text-[9.5px] font-bold tracking-wider text-sky-900 uppercase">
          {lang === 'zh' ? '横封机构' : 'End-Seal Head'}
        </div>
        <SegmentedToggle
          value={params.sealingHeadType}
          onChange={(sealingHeadType) => updateParams({ sealingHeadType })}
          options={[
            {
              value: 'rotary',
              label: lang === 'zh' ? '旋转横封' : 'Rotary Jaws',
              dataAttrName: 'data-sealing-head',
            },
            {
              value: 'boxMotion',
              label: lang === 'zh' ? '往复长停留' : 'Box-Motion',
              dataAttrName: 'data-sealing-head',
            },
          ]}
        />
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
            {lang === 'zh' ? '定班产→反推' : `${params.shiftHours}h → Speed`}
          </button>
        </div>

        {params.solverMode === 'bySpeed' ? (
          <SliderRow
            testId="slider-speedPpm"
            label={lang === 'zh' ? '包装速度' : 'Line Speed'}
            displayUnit="ppm"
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
              label={lang === 'zh' ? `目标 ${params.shiftHours}h 班产` : `Target ${params.shiftHours}h Shift`}
              displayUnit="pks"
              value={params.targetShiftPacks}
              min={9600}
              max={Math.round(300 * 60 * params.shiftHours)}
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
          displayUnit="%"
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
          displayUnit={isImp ? 'in' : 'mm'}
          displayDecimals={isImp ? 2 : 0}
          toDisplay={isImp ? mmToIn : undefined}
          fromDisplay={isImp ? inToMm : undefined}
          value={params.productLength}
          min={60}
          max={300}
          step={1}
          onChange={(v) => updateParams({ productLength: v })}
        />
        <SliderRow
          testId="slider-productWidth"
          label={lang === 'zh' ? '宽度 W' : 'Width (W)'}
          displayUnit={isImp ? 'in' : 'mm'}
          displayDecimals={isImp ? 2 : 0}
          toDisplay={isImp ? mmToIn : undefined}
          fromDisplay={isImp ? inToMm : undefined}
          value={params.productWidth}
          min={30}
          max={160}
          step={1}
          onChange={(v) => updateParams({ productWidth: v })}
        />
        <SliderRow
          testId="slider-productHeight"
          label={lang === 'zh' ? '高度 H' : 'Height (H)'}
          displayUnit={isImp ? 'in' : 'mm'}
          displayDecimals={isImp ? 2 : 0}
          toDisplay={isImp ? mmToIn : undefined}
          fromDisplay={isImp ? inToMm : undefined}
          value={params.productHeight}
          min={10}
          max={80}
          step={1}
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
          label={lang === 'zh' ? '单端横封边' : 'End Seal (ea)'}
          displayUnit="mm"
          value={params.endSealMm}
          min={8}
          max={30}
          onChange={(v) => updateParams({ endSealMm: v })}
        />
        <SliderRow
          label={lang === 'zh' ? '纵封搭接边' : 'Fin Seal Lap'}
          displayUnit="mm"
          value={params.finSealMm}
          min={12}
          max={40}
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

      {/* Existing Wave 1-3 Downstream Line Sync */}
      <button
        type="button"
        data-testid="send-to-case-packer-btn"
        onClick={sendFlowWrapperToCasePacker}
        className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-sky-300 bg-sky-50 px-3 py-2 text-[11px] font-bold text-sky-900 transition-colors hover:bg-sky-600 hover:text-white cursor-pointer"
      >
        <span>{ui.sendToCasePacker}</span>
      </button>
    </div>
  );
};
