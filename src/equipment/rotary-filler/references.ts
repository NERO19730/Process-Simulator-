import type { VendorReference } from '../../core/types';

/**
 * Verified link-only real-OEM references for Slice #5 Rotary Liquid Filler & Capper Monoblock (RBF-1800).
 * Strictly external <a> links — zero iframes, zero embedded players, zero remote thumbnails.
 */
export const ROTARY_FILLER_VENDOR_REFERENCES: readonly VendorReference[] = [
  {
    id: 'krones-modulfill-vfs',
    vendorName: 'Krones',
    region: 'DE',
    seriesName: 'Modulfill VFS / HES',
    solutionAngle: {
      en: 'Hygienic Rotary Beverage Filler-Capper Monoblock',
      zh: '卫生型回转饮料灌装旋盖一体机',
    },
    workflowAlignment: {
      en: 'Benchmarks open clean-design monoblock base, tangential starwheel transfer, and automated CIP cups beneath sanitary filling valves — compare with default Gravity Valve + Screw Cap.',
      zh: '展示卫生斜顶一体机座、等节距外切星轮过渡与自动 CIP 清洗杯结构，直接对应本模型默认「重力液位阀 + 伺服旋盖」。',
    },
    videoTitle: {
      en: 'Krones Modulfill — Hygienic Design in Full Perfection',
      zh: 'Krones Modulfill 卫生型回转灌装机演示',
    },
    videoUrl: 'https://www.youtube.com/watch?v=YglH9ZGy2PY',
    vendorWebsiteUrl:
      'https://www.krones.com/en/products/filling-and-packing-technology/single-machines/filling-technology/modulfill-vfs-with-pfr-valves/',
    matchTags: ['wet-washdown', 'gravity', 'screwCap'],
    verifiedAt: '2026-12-25',
  },
  {
    id: 'sidel-evofill',
    vendorName: 'Sidel',
    region: 'FR / CH',
    seriesName: 'EvoFILL Glass / PET',
    solutionAngle: {
      en: 'High-Speed Contactless Rotary Filling with Integrated Capper',
      zh: '高速非接触式回转灌装与集成封盖系统',
    },
    workflowAlignment: {
      en: 'Demonstrates high-throughput annular product bowl buffering, cleanroom-ready hygienic guarding, and synchronized infeed timing screw feeding.',
      zh: '演示高产能环形储料缸供液缓冲、洁净防护罩与同步分瓶螺杆进瓶布局。',
    },
    videoTitle: {
      en: 'EvoFILL Glass | Sidel Rotary Filler Overview',
      zh: 'Sidel EvoFILL 回转灌装技术演示',
    },
    videoUrl: 'https://www.youtube.com/watch?v=dCaUZwlry0U',
    vendorWebsiteUrl: 'https://www.sidel.com/machines-repository/sidel-evofill-glass/',
    matchTags: ['wet-washdown', 'gravity', 'screwCap'],
    verifiedAt: '2026-12-25',
  },
  {
    id: 'serac-rb-monoblock',
    vendorName: 'Serac',
    region: 'FR',
    seriesName: 'RB Rotary Monoblock',
    solutionAngle: {
      en: 'Sanitary ESL Dairy & Viscous Liquid Filler-Capper',
      zh: 'ESL 乳品与高粘度液体卫生灌装封盖一体机',
    },
    workflowAlignment: {
      en: 'Illustrates precision dosing of milk, yogurt, and viscous syrups paired with press-on snap capping and closed-loop CIP — switch to Volumetric Piston + Snap Cap to compare.',
      zh: '展示牛奶、酸奶及高粘度液体的精确定量灌装、压盖扣盖与闭环 CIP 清洗；可切换「容积柱塞阀 + 压盖扣盖」对照。',
    },
    videoTitle: {
      en: 'Serac Rinser Filler Capper for ESL Milk & Dairy Products',
      zh: 'Serac ESL 乳品灌装封盖一体机演示',
    },
    videoUrl: 'https://www.youtube.com/watch?v=AXYJtad-TNY',
    vendorWebsiteUrl: 'https://www.serac-group.com/machine/rb/',
    matchTags: ['wet-washdown', 'pharma-gmp', 'volumetricPiston', 'snapCap'],
    verifiedAt: '2026-12-25',
  },
];
