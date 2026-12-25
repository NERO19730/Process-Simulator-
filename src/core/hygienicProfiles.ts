import type {
  BilingualText,
  EquipmentId,
  HygienicEquipmentMode,
  HygienicProfile,
  SubassemblySpec,
} from './types';

export interface HygienicProfileDefinition {
  id: HygienicProfile;
  label: BilingualText;
  shortLabel: BilingualText;
  ipRating: string;
  finishSpec: BilingualText;
  compliance: BilingualText;
  lubricantNote: BilingualText;
}

export const HYGIENIC_PROFILE_ORDER: readonly HygienicProfile[] = [
  'dry-food',
  'wet-washdown',
  'pharma-gmp',
];

export const HYGIENIC_PROFILES: Record<HygienicProfile, HygienicProfileDefinition> = {
  'dry-food': {
    id: 'dry-food',
    label: {
      en: 'Dry Food / Bakery (IP54/65)',
      zh: '干区食品 / 烘焙 (IP54/65)',
    },
    shortLabel: {
      en: 'Dry Food',
      zh: '干区食品',
    },
    ipRating: 'IP54 / IP65',
    finishSpec: {
      en: 'AISI 304 brushed stainless (Ra ≤ 0.8 μm), dry wipe-down & blow-down ready',
      zh: 'AISI 304 拉丝不锈钢 (Ra ≤ 0.8 μm)，适于干擦与低压吹扫清洁',
    },
    compliance: {
      en: 'FDA 21 CFR / EC 1935/2004 food-contact polymers, NSF H1 incidental-contact lube',
      zh: 'FDA 21 CFR / EC 1935/2004 食品接触材料，NSF H1 食品级润滑脂',
    },
    lubricantNote: {
      en: 'NSF H1 food-grade grease',
      zh: 'NSF H1 食品级润滑',
    },
  },
  'wet-washdown': {
    id: 'wet-washdown',
    label: {
      en: 'Wet Washdown (IP66/69K)',
      zh: '湿法高压水洗 (IP66/69K)',
    },
    shortLabel: {
      en: 'Washdown',
      zh: '高压水洗',
    },
    ipRating: 'IP66 / IP69K',
    finishSpec: {
      en: 'AISI 316L wetted parts + continuous-welded sloped open frame (no hollow traps)',
      zh: 'AISI 316L 接触件 + 满焊斜顶开放式机架（无积水盲腔）',
    },
    compliance: {
      en: 'EHEDG / 3-A sanitary design, blue metal-detectable seals, IP69K motors & cabinets',
      zh: 'EHEDG / 3-A 卫生设计规范，蓝色金属可检密封件，IP69K 电机与电控柜',
    },
    lubricantNote: {
      en: 'NSF H1 washout-resistant synthetic lube',
      zh: 'NSF H1 抗冲刷合成食品级润滑',
    },
  },
  'pharma-gmp': {
    id: 'pharma-gmp',
    label: {
      en: 'Pharma GMP (IP65 · Audit)',
      zh: '制药 GMP (IP65 · 审计)',
    },
    shortLabel: {
      en: 'Pharma GMP',
      zh: '制药 GMP',
    },
    ipRating: 'IP65',
    finishSpec: {
      en: 'AISI 316L electropolished contact zones (Ra ≤ 0.4 μm), cGMP sealed fasteners',
      zh: 'AISI 316L 电解抛光接触面 (Ra ≤ 0.4 μm)，cGMP 封闭式卫生紧固件',
    },
    compliance: {
      en: 'FDA 21 CFR Part 11 audit trail, electronic batch record, IQ/OQ/PQ validation pack',
      zh: 'FDA 21 CFR Part 11 审计追踪，电子批记录与 IQ/OQ/PQ 验证文件包',
    },
    lubricantNote: {
      en: 'NSF H1 PTFE cleanroom-grade grease',
      zh: 'NSF H1 洁净室级润滑脂',
    },
  },
};

function appendSpecEntry(
  spec: SubassemblySpec,
  entry: { label: BilingualText; value: BilingualText },
): SubassemblySpec['keySpecs'] {
  return [...spec.keySpecs, entry];
}

function resolveHygienicMode(modeOrEquipmentId: HygienicEquipmentMode | EquipmentId): HygienicEquipmentMode {
  if (
    modeOrEquipmentId === 'packaging-line' ||
    modeOrEquipmentId === 'utility-vessel' ||
    modeOrEquipmentId === 'sanitary-process'
  ) {
    return modeOrEquipmentId;
  }
  return modeOrEquipmentId === 'biodigester' ? 'utility-vessel' : 'packaging-line';
}

/**
 * Applies Hygienic / Washdown environment modifiers immutably to equipment subassembly specs.
 * Never mutates source spec constants and never modifies explode offsets (Guardrail #7).
 */
export function applyHygienicProfileToSpecs(
  specs: readonly SubassemblySpec[],
  profile: HygienicProfile,
  modeOrEquipmentId: HygienicEquipmentMode | EquipmentId,
): SubassemblySpec[] {
  const def = HYGIENIC_PROFILES[profile];
  const mode = resolveHygienicMode(modeOrEquipmentId);

  return specs.map((base) => {
    const spec: SubassemblySpec = {
      ...base,
      materialSpec: { ...base.materialSpec },
      functionSummary: { ...base.functionSummary },
      keySpecs: base.keySpecs.map((k) => ({ label: { ...k.label }, value: { ...k.value } })),
      commonPitfall: { ...base.commonPitfall },
    };

    if (mode === 'utility-vessel') {
      if (base.id === 'insulated-shell') {
        if (profile === 'wet-washdown') {
          spec.materialSpec = {
            en: 'AISI 316L Wetted Gas/Liquid Zone + Sealed 304 Exterior Cladding (Caustic/Foam Washdown Ready)',
            zh: '气液交界区 AISI 316L 不锈钢 + 密封 304 外护板（耐食品厂碱液/泡沫外部冲洗）',
          };
          spec.keySpecs = appendSpecEntry(spec, {
            label: { en: 'Plant Environment', zh: '厂区防护等级' },
            value: {
              en: 'Food-plant sanitary exterior (IP66 instrumentation & washdown cladding)',
              zh: '食品工厂卫生区外防护（仪表 IP66 防冲洗）',
            },
          });
        } else {
          spec.keySpecs = appendSpecEntry(spec, {
            label: { en: 'Plant Environment', zh: '厂区防护等级' },
            value: {
              en: 'Industrial outdoor utility zone (IP65 junction boxes, UV/weather cladding)',
              zh: '室外工业公用工程区（IP65 接线盒，耐候防腐外护板）',
            },
          });
        }
      }
      if (base.id === 'feed-manifold') {
        spec.keySpecs = appendSpecEntry(spec, {
          label: { en: 'Hygienic Separation', zh: '卫生分区提示' },
          value: {
            en: 'Physical air-gap & backflow prevention between food process floor and AD feed line',
            zh: '食品车间排污与厌氧进料间须设物理隔断与防倒流装置',
          },
        });
      }
      return spec;
    }

    if (mode === 'sanitary-process') {
      if (spec.index === 1) {
        spec.keySpecs = appendSpecEntry(spec, {
          label: { en: 'Process Hygiene', zh: '工艺卫生等级' },
          value: {
            en:
              profile === 'pharma-gmp'
                ? '316L electropolished wetted path (Ra ≤ 0.4 μm), orbital welds, IQ/OQ ready'
                : profile === 'wet-washdown'
                  ? 'IP66/69K exterior, 3-A / EHEDG drainable 316L wetted path, PTFE/EPDM seals'
                  : 'AISI 316L product contact, AISI 304 skid frame, IP65 field instrumentation',
            zh:
              profile === 'pharma-gmp'
                ? '316L 电解抛光接触面 (Ra ≤ 0.4 μm)，自动轨道焊，支持 IQ/OQ 验证'
                : profile === 'wet-washdown'
                  ? 'IP66/69K 外防护，3-A / EHEDG 自排空 316L 接触面，PTFE/EPDM 密封'
                  : 'AISI 316L 物料接触面，AISI 304 撬座机架，IP65 现场仪表',
          },
        });
      }
      return spec;
    }

    // Packaging line profile overrides (continuous & intermittent machines)
    if (base.id === 'frame-cabinet' || base.id === 'portal-frame') {
      if (profile === 'dry-food') {
        spec.keySpecs = appendSpecEntry(spec, {
          label: { en: 'Hygienic Profile', zh: '卫生防护等级' },
          value: {
            en: `${def.ipRating} · Dry wipe-down (FDA / EC 1935/2004, NSF H1)`,
            zh: `${def.ipRating} · 干擦清洁型（FDA / EC 1935/2004，NSF H1 润滑）`,
          },
        });
      } else if (profile === 'wet-washdown') {
        spec.materialSpec = {
          en: 'AISI 316L/304 Continuous-Welded Open Sloped Frame, IP66/69K Sealed Cabinet & Washdown Motors',
          zh: 'AISI 316L/304 满焊斜顶开放式机架，IP66/69K 高压水洗电控柜与防腐电机',
        };
        spec.keySpecs = appendSpecEntry(spec, {
          label: { en: 'Washdown Compliance', zh: '水洗卫生标准' },
          value: {
            en: 'IP66/69K · EHEDG / 3-A drainable slopes, blue metal-detectable gaskets, NSF H1',
            zh: 'IP66/69K · EHEDG/3-A 自排水倾角，蓝色金属可检密封，NSF H1 抗水洗润滑',
          },
        });
        spec.commonPitfall = {
          en: `${base.commonPitfall.en} Specify caustic/foam detergent compatibility (pH 2–12) and sloped conduit drops to prevent trapped moisture.`,
          zh: `${base.commonPitfall.zh} 须确认耐酸碱泡沫清洗剂 (pH 2–12) 并采用斜向穿线孔防冷凝积水。`,
        };
      } else {
        spec.materialSpec = {
          en: 'AISI 316L Electropolished Contact Surfaces (Ra ≤ 0.4 μm) + IP65 Sealed cGMP Enclosure',
          zh: 'AISI 316L 电解抛光接触面 (Ra ≤ 0.4 μm) + IP65 全封闭 cGMP 机柜',
        };
        spec.keySpecs = appendSpecEntry(spec, {
          label: { en: 'GMP Compliance', zh: '制药合规要求' },
          value: {
            en: 'cGMP surface docs, 3.1 mill certs, IQ/OQ/PQ FAT/SAT qualification package',
            zh: 'cGMP 材质光洁度报告、3.1 材质证明与 IQ/OQ/PQ 验证文件包',
          },
        });
      }
    }

    if (base.id === 'infeed-conveyor' || base.id === 'discharge-conveyor' || base.id === 'collation-infeed') {
      if (profile === 'wet-washdown') {
        spec.keySpecs = appendSpecEntry(spec, {
          label: { en: 'Sanitation & Allergens', zh: '清洗与过敏原换产' },
          value: {
            en: 'Tool-less belt drop/quick-lift, open underside drainage, blue metal-detectable PU/POM',
            zh: '免工具快拆松带清洗，底部全通透排水，蓝色金属可检 PU/POM 食品件',
          },
        });
      } else if (profile === 'dry-food') {
        spec.keySpecs = appendSpecEntry(spec, {
          label: { en: 'Food-Contact Rating', zh: '食品接触合规' },
          value: {
            en: 'FDA 21 CFR / EC 1935/2004, blue visual-contrast belt, NSF H1 grease',
            zh: 'FDA 21 CFR / EC 1935/2004，高对比蓝色食品带，NSF H1 润滑',
          },
        });
      }
    }

    if (base.id === 'hmi-arm' || base.id === 'hmi-beacon') {
      if (profile === 'dry-food') {
        spec.keySpecs = appendSpecEntry(spec, {
          label: { en: 'HMI Spec', zh: '触控屏规格' },
          value: {
            en: 'IP65 glove-friendly capacitive glass, multi-level operator/QA passwords',
            zh: 'IP65 支持戴手套操作电容玻璃，多级操作员/品控权限管理',
          },
        });
      } else if (profile === 'wet-washdown') {
        spec.materialSpec = {
          en: 'IP69K Fully Sealed Stainless HMI Housing with Waterproof M12 Bulkhead Connectors',
          zh: 'IP69K 全密封不锈钢 HMI 外壳 + 防水 M12 航空插头与可冲洗键盘面',
        };
        spec.keySpecs = appendSpecEntry(spec, {
          label: { en: 'Washdown HMI', zh: '水洗触控屏' },
          value: {
            en: 'IP69K front & rear bezel (no fan vents), chemical-resistant screen overlay',
            zh: '整机 IP69K 无散热孔密封结构，耐化学清洗剂贴膜',
          },
        });
      } else {
        spec.keySpecs = appendSpecEntry(spec, {
          label: { en: 'Data Integrity', zh: '数据完整性' },
          value: {
            en: 'OPC-UA / PackML + FDA 21 CFR Part 11 electronic signatures & audit trail',
            zh: 'OPC-UA / PackML + FDA 21 CFR Part 11 电子签名与审计追踪',
          },
        });
      }
    }

    return spec;
  });
}
