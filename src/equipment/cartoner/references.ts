import type { VendorReference } from '../../core/types';

/**
 * Verified link-only real-OEM references for Slice #6 Horizontal End-Load Cartoner (HC-240).
 * Strictly external <a> links — zero iframes, zero embedded players, zero remote thumbnails.
 */
export const CARTONER_VENDOR_REFERENCES: readonly VendorReference[] = [
  {
    id: 'syntegon-endload-cartoner',
    vendorName: 'Syntegon',
    region: 'DE / US',
    seriesName: 'End-Load Cartoning Series',
    solutionAngle: {
      en: 'High-Speed Food End-Load Cartoning with Hygienic Balcony Frame',
      zh: '卫生型阳台式食品高速端装装盒方案',
    },
    workflowAlignment: {
      en: 'Highlights continuous end-load carton erection, gentle horizontal product insertion, and hot-melt flap closure for food cartons — compare directly with default Continuous + Hot-Melt.',
      zh: '展示食品彩盒连续开盒、温和水平推料与热熔胶端封流程，直接对应本模型默认「连续凸轮 + 热熔胶」。',
    },
    videoTitle: {
      en: "Syntegon's Solutions for Frozen Foods (End-Load Cartoning)",
      zh: 'Syntegon 食品端装装盒与后段方案演示',
    },
    videoUrl: 'https://www.youtube.com/watch?v=HJ7ieR8Uziw',
    vendorWebsiteUrl: 'https://www.syntegon.com/solutions/food/cartoning-machine/',
    matchTags: ['dry-food', 'wet-washdown', 'continuous', 'hotMelt'],
    verifiedAt: '2026-12-25',
  },
  {
    id: 'cama-cl175-cartoner',
    vendorName: 'Cama Group',
    region: 'IT',
    seriesName: 'CL175 / CL Side-Load Series',
    solutionAngle: {
      en: 'Flexible Side-Loading Cartoner (Intermittent & Continuous)',
      zh: '柔性侧推式装盒机（支持连续/间歇双架构）',
    },
    workflowAlignment: {
      en: 'Demonstrates accessible side-loading carton magazines, rapid format changeover, and washdown-capable stainless guarding for food & bakery cartons.',
      zh: '展示开放式彩盒料仓、快速规格换型及适于食品烘焙与冷冻托盘的侧推式装盒架构。',
    },
    videoTitle: {
      en: 'Cama CL175 Side-Loading Cartoning Machine',
      zh: 'Cama CL175 卧式侧推装盒机演示',
    },
    videoUrl: 'https://www.youtube.com/watch?v=MZE7fxN7zDY',
    vendorWebsiteUrl: 'https://camagroup.com/cartoning-machines/',
    matchTags: ['dry-food', 'wet-washdown', 'continuous', 'intermittent', 'hotMelt'],
    verifiedAt: '2026-12-25',
  },
  {
    id: 'ima-ac200-cartoner',
    vendorName: 'IMA Group',
    region: 'IT',
    seriesName: 'AC 200 Servo Side-Load',
    solutionAngle: {
      en: 'Fully Servo-Driven Horizontal Cartoner (Tuck-In / Glue)',
      zh: '全伺服高速卧式装盒机（插舌/胶封可选）',
    },
    workflowAlignment: {
      en: 'Benchmarks precision servo pusher synchronization, tuck-in closure, and compact pharmaceutical/consumer carton handling — toggle Tuck-In + Leaflet Inserter to compare.',
      zh: '对标全伺服推料同步、机械插舌封盒及紧凑布局，可切换「机械插舌 + 说明书插入机」对照查看。',
    },
    videoTitle: {
      en: 'IMA AC200 Continuous Side-Loading Cartoning Machine',
      zh: 'IMA AC200 连续侧推伺服装盒机演示',
    },
    videoUrl: 'https://www.youtube.com/watch?v=hs_iO0KoC_M',
    vendorWebsiteUrl: 'https://imagroup.com/machines/ac-series/',
    matchTags: ['pharma-gmp', 'continuous', 'tuckIn'],
    verifiedAt: '2026-12-25',
  },
];
