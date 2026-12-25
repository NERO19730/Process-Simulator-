import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, ShieldCheck } from 'lucide-react';
import type { EquipmentPreset } from '../../core/types';
import { HYGIENIC_PROFILES, HYGIENIC_PROFILE_ORDER } from '../../core/hygienicProfiles';
import { UI_STRINGS, t } from '../../core/i18n';
import { useSimulatorStore } from '../../core/store';

export const PROFILE_BADGE_STYLE: Record<string, string> = {
  'dry-food': 'bg-slate-200/80 text-slate-700',
  'wet-washdown': 'bg-teal-100 text-teal-800',
  'pharma-gmp': 'bg-indigo-100 text-indigo-800',
};

export interface SliderRowProps {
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

export const SliderRow: React.FC<SliderRowProps> = ({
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
            <span>
              {valueDisplay ?? `${formattedNumeric}${displayUnit ? ` ${displayUnit}` : ''}`}
            </span>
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

export const HygienicProfilePicker: React.FC = () => {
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

export const AssumptionsAccordion: React.FC<{ children: React.ReactNode }> = ({ children }) => {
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

export interface PresetListProps<TParams> {
  presets: readonly EquipmentPreset<TParams>[];
  onSelect: (preset: EquipmentPreset<TParams>) => void;
  showProfileBadge?: boolean;
}

export function PresetList<TParams>({
  presets,
  onSelect,
  showProfileBadge = false,
}: PresetListProps<TParams>): React.ReactElement {
  const lang = useSimulatorStore((s) => s.lang);
  const ui = UI_STRINGS[lang];

  return (
    <div>
      <div className="mb-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
        {ui.presetsTitle}
      </div>
      <div className="flex flex-col gap-1">
        {presets.map((preset) => (
          <button
            key={preset.id}
            type="button"
            data-preset-id={preset.id}
            onClick={() => onSelect(preset)}
            className="flex items-center justify-between gap-1.5 rounded-lg border border-slate-200/90 bg-slate-50/70 px-2.5 py-1.5 text-left text-[11px] font-semibold text-slate-700 transition-colors hover:border-sky-400 hover:bg-sky-50 cursor-pointer"
          >
            <span className="truncate">{t(preset.name, lang)}</span>
            {showProfileBadge && preset.profile && (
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
  );
}

export interface SegmentedToggleOption<T extends string> {
  value: T;
  label: string;
  activeClassName?: string;
  dataAttrName?: string;
}

export interface SegmentedToggleProps<T extends string> {
  value: T;
  options: readonly [SegmentedToggleOption<T>, SegmentedToggleOption<T>];
  onChange: (value: T) => void;
  containerClassName?: string;
}

export function SegmentedToggle<T extends string>({
  value,
  options,
  onChange,
  containerClassName = 'grid grid-cols-2 gap-1',
}: SegmentedToggleProps<T>): React.ReactElement {
  return (
    <div className={containerClassName}>
      {options.map((opt) => {
        const active = opt.value === value;
        const dataAttrs = opt.dataAttrName ? { [opt.dataAttrName]: opt.value } : {};
        return (
          <button
            key={opt.value}
            type="button"
            {...dataAttrs}
            onClick={() => onChange(opt.value)}
            className={`rounded-lg px-2 py-1 text-[10.5px] font-bold cursor-pointer ${
              active
                ? (opt.activeClassName ?? 'bg-sky-600 text-white shadow-2xs')
                : 'text-slate-700 hover:bg-white'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
