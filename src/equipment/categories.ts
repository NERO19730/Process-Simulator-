import type { EquipmentCategoryDefinition, EquipmentCategoryId } from '../core/types';

/**
 * Canonical 4-category taxonomy for standalone industrial process & packaging equipment.
 */
export const EQUIPMENT_CATEGORIES: readonly EquipmentCategoryDefinition[] = [
  {
    id: 'primary-packaging',
    order: 1,
    name: {
      en: 'Primary Packaging',
      zh: '一次包装设备',
    },
    shortName: {
      en: 'Primary',
      zh: '一次包装',
    },
    description: {
      en: 'Direct product wrapping, bagging, filling & capping machines',
      zh: '直接接触物料的裹包、制袋、灌装与旋盖单机',
    },
    accentHex: '#0284C7',
    badgeBgClass: 'bg-sky-50 border-sky-200',
    badgeTextClass: 'text-sky-700',
    dotClass: 'bg-sky-600',
  },
  {
    id: 'secondary-eol',
    order: 2,
    name: {
      en: 'Secondary & End-of-Line',
      zh: '二次包装与后段物流',
    },
    shortName: {
      en: 'Secondary / EOL',
      zh: '二次后段',
    },
    description: {
      en: 'Cartoning, case packing & palletizing cells',
      zh: '装盒、装箱与托盘码垛自动化单元',
    },
    accentHex: '#D97706',
    badgeBgClass: 'bg-amber-50 border-amber-200',
    badgeTextClass: 'text-amber-700',
    dotClass: 'bg-amber-600',
  },
  {
    id: 'inspection-labeling',
    order: 3,
    name: {
      en: 'Inspection & Labeling',
      zh: '检测与标识设备',
    },
    shortName: {
      en: 'Inspection',
      zh: '检测标识',
    },
    description: {
      en: 'Inline checkweighing, metal detection & labeling machines',
      zh: '在线检重、金属异物检测与自动贴标单机',
    },
    accentHex: '#7C3AED',
    badgeBgClass: 'bg-violet-50 border-violet-200',
    badgeTextClass: 'text-violet-700',
    dotClass: 'bg-violet-600',
  },
  {
    id: 'process-thermal',
    order: 4,
    name: {
      en: 'Process & Thermal Systems',
      zh: '工艺容器与独立撬装系统',
    },
    shortName: {
      en: 'Process & Thermal',
      zh: '工艺系统',
    },
    description: {
      en: 'Cutaway process vessels, bioreactors & sanitary CIP skids',
      zh: '实心剖视工艺罐体、厌氧发酵与卫生级 CIP 撬装站',
    },
    accentHex: '#059669',
    badgeBgClass: 'bg-emerald-50 border-emerald-200',
    badgeTextClass: 'text-emerald-700',
    dotClass: 'bg-emerald-600',
  },
];

export const EQUIPMENT_CATEGORY_MAP: Record<EquipmentCategoryId, EquipmentCategoryDefinition> =
  Object.fromEntries(EQUIPMENT_CATEGORIES.map((c) => [c.id, c])) as Record<
    EquipmentCategoryId,
    EquipmentCategoryDefinition
  >;
