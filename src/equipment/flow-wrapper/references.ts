import type { VendorReference } from '../../core/types';

/**
 * Verified link-only real-OEM references for Slice #1 Horizontal Flow Wrapper (HFFS).
 * Strictly external <a> links — zero iframes, zero embedded players, zero remote thumbnails.
 */
export const FLOW_WRAPPER_VENDOR_REFERENCES: readonly VendorReference[] = [
  {
    id: 'syntegon-pack-403',
    vendorName: 'Syntegon',
    region: 'DE / US',
    seriesName: 'Pack 403 / Pack 403 HE',
    solutionAngle: {
      en: 'High-Speed Servo & Washdown Belt-Fed HFFS',
      zh: '高速伺服与湿区皮带进料枕式包装',
    },
    workflowAlignment: {
      en: 'Demonstrates inline multi-belt smart feeding, tool-less forming shoulder, ergonomic film splicing table, and manual cutting-head handwheel — switch this model to Smart Belt + Rotary Jaws to compare.',
      zh: '展示多段智能皮带理料、免工具折膜成型器、接膜台及切刀手动盘车手轮；可将本模型切至「智能皮带 + 旋转横封」对照查看。',
    },
    videoTitle: {
      en: 'Syntegon Pack 403 HE with 6-Belt Feeder & Card Merge',
      zh: 'Syntegon Pack 403 HE 多段皮带进料枕包演示',
    },
    videoUrl: 'https://www.youtube.com/watch?v=3TbB9XDwsjE',
    vendorWebsiteUrl: 'https://www.syntegon.com/food/pack-403-horizontal-flow-wrapper/',
    matchTags: ['dry-food', 'wet-washdown', 'rotary', 'smartBelt'],
    verifiedAt: '2026-12-23',
  },
  {
    id: 'ulma-fm-300',
    vendorName: 'ULMA Packaging',
    region: 'ES / EU',
    seriesName: 'FM 300 (Box-Motion MAP)',
    solutionAngle: {
      en: 'IP66 Washdown Cantilever + Box-Motion Hermetic MAP',
      zh: 'IP66 全不锈钢悬臂 + 往复长停留气调密封',
    },
    workflowAlignment: {
      en: 'Uses a 2-axis Box-Motion long-dwell cross-sealing head for leak-proof MAP fresh food packs, cantilevered stainless frame, removable washdown belt infeed, and swivel HMI — compare with Wet Washdown + Box-Motion + Smart Belt.',
      zh: '采用双轴往复式（Box-Motion）长停留横封实现生鲜气调气密封口，配全不锈钢悬臂、快拆水洗进料带与旋转 HMI；可切至「湿法水洗 + 往复长停留 + 智能皮带」对照。',
    },
    videoTitle: {
      en: 'ULMA FM 300 Flow Pack Wrapper — MAP Fresh Food Solution',
      zh: 'ULMA FM 300 湿区气调枕式包装演示',
    },
    videoUrl: 'https://www.youtube.com/watch?v=tDkZ71JTVTg',
    vendorWebsiteUrl: 'https://www.ulmapackaging.com/en/packaging-machines/flow-pack-hffs/fm-300',
    matchTags: ['wet-washdown', 'boxMotion', 'smartBelt', 'gusseted'],
    verifiedAt: '2026-12-23',
  },
  {
    id: 'ima-ilapak-carrera-1500',
    vendorName: 'IMA Ilapak',
    region: 'CH / IT',
    seriesName: 'CARRERA 1500',
    solutionAngle: {
      en: 'Flexible Multi-Format Rotary HFFS (Bakery / Frozen / Snacks)',
      zh: '中高速柔性多规格旋转式枕包机（烘焙/速冻/零食）',
    },
    workflowAlignment: {
      en: 'Benchmarks flexible lug-chain or automatic infeed, rotary single/multi-jaw cross sealing, print registration photocell, and optional dual-reel splicing — aligns directly with default Lug Chain + Rotary Jaws mode.',
      zh: '代表经典推杆链条/自动进料、旋转横封刀座、色标光电跟踪与可选双轴接膜方案，直接对应本模型默认「推杆链条 + 旋转横封」工况。',
    },
    videoTitle: {
      en: 'IMA Ilapak CARRERA 1500 Horizontal Flow Wrapper — IQF Line',
      zh: 'IMA Ilapak CARRERA 1500 卧式枕包机演示',
    },
    videoUrl: 'https://www.youtube.com/watch?v=jLspL4bShC0',
    vendorWebsiteUrl: 'https://imagroup.com/machines/carrera-1500/',
    matchTags: ['dry-food', 'pharma-gmp', 'rotary', 'lugChain'],
    verifiedAt: '2026-12-23',
  },
];
