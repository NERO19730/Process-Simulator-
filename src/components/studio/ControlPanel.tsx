import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  GitCommitHorizontal,
  Grid3X3,
  ListChecks,
  PanelLeftClose,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import type { ActiveEquipmentDescriptor } from '../viewport/SceneViewport';
import { HYGIENIC_PROFILES, HYGIENIC_PROFILE_ORDER } from '../../core/hygienicProfiles';
import { UI_STRINGS, t } from '../../core/i18n';
import {
  buildExcelTsvTable,
  buildMarkdownSpecSnippet,
  copyTextToClipboard,
  type SpecExportPayload,
} from '../../core/specClipboard';
import {
  cToF,
  fToC,
  formatCoord3M,
  formatLengthM,
  ftToM,
  inToMm,
  m3ToGal,
  mToFt,
  mmToIn,
  GAL_PER_M3,
} from '../../core/units';
import { useSimulatorStore, type DrawerTab } from '../../core/store';
import { FLOW_WRAPPER_PRESETS } from '../../equipment/flow-wrapper/schema';
import { calculateFlowWrapperMetrics } from '../../equipment/flow-wrapper/formulas';
import { BIODIGESTER_PRESETS } from '../../equipment/biodigester/schema';
import { calculateBiodigesterMetrics } from '../../equipment/biodigester/formulas';
import { CASE_PACKER_PRESETS } from '../../equipment/case-packer/schema';
import { calculateCasePackerMetrics } from '../../equipment/case-packer/formulas';

export interface ControlPanelProps {
  descriptor: ActiveEquipmentDescriptor;
}

interface SliderRowProps {
  label: string;
  valueDisplay?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  disabled?: boolean;
  badge?: string;
  testId?: string;
  displayUnit?: string;
  displayDecimals?: number;
  toDisplay?: (v: number) => number;
  fromDisplay?: (d: number) => number;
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
  displayUnit,
  displayDecimals,
  toDisplay,
  fromDisplay,
  onChange,
}) => {
  const numericDisplay = toDisplay ? toDisplay(value) : value;
  const decimals = displayDecimals ?? (step < 1 ? 1 : 0);
  const formattedNumeric = Number.isFinite(numericDisplay)
    ? numericDisplay.toFixed(decimals)
    : '0';

  const [draft, setDraft] = useState(formattedNumeric);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (!editing) {
      setDraft(formattedNumeric);
    }
  }, [formattedNumeric, editing]);

  const commitDraft = (rawStr: string) => {
    const parsed = Number(rawStr);
    if (!Number.isFinite(parsed)) {
      setDraft(formattedNumeric);
      return;
    }
    const baseVal = fromDisplay ? fromDisplay(parsed) : parsed;
    const clamped = Math.min(max, Math.max(min, baseVal));
    onChange(Number(clamped.toFixed(step < 1 ? 2 : 0)));
  };

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-1 text-[11px]">
        <span className="truncate font-medium text-slate-600">{label}</span>
        <span className="flex shrink-0 items-center gap-1 font-mono font-bold text-slate-900">
          {badge && (
            <span className="rounded bg-sky-100 px-1 py-0.2 text-[9px] font-sans font-bold text-sky-700">
              {badge}
            </span>
          )}
          {disabled ? (
            <span>{valueDisplay ?? `${formattedNumeric}${displayUnit ? ` ${displayUnit}` : ''}`}</span>
          ) : (
            <span className="flex items-center gap-0.5 rounded border border-slate-200 bg-white px-1 py-0.2 focus-within:border-sky-500">
              <input
                type="number"
                data-testid={testId ? `${testId}-num` : undefined}
                value={draft}
                step="any"
                onFocus={() => setEditing(true)}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={() => {
                  setEditing(false);
                  commitDraft(draft);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setEditing(false);
                    commitDraft(draft);
                    (e.target as HTMLInputElement).blur();
                  } else if (e.key === 'Escape') {
                    setEditing(false);
                    setDraft(formattedNumeric);
                    (e.target as HTMLInputElement).blur();
                  }
                }}
                className="w-[54px] bg-transparent text-right font-mono text-[10.5px] font-bold text-slate-900 outline-none"
                aria-label={label}
              />
              {displayUnit && (
                <span className="text-[9.5px] font-sans font-medium text-slate-500">
                  {displayUnit}
                </span>
              )}
            </span>
          )}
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
};

const HygienicProfilePicker: React.FC = () => {
  const lang = useSimulatorStore((s) => s.lang);
  const profile = useSimulatorStore((s) => s.hygienicProfile);
  const setProfile = useSimulatorStore((s) => s.setHygienicProfile);
  const ui = UI_STRINGS[lang];

  return (
    <div>
      <div className="mb-1 flex items-center gap-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
        <ShieldCheck className="h-3 w-3 text-emerald-600" />
        <span>{ui.hygienicProfileTitle}</span>
      </div>
      <div className="grid grid-cols-3 gap-1 rounded-lg border border-slate-200 bg-slate-100/80 p-0.5">
        {HYGIENIC_PROFILE_ORDER.map((id) => {
          const def = HYGIENIC_PROFILES[id];
          const active = profile === id;
          return (
            <button
              key={id}
              type="button"
              data-profile-btn={id}
              onClick={() => setProfile(id)}
              title={t(def.compliance, lang)}
              className={`rounded-md px-1 py-1 text-[10px] font-bold transition-all cursor-pointer truncate ${
                active
                  ? id === 'wet-washdown'
                    ? 'bg-teal-600 text-white shadow-2xs'
                    : id === 'pharma-gmp'
                      ? 'bg-indigo-600 text-white shadow-2xs'
                      : 'bg-slate-900 text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-white'
              }`}
            >
              {t(def.shortLabel, lang)}
            </button>
          );
        })}
      </div>
    </div>
  );
};

const AssumptionsAccordion: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const lang = useSimulatorStore((s) => s.lang);
  const [open, setOpen] = useState(false);
  const ui = UI_STRINGS[lang];

  return (
    <div className="rounded-xl border border-slate-200/80 bg-slate-50/70">
      <button
        type="button"
        data-testid="toggle-assumptions"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-2.5 py-1.5 text-[10px] font-bold tracking-wider text-slate-600 uppercase hover:text-slate-900 cursor-pointer"
      >
        <span>{ui.basisAssumptionsTitle}</span>
        {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
      </button>
      {open && <div className="space-y-2 border-t border-slate-200/80 p-2.5">{children}</div>}
    </div>
  );
};

const PROFILE_BADGE_STYLE: Record<string, string> = {
  'dry-food': 'bg-slate-200/80 text-slate-700',
  'wet-washdown': 'bg-teal-100 text-teal-800',
  'pharma-gmp': 'bg-indigo-100 text-indigo-800',
};

const FlowWrapperSetupTab: React.FC = () => {
  const lang = useSimulatorStore((s) => s.lang);
  const units = useSimulatorStore((s) => s.units);
  const params = useSimulatorStore((s) => s.flowWrapperParams);
  const updateParams = useSimulatorStore((s) => s.updateFlowWrapperParams);
  const setHygienicProfile = useSimulatorStore((s) => s.setHygienicProfile);
  const setPlaybackSpeed = useSimulatorStore((s) => s.setPlaybackSpeed);
  const sendFlowWrapperToCasePacker = useSimulatorStore((s) => s.sendFlowWrapperToCasePacker);
  const ui = UI_STRINGS[lang];
  const derived = calculateFlowWrapperMetrics(params);
  const isImp = units === 'imperial';

  return (
    <div className="space-y-3">
      <HygienicProfilePicker />

      {/* Preset Picker with Environment Tags */}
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
                if (preset.profile) setHygienicProfile(preset.profile);
                if (preset.playbackSpeed) setPlaybackSpeed(preset.playbackSpeed);
              }}
              className="flex items-center justify-between gap-1.5 rounded-lg border border-slate-200/90 bg-slate-50/70 px-2.5 py-1.5 text-left text-[11px] font-semibold text-slate-700 transition-colors hover:border-sky-400 hover:bg-sky-50 cursor-pointer"
            >
              <span className="truncate">{t(preset.name, lang)}</span>
              {preset.profile && (
                <span
                  className={`shrink-0 rounded px-1 py-0.2 text-[9px] font-bold ${PROFILE_BADGE_STYLE[preset.profile]}`}
                >
                  {preset.profile === 'wet-washdown'
                    ? 'IP66'
                    : preset.profile === 'pharma-gmp'
                      ? 'GMP'
                      : 'Food'}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Architecture Toggles (Infeed & End-Sealing Head) */}
      <div className="space-y-1.5 rounded-xl border border-sky-200/90 bg-sky-50/50 p-1.5">
        <div className="px-1 text-[9.5px] font-bold tracking-wider text-sky-900 uppercase">
          {lang === 'zh' ? '进料机构' : 'Infeed Architecture'}
        </div>
        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            data-infeed-type="lugChain"
            onClick={() => updateParams({ infeedType: 'lugChain' })}
            className={`rounded-lg px-2 py-1 text-[10.5px] font-bold cursor-pointer ${
              params.infeedType === 'lugChain'
                ? 'bg-sky-600 text-white shadow-2xs'
                : 'text-slate-700 hover:bg-white'
            }`}
          >
            {lang === 'zh' ? '推杆链条' : 'Lug Chain'}
          </button>
          <button
            type="button"
            data-infeed-type="smartBelt"
            onClick={() => updateParams({ infeedType: 'smartBelt' })}
            className={`rounded-lg px-2 py-1 text-[10.5px] font-bold cursor-pointer ${
              params.infeedType === 'smartBelt'
                ? 'bg-sky-600 text-white shadow-2xs'
                : 'text-slate-700 hover:bg-white'
            }`}
          >
            {lang === 'zh' ? '智能皮带' : 'Smart Belt'}
          </button>
        </div>

        <div className="px-1 pt-0.5 text-[9.5px] font-bold tracking-wider text-sky-900 uppercase">
          {lang === 'zh' ? '横封机构' : 'End-Seal Head'}
        </div>
        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            data-sealing-head="rotary"
            onClick={() => updateParams({ sealingHeadType: 'rotary' })}
            className={`rounded-lg px-2 py-1 text-[10.5px] font-bold cursor-pointer ${
              params.sealingHeadType === 'rotary'
                ? 'bg-sky-600 text-white shadow-2xs'
                : 'text-slate-700 hover:bg-white'
            }`}
          >
            {lang === 'zh' ? '旋转横封' : 'Rotary Jaws'}
          </button>
          <button
            type="button"
            data-sealing-head="boxMotion"
            onClick={() => updateParams({ sealingHeadType: 'boxMotion' })}
            className={`rounded-lg px-2 py-1 text-[10.5px] font-bold cursor-pointer ${
              params.sealingHeadType === 'boxMotion'
                ? 'bg-sky-600 text-white shadow-2xs'
                : 'text-slate-700 hover:bg-white'
            }`}
          >
            {lang === 'zh' ? '往复长停留' : 'Box-Motion'}
          </button>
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
            {lang === 'zh' ? `定班产→反推` : `${params.shiftHours}h → Speed`}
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

      {/* Downstream Line Sync */}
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

const BiodigesterSetupTab: React.FC = () => {
  const lang = useSimulatorStore((s) => s.lang);
  const units = useSimulatorStore((s) => s.units);
  const params = useSimulatorStore((s) => s.biodigesterParams);
  const updateParams = useSimulatorStore((s) => s.updateBiodigesterParams);
  const setPlaybackSpeed = useSimulatorStore((s) => s.setPlaybackSpeed);
  const ui = UI_STRINGS[lang];
  const derived = calculateBiodigesterMetrics(params);
  const isImp = units === 'imperial';

  return (
    <div className="space-y-3">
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

      {/* Architecture Toggles (Agitation & Heating Loop) */}
      <div className="space-y-1.5 rounded-xl border border-sky-200/90 bg-sky-50/50 p-1.5">
        <div className="px-1 text-[9.5px] font-bold tracking-wider text-sky-900 uppercase">
          {lang === 'zh' ? '搅拌架构' : 'Agitation Architecture'}
        </div>
        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            data-agitator-type="centralPaddle"
            onClick={() => updateParams({ agitatorType: 'centralPaddle' })}
            className={`rounded-lg px-2 py-1 text-[10.5px] font-bold cursor-pointer ${
              params.agitatorType === 'centralPaddle'
                ? 'bg-sky-600 text-white shadow-2xs'
                : 'text-slate-700 hover:bg-white'
            }`}
          >
            {lang === 'zh' ? '中心桨叶' : 'Central Paddle'}
          </button>
          <button
            type="button"
            data-agitator-type="submersibleMast"
            onClick={() => updateParams({ agitatorType: 'submersibleMast' })}
            className={`rounded-lg px-2 py-1 text-[10.5px] font-bold cursor-pointer ${
              params.agitatorType === 'submersibleMast'
                ? 'bg-sky-600 text-white shadow-2xs'
                : 'text-slate-700 hover:bg-white'
            }`}
          >
            {lang === 'zh' ? '导杆潜水搅拌' : 'Submersible Mast'}
          </button>
        </div>

        <div className="px-1 pt-0.5 text-[9.5px] font-bold tracking-wider text-sky-900 uppercase">
          {lang === 'zh' ? '加热方式' : 'Heating Loop'}
        </div>
        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            data-heating-type="internalCoil"
            onClick={() => updateParams({ heatingType: 'internalCoil' })}
            className={`rounded-lg px-2 py-1 text-[10.5px] font-bold cursor-pointer ${
              params.heatingType === 'internalCoil'
                ? 'bg-sky-600 text-white shadow-2xs'
                : 'text-slate-700 hover:bg-white'
            }`}
          >
            {lang === 'zh' ? '内壁盘管' : 'Internal Coils'}
          </button>
          <button
            type="button"
            data-heating-type="externalExchanger"
            onClick={() => updateParams({ heatingType: 'externalExchanger' })}
            className={`rounded-lg px-2 py-1 text-[10.5px] font-bold cursor-pointer ${
              params.heatingType === 'externalExchanger'
                ? 'bg-sky-600 text-white shadow-2xs'
                : 'text-slate-700 hover:bg-white'
            }`}
          >
            {lang === 'zh' ? '外置套管换热' : 'External Exchanger'}
          </button>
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

const CasePackerSetupTab: React.FC = () => {
  const lang = useSimulatorStore((s) => s.lang);
  const units = useSimulatorStore((s) => s.units);
  const params = useSimulatorStore((s) => s.casePackerParams);
  const updateParams = useSimulatorStore((s) => s.updateCasePackerParams);
  const setHygienicProfile = useSimulatorStore((s) => s.setHygienicProfile);
  const setPlaybackSpeed = useSimulatorStore((s) => s.setPlaybackSpeed);
  const ui = UI_STRINGS[lang];
  const derived = calculateCasePackerMetrics(params);
  const isImp = units === 'imperial';

  return (
    <div className="space-y-3">
      <HygienicProfilePicker />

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
                if (preset.profile) setHygienicProfile(preset.profile);
                if (preset.playbackSpeed) setPlaybackSpeed(preset.playbackSpeed);
              }}
              className="flex items-center justify-between gap-1.5 rounded-lg border border-slate-200/90 bg-slate-50/70 px-2.5 py-1.5 text-left text-[11px] font-semibold text-slate-700 transition-colors hover:border-sky-400 hover:bg-sky-50 cursor-pointer"
            >
              <span className="truncate">{t(preset.name, lang)}</span>
              {preset.profile && (
                <span
                  className={`shrink-0 rounded px-1 py-0.2 text-[9px] font-bold ${PROFILE_BADGE_STYLE[preset.profile]}`}
                >
                  {preset.profile === 'wet-washdown'
                    ? 'IP66'
                    : preset.profile === 'pharma-gmp'
                      ? 'GMP'
                      : 'Food'}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Architecture Toggles (Loading Architecture & Case Sealing) */}
      <div className="space-y-1.5 rounded-xl border border-sky-200/90 bg-sky-50/50 p-1.5">
        <div className="px-1 text-[9.5px] font-bold tracking-wider text-sky-900 uppercase">
          {lang === 'zh' ? '装箱架构' : 'Loading Architecture'}
        </div>
        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            data-load-style="topLoad"
            onClick={() => updateParams({ loadStyle: 'topLoad' })}
            className={`rounded-lg px-2 py-1 text-[10.5px] font-bold cursor-pointer ${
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
            className={`rounded-lg px-2 py-1 text-[10.5px] font-bold cursor-pointer ${
              params.loadStyle === 'sideLoad'
                ? 'bg-sky-600 text-white shadow-2xs'
                : 'text-slate-700 hover:bg-white'
            }`}
          >
            {lang === 'zh' ? '卧式侧推' : 'Side-Load'}
          </button>
        </div>

        <div className="px-1 pt-0.5 text-[9.5px] font-bold tracking-wider text-sky-900 uppercase">
          {lang === 'zh' ? '封箱方式' : 'Case Sealing'}
        </div>
        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            data-sealing-type="tape"
            onClick={() => updateParams({ sealingType: 'tape' })}
            className={`rounded-lg px-2 py-1 text-[10.5px] font-bold cursor-pointer ${
              params.sealingType === 'tape'
                ? 'bg-sky-600 text-white shadow-2xs'
                : 'text-slate-700 hover:bg-white'
            }`}
          >
            {lang === 'zh' ? 'OPP 胶带' : 'OPP Tape'}
          </button>
          <button
            type="button"
            data-sealing-type="hotMelt"
            onClick={() => updateParams({ sealingType: 'hotMelt' })}
            className={`rounded-lg px-2 py-1 text-[10.5px] font-bold cursor-pointer ${
              params.sealingType === 'hotMelt'
                ? 'bg-sky-600 text-white shadow-2xs'
                : 'text-slate-700 hover:bg-white'
            }`}
          >
            {lang === 'zh' ? '热熔胶封箱' : 'Hot-Melt Glue'}
          </button>
        </div>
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

      {/* Solver + OEE + Complete Pack Dimensions (including packHeight) */}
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

const ViewTabContent: React.FC<{ descriptor: ActiveEquipmentDescriptor }> = ({ descriptor }) => {
  const equipmentId = useSimulatorStore((s) => s.equipmentId);
  const lang = useSimulatorStore((s) => s.lang);
  const units = useSimulatorStore((s) => s.units);
  const includeClearanceInExport = useSimulatorStore((s) => s.includeClearanceInExport);
  const setIncludeClearanceInExport = useSimulatorStore((s) => s.setIncludeClearanceInExport);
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

  return (
    <div className="space-y-3.5">
      {/* Clearance Audit List (single-source toggle lives in bottom PlaybackBar) */}
      <div className="space-y-2 rounded-xl border border-sky-200/90 bg-sky-50/55 p-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold tracking-wider text-sky-900 uppercase">
            {lang === 'zh' ? '检修与可达性审计' : 'Clearance Audit'}
          </span>
          <span className="font-mono text-[9.5px] font-bold text-sky-700">
            {formatLengthM(descriptor.serviceEnvelope.lengthM, units)}×
            {formatLengthM(descriptor.serviceEnvelope.widthM, units)}
          </span>
        </div>

        <div className="space-y-1">
          {descriptor.clearanceZones.map((zone) => {
            const badgeColor =
              zone.tone === 'maintenance'
                ? 'bg-amber-600'
                : zone.tone === 'changeover'
                  ? 'bg-teal-600'
                  : 'bg-sky-600';
            return (
              <button
                key={zone.code}
                type="button"
                onClick={() => setSelectedSpecId(zone.specId)}
                className="flex w-full items-start gap-1.5 rounded-lg border border-slate-200/80 bg-white/90 px-2 py-1.5 text-left transition-colors hover:border-sky-400 cursor-pointer"
              >
                <span
                  className={`mt-0.5 shrink-0 rounded px-1 py-0.5 font-mono text-[9px] font-extrabold text-white ${badgeColor}`}
                >
                  {zone.code}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[10px] font-bold text-slate-800">
                    {t(zone.title, lang)}
                  </span>
                  <span className="block truncate font-mono text-[9px] text-slate-500">
                    {t(zone.clearanceNote, lang)}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <label className="flex items-center gap-2 pt-0.5 text-[10.5px] font-medium text-sky-950 cursor-pointer">
          <input
            type="checkbox"
            checked={includeClearanceInExport}
            onChange={(e) => setIncludeClearanceInExport(e.target.checked)}
            className="rounded accent-sky-600"
          />
          <span>{ui.includeClearanceZones}</span>
        </label>
      </div>

      {/* Exploded View */}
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
          displayUnit="%"
          value={explodeVal}
          min={0}
          max={100}
          onChange={setExplode}
        />
        <p className="text-[9.5px] text-slate-500">
          {lang === 'zh'
            ? '注：爆炸拆解仅用于结构检视，不会改变外廓物理尺寸。'
            : 'Visual only — does not alter reported physical machine footprint.'}
        </p>
      </div>

      {/* Opacity / Cutaway Controls */}
      <div className="space-y-2.5">
        {equipmentId === 'flow-wrapper' && (
          <>
            <SliderRow
              testId="slider-guardOpacity"
              label={ui.guardOpacityLabel}
              displayUnit="%"
              value={fw.guardOpacity}
              min={0}
              max={100}
              onChange={(v) => updFw({ guardOpacity: v })}
            />
            <SliderRow
              testId="slider-filmOpacity"
              label={lang === 'zh' ? '包装膜透明度' : 'Film Opacity'}
              displayUnit="%"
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
              displayUnit="°"
              value={bio.cutawayAngleDeg}
              min={0}
              max={210}
              step={5}
              onChange={(v) => updBio({ cutawayAngleDeg: v })}
            />
            <SliderRow
              testId="slider-guardOpacity"
              label={lang === 'zh' ? '双膜穹顶透明度' : 'Dome Opacity'}
              displayUnit="%"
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
              displayUnit="%"
              value={cp.guardOpacity}
              min={0}
              max={100}
              onChange={(v) => updCp({ guardOpacity: v })}
            />
            <SliderRow
              testId="slider-caseOpacity"
              label={lang === 'zh' ? '纸箱透明度' : 'Carton Opacity'}
              displayUnit="%"
              value={cp.caseOpacity}
              min={20}
              max={100}
              onChange={(v) => updCp({ caseOpacity: v })}
            />
          </>
        )}
      </div>
    </div>
  );
};

const SpecsTabContent: React.FC<{ descriptor: ActiveEquipmentDescriptor }> = ({ descriptor }) => {
  const lang = useSimulatorStore((s) => s.lang);
  const units = useSimulatorStore((s) => s.units);
  const selectedSpecId = useSimulatorStore((s) => s.selectedSpecId);
  const setSelectedSpecId = useSimulatorStore((s) => s.setSelectedSpecId);
  const setVendorRefsOpen = useSimulatorStore((s) => s.setVendorRefsOpen);
  const projectMeta = useSimulatorStore((s) => s.projectMeta);
  const getShareableUrl = useSimulatorStore((s) => s.getShareableUrl);
  const [copiedMode, setCopiedMode] = useState<'md' | 'tsv' | null>(null);
  const ui = UI_STRINGS[lang];

  const payload: SpecExportPayload = {
    equipmentId: descriptor.equipmentId,
    code: descriptor.code,
    title: descriptor.title,
    hygienicProfile: descriptor.hygienicProfile,
    flowDirection: descriptor.flowDirection,
    solverSummary: descriptor.solverSummary,
    lang,
    units,
    projectMeta,
    envelope: descriptor.envelope,
    serviceEnvelope: descriptor.serviceEnvelope,
    metrics: descriptor.metrics,
    utilities: descriptor.utilities,
    warnings: descriptor.warnings,
    ports: descriptor.ports,
    specs: descriptor.specs,
    assumptions: descriptor.assumptions,
    shareUrl: getShareableUrl(),
  };

  const handleCopy = async (mode: 'md' | 'tsv') => {
    const content =
      mode === 'md' ? buildMarkdownSpecSnippet(payload) : buildExcelTsvTable(payload);
    await copyTextToClipboard(content);
    setCopiedMode(mode);
    window.setTimeout(() => setCopiedMode(null), 1800);
  };

  return (
    <div className="space-y-3">
      {/* Clipboard Feeder Buttons (paste into any custom Word URS / Excel template) */}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          data-testid="specs-copy-md-btn"
          onClick={() => handleCopy('md')}
          className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[10px] font-bold transition-colors cursor-pointer ${
            copiedMode === 'md'
              ? 'border-emerald-400 bg-emerald-50 text-emerald-700'
              : 'border-sky-300 bg-sky-50 text-sky-900 hover:bg-sky-100'
          }`}
        >
          {copiedMode === 'md' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
          <span>{copiedMode === 'md' ? ui.copied : ui.copySpecMd}</span>
        </button>
        <button
          type="button"
          data-testid="specs-copy-tsv-btn"
          onClick={() => handleCopy('tsv')}
          className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[10px] font-bold transition-colors cursor-pointer ${
            copiedMode === 'tsv'
              ? 'border-emerald-400 bg-emerald-50 text-emerald-700'
              : 'border-slate-300 bg-white text-slate-700 hover:border-emerald-400 hover:bg-emerald-50'
          }`}
        >
          {copiedMode === 'tsv' ? (
            <Check className="h-3 w-3" />
          ) : (
            <FileSpreadsheet className="h-3 w-3 text-emerald-600" />
          )}
          <span>{copiedMode === 'tsv' ? ui.copied : ui.copyExcelTsv}</span>
        </button>
      </div>

      {/* Subassembly List */}
      <div className="space-y-1">
        {descriptor.specs.map((spec) => {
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

      {/* ROM Preliminary Utilities */}
      <div className="space-y-1.5 border-t border-slate-200 pt-2.5">
        <div className="flex items-center justify-between text-[10px] font-bold tracking-wider text-slate-500 uppercase">
          <span>{ui.romUtilitiesTitle}</span>
          <span className="rounded bg-sky-100 px-1 py-0.2 text-[9px] text-sky-700">
            {ui.romBadge}
          </span>
        </div>
        {descriptor.utilities.map((u) => (
          <div
            key={u.id}
            className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-2 py-1.5 text-[10px]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-600">{t(u.label, lang)}</span>
              <span className="font-mono font-bold text-slate-900">
                {units === 'imperial' ? u.imperialValue : u.metricValue}
              </span>
            </div>
            {u.basisNote && (
              <div className="mt-0.5 text-[9.5px] text-slate-500">{t(u.basisNote, lang)}</div>
            )}
          </div>
        ))}
      </div>

      {/* Humanized Unit-Aware Line Tie-In Ports */}
      <div className="space-y-1.5 border-t border-slate-200 pt-2.5">
        <div className="flex items-center gap-1 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
          <GitCommitHorizontal className="h-3 w-3 text-sky-600" />
          <span>{ui.portsSectionTitle}</span>
        </div>
        {descriptor.ports.map((port) => (
          <div
            key={port.id}
            data-port-card={port.id}
            className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-2 py-1.5 text-[10px]"
          >
            <div className="flex items-center justify-between gap-1 font-semibold text-slate-800">
              <span>{t(port.label, lang)}</span>
              <span className="truncate font-normal text-slate-500">
                {port.mediaLabel ? t(port.mediaLabel, lang) : port.media}
              </span>
            </div>
            <div className="mt-0.5 font-mono text-slate-600">
              {formatCoord3M(port.position, units)}
            </div>
            {port.connectionSpec && (
              <div className="mt-0.5 text-[9.5px] text-slate-500">
                {t(port.connectionSpec, lang)}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Real OEM References (Link-Only Compact Summary) */}
      {descriptor.vendorReferences.length > 0 && (
        <div className="space-y-1.5 border-t border-slate-200 pt-2.5">
          <div className="flex items-center justify-between gap-1 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
            <span className="flex items-center gap-1">
              <BookOpen className="h-3 w-3 text-sky-600" aria-hidden="true" />
              <span>{ui.vendorRefsSectionTitle}</span>
            </span>
            <button
              type="button"
              data-testid="specs-open-vendor-refs-btn"
              onClick={() => setVendorRefsOpen(true)}
              className="rounded px-1.5 py-0.5 text-[9.5px] font-bold text-sky-700 hover:bg-sky-50 cursor-pointer normal-case tracking-normal"
            >
              {lang === 'zh' ? '展开卡片' : 'Open Drawer'}
            </button>
          </div>
          <ul role="list" className="space-y-1">
            {descriptor.vendorReferences.map((ref) => (
              <li
                key={ref.id}
                className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-2 py-1.5 text-[10px]"
              >
                <div className="flex items-center justify-between gap-1 font-semibold text-slate-800">
                  <span className="truncate">{ref.vendorName} · {ref.seriesName}</span>
                  <span className="shrink-0 font-mono text-[9px] text-slate-500">{ref.region}</span>
                </div>
                <div className="mt-1 flex items-center gap-2 text-[9.5px] font-semibold">
                  <a
                    href={ref.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${ui.vendorRefsWatchYoutube} — ${ref.vendorName} ${ref.seriesName}`}
                    className="inline-flex items-center gap-0.5 text-sky-700 hover:underline"
                  >
                    <span>YouTube</span>
                    <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                  </a>
                  <a
                    href={ref.vendorWebsiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${ui.vendorRefsVendorSite} — ${ref.vendorName} ${ref.seriesName}`}
                    className="inline-flex items-center gap-0.5 text-slate-600 hover:text-slate-900 hover:underline"
                  >
                    <span>{lang === 'zh' ? '官网' : 'Website'}</span>
                    <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                  </a>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export const ControlPanel: React.FC<ControlPanelProps> = ({ descriptor }) => {
  const equipmentId = useSimulatorStore((s) => s.equipmentId);
  const lang = useSimulatorStore((s) => s.lang);
  const drawerOpen = useSimulatorStore((s) => s.drawerOpen);
  const toggleDrawerOpen = useSimulatorStore((s) => s.toggleDrawerOpen);
  const activeTab = useSimulatorStore((s) => s.activeDrawerTab);
  const setActiveTab = useSimulatorStore((s) => s.setActiveDrawerTab);
  const resetDefaults = useSimulatorStore((s) => s.resetActiveEquipmentParams);
  const ui = UI_STRINGS[lang];
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  }, [activeTab, equipmentId]);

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
      className="pointer-events-auto absolute top-[58px] bottom-[68px] left-3 z-30 flex w-[288px] flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white/90 shadow-lg backdrop-blur-md"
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
      <div ref={scrollBodyRef} className="flex-1 overflow-y-auto overflow-x-hidden p-3">
        {activeTab === 'setup' && equipmentId === 'flow-wrapper' && <FlowWrapperSetupTab />}
        {activeTab === 'setup' && equipmentId === 'biodigester' && <BiodigesterSetupTab />}
        {activeTab === 'setup' && equipmentId === 'case-packer' && <CasePackerSetupTab />}
        {activeTab === 'view' && <ViewTabContent descriptor={descriptor} />}
        {activeTab === 'specs' && <SpecsTabContent descriptor={descriptor} />}
      </div>

      {/* Footer Reset */}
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
