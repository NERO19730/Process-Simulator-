import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import type { EquipmentCategoryId, EquipmentId } from '../../core/types';
import { UI_STRINGS, t } from '../../core/i18n';
import { useSimulatorStore } from '../../core/store';
import { EQUIPMENT_CATEGORIES, EQUIPMENT_CATEGORY_MAP } from '../../equipment/categories';
import {
  EQUIPMENT_CATALOG,
  preloadEquipmentScene,
  type EquipmentCatalogItem,
} from '../../equipment/registry';

type PopoverEl = HTMLDivElement & {
  showPopover?: () => void;
  hidePopover?: () => void;
  togglePopover?: () => boolean;
};

/**
 * Compact header trigger + native top-layer Popover catalog grouped by the 4 equipment categories.
 * Uses native popover="auto" for light-dismiss + Escape, CSS Anchor Positioning with @supports
 * fallback, and hover/focus lazy-chunk preloading.
 */
export const EquipmentCatalogPopover: React.FC = () => {
  const equipmentId = useSimulatorStore((s) => s.equipmentId);
  const setEquipmentId = useSimulatorStore((s) => s.setEquipmentId);
  const lang = useSimulatorStore((s) => s.lang);

  const ui = UI_STRINGS[lang];
  const popoverId = useId();
  const searchId = useId();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<PopoverEl | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const [open, setOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<EquipmentCategoryId | 'all'>('all');
  const [query, setQuery] = useState('');

  const activeItem =
    EQUIPMENT_CATALOG.find((item) => item.id === equipmentId) ?? EQUIPMENT_CATALOG[0];
  const activeCategory = EQUIPMENT_CATEGORY_MAP[activeItem.categoryId];

  const categoryCounts = useMemo(() => {
    const counts: Record<EquipmentCategoryId, number> = {
      'primary-packaging': 0,
      'secondary-eol': 0,
      'inspection-labeling': 0,
      'process-thermal': 0,
    };
    for (const item of EQUIPMENT_CATALOG) {
      counts[item.categoryId] += 1;
    }
    return counts;
  }, []);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return EQUIPMENT_CATALOG.filter((item) => {
      if (selectedCategory !== 'all' && item.categoryId !== selectedCategory) return false;
      if (!q) return true;
      const haystack = [
        item.code,
        item.name.en,
        item.name.zh,
        item.shortName.en,
        item.shortName.zh,
        item.tagline.en,
        item.tagline.zh,
        ...item.keywords,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [query, selectedCategory]);

  const groupedSections = useMemo(() => {
    const order =
      selectedCategory === 'all'
        ? EQUIPMENT_CATEGORIES
        : EQUIPMENT_CATEGORIES.filter((c) => c.id === selectedCategory);
    return order
      .map((category) => ({
        category,
        items: filteredItems.filter((item) => item.categoryId === category.id),
      }))
      .filter((section) => section.items.length > 0);
  }, [filteredItems, selectedCategory]);

  const supportsNativePopover = () => {
    const el = popoverRef.current;
    return Boolean(el && typeof el.showPopover === 'function');
  };

  const closePopover = (restoreFocus = false) => {
    const el = popoverRef.current;
    if (el && typeof el.hidePopover === 'function') {
      try {
        if (el.matches(':popover-open')) el.hidePopover();
      } catch {
        // Ignore if already closed or unsupported
      }
    }
    setOpen(false);
    setQuery('');
    if (restoreFocus) {
      triggerRef.current?.focus();
    }
  };

  const toggleCatalog = () => {
    const el = popoverRef.current;
    if (supportsNativePopover() && el?.togglePopover) {
      try {
        el.togglePopover();
        return;
      } catch {
        // Fall through to state fallback
      }
    }
    setOpen((prev) => !prev);
  };

  // Sync React state with native popover toggle events (handles light-dismiss and Escape)
  useEffect(() => {
    const el = popoverRef.current;
    if (!el) return;
    const onToggle = (evt: Event) => {
      const nextOpen = (evt as Event & { newState?: string }).newState === 'open';
      setOpen(nextOpen);
      if (nextOpen) {
        window.requestAnimationFrame(() => searchInputRef.current?.focus());
      } else {
        setQuery('');
      }
    };
    el.addEventListener('toggle', onToggle);
    return () => el.removeEventListener('toggle', onToggle);
  }, []);

  // Fallback keyboard Escape / outside click handling only when native popover isn't active
  useEffect(() => {
    if (!open || supportsNativePopover()) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closePopover(true);
      }
    };
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        popoverRef.current &&
        !popoverRef.current.contains(target) &&
        triggerRef.current &&
        !triggerRef.current.contains(target)
      ) {
        closePopover(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onDocClick);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onDocClick);
    };
  }, [open]);

  const handleSelectEquipment = (id: EquipmentId) => {
    setEquipmentId(id);
    closePopover(true);
  };

  return (
    <div className="relative flex min-w-0 items-center">
      <button
        ref={triggerRef}
        type="button"
        data-testid="equipment-catalog-trigger"
        aria-expanded={open}
        aria-controls={popoverId}
        aria-label={ui.catalogButtonLabel}
        onClick={toggleCatalog}
        className={`equipment-catalog-trigger flex max-w-[44vw] items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-all cursor-pointer whitespace-nowrap ${
          open
            ? 'border-sky-500 bg-sky-50/90 text-slate-900 shadow-xs'
            : 'border-slate-200 bg-slate-100/90 text-slate-800 hover:border-sky-400 hover:bg-white'
        }`}
      >
        <span
          className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-1.5 py-0.2 text-[10px] font-bold ${activeCategory.badgeBgClass} ${activeCategory.badgeTextClass}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${activeCategory.dotClass}`} aria-hidden="true" />
          <span className="hidden sm:inline">{t(activeCategory.shortName, lang)}</span>
        </span>

        <span className="truncate font-bold text-slate-900">{t(activeItem.shortName, lang)}</span>
        <span className="hidden md:inline font-mono text-[10px] font-semibold text-slate-500">
          {activeItem.code}
        </span>

        <span className="hidden lg:inline rounded-full bg-slate-200/80 px-1.5 py-0.2 font-mono text-[9.5px] font-bold text-slate-700">
          {EQUIPMENT_CATALOG.length}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {/* Top-layer Popover placed immediately after trigger (no implicit aria-details) */}
      <div
        ref={popoverRef}
        id={popoverId}
        data-testid="equipment-catalog-popover"
        {...({ popover: 'auto' } as React.HTMLAttributes<HTMLDivElement>)}
        className={`equipment-catalog-popover z-50 w-[min(680px,94vw)] max-h-[min(560px,calc(100vh-70px))] flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl whitespace-normal ${
          open ? 'catalog-popover-open' : ''
        }`}
      >
        {/* Header & Search */}
        <div className="space-y-2.5 border-b border-slate-200 bg-slate-50 p-3.5 rounded-t-2xl">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-[13px] font-extrabold text-slate-900">{ui.catalogTitle}</h2>
                <span className="rounded-full bg-slate-900 px-2 py-0.2 font-mono text-[10px] font-bold text-sky-300">
                  {EQUIPMENT_CATALOG.length} {ui.catalogModelsCount}
                </span>
              </div>
              <p className="mt-0.5 text-[11px] text-slate-500">{ui.catalogSubtitle}</p>
            </div>
            <button
              type="button"
              onClick={() => closePopover(true)}
              aria-label={ui.close}
              className="rounded-full p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <label htmlFor={searchId} className="sr-only">
              {ui.catalogSearchPlaceholder}
            </label>
            <input
              ref={searchInputRef}
              id={searchId}
              type="search"
              data-testid="catalog-search-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={ui.catalogSearchPlaceholder}
              className="w-full rounded-xl border border-slate-200 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-900 outline-none placeholder:text-slate-400 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/15"
            />
          </div>

          {/* Category Filter Pills */}
          <div
            role="group"
            aria-label={ui.catalogTitle}
            className="flex flex-wrap items-center gap-1.5"
          >
            <button
              type="button"
              data-category-filter="all"
              aria-pressed={selectedCategory === 'all'}
              onClick={() => setSelectedCategory('all')}
              className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold transition-colors cursor-pointer ${
                selectedCategory === 'all'
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400'
              }`}
            >
              {ui.catalogAllCategories} ({EQUIPMENT_CATALOG.length})
            </button>

            {EQUIPMENT_CATEGORIES.map((cat) => {
              const count = categoryCounts[cat.id];
              const isSelected = selectedCategory === cat.id;
              const disabled = count === 0;
              return (
                <button
                  key={cat.id}
                  type="button"
                  disabled={disabled}
                  data-category-filter={cat.id}
                  aria-pressed={isSelected}
                  onClick={() => !disabled && setSelectedCategory(cat.id)}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold transition-colors ${
                    disabled
                      ? 'border-dashed border-slate-200 bg-slate-100/70 text-slate-400 cursor-not-allowed'
                      : isSelected
                        ? 'border-slate-900 bg-slate-900 text-white cursor-pointer'
                        : `${cat.badgeBgClass} ${cat.badgeTextClass} hover:brightness-95 cursor-pointer`
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${disabled ? 'bg-slate-300' : isSelected ? 'bg-white' : cat.dotClass}`}
                    aria-hidden="true"
                  />
                  <span>{t(cat.shortName, lang)}</span>
                  <span className="font-mono text-[9.5px] opacity-80">
                    {disabled ? ui.catalogComingSoon : count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Grouped Equipment Cards */}
        <div className="flex-1 space-y-4 overflow-y-auto rounded-b-2xl bg-white p-3.5">
          {groupedSections.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 py-8 text-center text-xs font-medium text-slate-500">
              {ui.catalogNoMatches}
            </div>
          ) : (
            groupedSections.map(({ category, items }) => (
              <section key={category.id} data-category-section={category.id} className="space-y-2">
                <div className="flex items-baseline justify-between gap-2 border-b border-slate-100 pb-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-1 rounded-full"
                      style={{ backgroundColor: category.accentHex }}
                      aria-hidden="true"
                    />
                    <h3 className="text-[11px] font-extrabold tracking-wide text-slate-800 uppercase">
                      {t(category.name, lang)}
                    </h3>
                    <span className="rounded bg-slate-100 px-1.5 py-0.2 font-mono text-[9.5px] font-bold text-slate-600">
                      {items.length}
                    </span>
                  </div>
                  <span className="hidden sm:inline truncate text-[10px] text-slate-500">
                    {t(category.description, lang)}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {items.map((item: EquipmentCatalogItem) => {
                    const active = item.id === equipmentId;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={!item.available}
                        data-equipment-tab={item.id}
                        aria-current={active ? 'true' : undefined}
                        onMouseEnter={() => preloadEquipmentScene(item.id)}
                        onFocus={() => preloadEquipmentScene(item.id)}
                        onClick={() => item.available && handleSelectEquipment(item.id)}
                        className={`group flex flex-col gap-1 rounded-xl border p-2.5 text-left transition-all ${
                          active
                            ? 'border-sky-500 bg-sky-50 shadow-xs cursor-pointer'
                            : item.available
                              ? 'border-slate-200/90 bg-white hover:border-sky-400 hover:bg-slate-50 cursor-pointer'
                              : 'border-slate-200 bg-slate-50 opacity-60 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className={`h-2 w-2 shrink-0 rounded-full ${category.dotClass}`}
                              aria-hidden="true"
                            />
                            <span className="font-mono text-[10px] font-bold text-slate-500">
                              {item.sliceLabel} · {item.code}
                            </span>
                          </div>
                          {active ? (
                            <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-sky-600 text-white">
                              <Check className="h-2.5 w-2.5" aria-hidden="true" />
                            </span>
                          ) : (
                            <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.2 text-[9px] font-semibold text-slate-500">
                              {t(ui.archetypeLabels[item.archetype], lang)}
                            </span>
                          )}
                        </div>
                        <div className="text-[12px] font-extrabold leading-tight text-slate-900 group-hover:text-sky-900">
                          {t(item.name, lang)}
                        </div>
                        <p className="line-clamp-2 text-[10.5px] leading-snug text-slate-500">
                          {t(item.tagline, lang)}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
