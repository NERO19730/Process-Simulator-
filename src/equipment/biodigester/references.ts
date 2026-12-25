import type { VendorReference } from '../../core/types';

/**
 * Verified link-only real-OEM references for Slice #2 Anaerobic Biodigester (CSTR).
 * Strictly external <a> links — zero iframes, zero embedded players, zero remote thumbnails.
 */
export const BIODIGESTER_VENDOR_REFERENCES: readonly VendorReference[] = [
  {
    id: 'envitec-biogas-cstr',
    vendorName: 'EnviTec Biogas AG',
    region: 'DE / Global',
    seriesName: 'EnviTec Turnkey CSTR Biogas Plant',
    solutionAngle: {
      en: 'Turnkey Mesophilic CSTR & Double-Membrane Gas Holder',
      zh: '交钥匙中温 CSTR 厌氧罐与双膜储气系统',
    },
    workflowAlignment: {
      en: 'Full 3D process tour covering substrate feeding, agitated anaerobic fermentation, double-membrane roof gas storage, and CHP / biomethane utilization — aligns directly with default Central Paddle + Internal Coils mode.',
      zh: '完整 3D 工艺演示涵盖进料、厌氧搅拌发酵、双膜穹顶储气与 CHP 热电联产/提纯流程，直接对应本模型默认「中心桨叶搅拌 + 内壁盘管加热」工况。',
    },
    videoTitle: {
      en: 'How does a biogas plant work? (3D Virtual Tour)',
      zh: 'EnviTec 沼气发酵厂 3D 工艺演示',
    },
    videoUrl: 'https://www.youtube.com/watch?v=5RswjCWaR6I',
    vendorWebsiteUrl: 'https://www.envitec-biogas.com/plant-construction/biogas',
    matchTags: ['centralPaddle', 'internalCoil', 'mesophilic'],
    verifiedAt: '2026-12-24',
  },
  {
    id: 'weltec-biopower-stainless',
    vendorName: 'WELTEC BIOPOWER GmbH',
    region: 'DE / Global',
    seriesName: 'Modular Stainless-Steel Digester + MULTIMix',
    solutionAngle: {
      en: 'Duplex Stainless CSTR + MULTIMix Liquid Feed & External Heating',
      zh: '模块化双相不锈钢发酵罐 + MULTIMix 液态进料与外置换热',
    },
    workflowAlignment: {
      en: 'Showcases modular corrosion-resistant stainless digester tanks, slurry conditioning/dosing pumps, external sludge heating, and SCADA monitoring — switch to External Exchanger + Thermophilic High-Load to compare.',
      zh: '展示抗硫化氢腐蚀模块化不锈钢厌氧罐、浆料均质泵送进料、罐外污泥换热及 SCADA 监控，可切至「外置套管换热 + 高温高负荷」对照。',
    },
    videoTitle: {
      en: 'Biogas plant for slurry in Picauville, France',
      zh: 'WELTEC 不锈钢厌氧发酵厂案例演示',
    },
    videoUrl: 'https://www.youtube.com/watch?v=0RjtaXJJ2XY',
    vendorWebsiteUrl: 'https://www.weltec-biopower.com/en/biogasprozess',
    matchTags: ['externalExchanger', 'thermophilic', 'submersibleMast'],
    verifiedAt: '2026-12-24',
  },
  {
    id: 'suma-optimix-agitators',
    vendorName: 'SUMA Rührtechnik GmbH',
    region: 'DE / Global',
    seriesName: 'OPTIMIX Submersible & GIANTMIX Agitators',
    solutionAngle: {
      en: 'Guide-Mast Submersible Agitation for Wide / Variable-Level Tanks',
      zh: '导杆潜水搅拌系统（大径深比与变液位发酵罐）',
    },
    workflowAlignment: {
      en: 'Contrasts guide-mast submersible propeller mixers (adjustable height via external winch for horizontal circular swirl in wider tanks) against central vertical paddle mixers — toggle Agitation to Submersible Mast to inspect.',
      zh: '对比带外部手摇绞车导杆的潜水推进搅拌（适用于大直径罐与变液位水平环流）与顶入式中心桨叶搅拌；可切换「导杆潜水搅拌」对照查看。',
    },
    videoTitle: {
      en: 'Made by SUMA — Submersible Agitators OPTIMIX',
      zh: 'SUMA OPTIMIX 潜水搅拌器演示',
    },
    videoUrl: 'https://www.youtube.com/watch?v=hlBzGmDJGi4',
    vendorWebsiteUrl: 'https://www.suma.de/en/applications/agitators-biogas.php',
    matchTags: ['submersibleMast', 'mesophilic', 'thermophilic'],
    verifiedAt: '2026-12-24',
  },
];
