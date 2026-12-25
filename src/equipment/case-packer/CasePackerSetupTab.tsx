import React from 'react';
import { Grid3X3 } from 'lucide-react';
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
import { CASE_PACKER_PRESETS, type CasePackerParams } from './schema';
import { calculateCasePackerMetrics } from './formulas';

export const CasePackerSetupTab: React.FC = () => {
  const lang = useSimulatorStore((s) => s.lang);
  const units = useSimulatorStore((s) => s.units);
  const params = useSimulatorStore((s) => s.equipmentParams['case-packer']);
  const updateEquipmentParams = useSimulatorStore((s) => s.updateEquipmentParams);
  const setHygienicProfile = useSimulatorStore((s) => s.setHygienicProfile);
  const setPlaybackSpeed = useSimulatorStore((s) => s.setPlaybackSpeed);

  const updateParams = (patch: Partial<CasePackerParams>) =>
    updateEquipmentParams('case-packer', patch);

  const ui = UI_STRINGS[lang];
  const derived = calculateCasePackerMetrics(params);
  const isImp = units === 'imperial';

  return (
    <div className="space-y-3">
      <HygienicProfilePicker />

      <PresetList
        presets={CASE_PACKER_PRESETS}
        showProfileBadge
        onSelect={(preset) => {
          updateParams(preset.params);
          if (preset.profile) setHygienicProfile(preset.profile);
          if (preset.playbackSpeed) setPlaybackSpeed(preset.playbackSpeed);
        }}
      />

      {/* Architecture Toggles (Loading Architecture & Case Sealing) */}
      <div className="space-y-1.5 rounded-xl border border-sky-200/90 bg-sky-50/50 p-1.5">
        <div className="px-1 text-[9.5px] font-bold tracking-wider text-sky-900 uppercase">
          {lang === 'zh' ? '装箱架构' : 'Loading Architecture'}
        </div>
        <SegmentedToggle
          value={params.loadStyle}
          onChange={(loadStyle) => updateParams({ loadStyle })}
          options={[
            {
              value: 'topLoad',
              label: lang === 'zh' ? '顶装龙门' : 'Top-Load',
              dataAttrName: 'data-load-style',
            },
            {
              value: 'sideLoad',
              label: lang === 'zh' ? '卧式侧推' : 'Side-Load',
              dataAttrName: 'data-load-style',
            },
          ]}
        />

        <div className="px-1 pt-0.5 text-[9.5px] font-bold tracking-wider text-sky-900 uppercase">
          {lang === 'zh' ? '封箱方式' : 'Case Sealing'}
        </div>
        <SegmentedToggle
          value={params.sealingType}
          onChange={(sealingType) => updateParams({ sealingType })}
          options={[
            {
              value: 'tape',
              label: lang === 'zh' ? 'OPP 胶带' : 'OPP Tape',
              dataAttrName: 'data-sealing-type',
            },
            {
              value: 'hotMelt',
              label: lang === 'zh' ? '热熔胶封箱' : 'Hot-Melt Glue',
              dataAttrName: 'data-sealing-type',
            },
          ]}
        />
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
                {axis.label}
                {axis.val}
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

      {/* Solver + OEE + Complete Pack Dimensions */}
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
            displayUnit="ppm"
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
              displayUnit="cpm"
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
          testId="slider-efficiencyPct"
          label="OEE"
          displayUnit="%"
          value={params.efficiencyPct}
          min={50}
          max={100}
          onChange={(v) => updateParams({ efficiencyPct: v })}
        />

        <SliderRow
          testId="slider-packLength"
          label={lang === 'zh' ? '单包长 L' : 'Pack Length'}
          displayUnit={isImp ? 'in' : 'mm'}
          displayDecimals={isImp ? 2 : 0}
          toDisplay={isImp ? mmToIn : undefined}
          fromDisplay={isImp ? inToMm : undefined}
          value={params.packLength}
          min={80}
          max={260}
          step={1}
          onChange={(v) => updateParams({ packLength: v })}
        />
        <SliderRow
          testId="slider-packWidth"
          label={lang === 'zh' ? '单包宽 W' : 'Pack Width'}
          displayUnit={isImp ? 'in' : 'mm'}
          displayDecimals={isImp ? 2 : 0}
          toDisplay={isImp ? mmToIn : undefined}
          fromDisplay={isImp ? inToMm : undefined}
          value={params.packWidth}
          min={40}
          max={160}
          step={1}
          onChange={(v) => updateParams({ packWidth: v })}
        />
        <SliderRow
          testId="slider-packHeight"
          label={lang === 'zh' ? '单包高 H' : 'Pack Height'}
          displayUnit={isImp ? 'in' : 'mm'}
          displayDecimals={isImp ? 2 : 0}
          toDisplay={isImp ? mmToIn : undefined}
          fromDisplay={isImp ? inToMm : undefined}
          value={params.packHeight}
          min={15}
          max={100}
          step={1}
          onChange={(v) => updateParams({ packHeight: v })}
        />
      </div>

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
          label={lang === 'zh' ? '纸箱内间隙' : 'Carton Clearance'}
          displayUnit="mm"
          value={params.cartonClearanceMm}
          min={2}
          max={20}
          onChange={(v) => updateParams({ cartonClearanceMm: v })}
        />
        <SliderRow
          label={lang === 'zh' ? '纸板库容量' : 'Blank Magazine'}
          displayUnit="pcs"
          value={params.magazineCapacityBlanks}
          min={80}
          max={400}
          step={10}
          onChange={(v) => updateParams({ magazineCapacityBlanks: v })}
        />
      </AssumptionsAccordion>
    </div>
  );
};
