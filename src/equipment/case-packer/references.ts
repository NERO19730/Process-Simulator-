import type { VendorReference } from '../../core/types';

/**
 * Verified link-only real-OEM references for Slice #3 Automatic Case Packer.
 * Strictly external <a> links — zero iframes, zero embedded players, zero remote thumbnails.
 */
export const CASE_PACKER_VENDOR_REFERENCES: readonly VendorReference[] = [
  {
    id: 'bpa-gantry-300-swing',
    vendorName: 'BluePrint Automation (BPA)',
    region: 'NL / US',
    seriesName: 'Gantry 300 Swing',
    solutionAngle: {
      en: '2-Axis Gantry Top-Load & Side-Load for Flexible Pouches',
      zh: '双轴龙门顶装/侧装一体式软袋装箱机',
    },
    workflowAlignment: {
      en: 'Demonstrates 2-axis gantry pick-and-place with high-speed SmartTrak pouch pre-collation loading RSC cases downstream of flow wrappers — matches default Top-Load + OPP Tape / Hot-Melt snack pouch setup.',
      zh: '展示承接枕包机下游的高速理料预编组与双轴龙门抓放装入 RSC 纸箱，直接对应本模型默认「顶装龙门」软袋装箱工况。',
    },
    videoTitle: {
      en: '51434 BluePrint Automation (BPA) Gantry 300 Swing Case Packer',
      zh: 'BPA Gantry 300 Swing 软袋装箱机演示',
    },
    videoUrl: 'https://www.youtube.com/watch?v=3LNHdliGhWk',
    vendorWebsiteUrl: 'https://www.blueprintautomation.com/product/secondary-packaging/gantry-300',
    matchTags: ['topLoad', 'dry-food', 'wet-washdown', 'tape'],
    verifiedAt: '2026-12-24',
  },
  {
    id: 'syntegon-elematic-1001',
    vendorName: 'Syntegon',
    region: 'DE / Global',
    seriesName: 'Elematic 1001 SL / 1001 TL',
    solutionAngle: {
      en: 'Monoblock RSC Side-Load & Top-Load Case Packer (Tape / Hot-Melt)',
      zh: '一体式 RSC 侧推/顶装开装封箱机（胶带/热熔胶）',
    },
    workflowAlignment: {
      en: 'Integrates RSC blank erecting, horizontal side-load collation pushing (up to 20 cpm) or top-load robotic loading (up to 15 cpm), and hot-melt/tape closing in one compact frame — switch to Side-Load + Hot-Melt Glue to compare.',
      zh: '单机集成 RSC 开箱、卧式侧推（最高 20 箱/分）或顶装（最高 15 箱/分）及热熔胶/胶带封箱；可切至「卧式侧推 + 热熔胶封箱」对照。',
    },
    videoTitle: {
      en: 'Packed with the RSC Elematic 1001 SL Case Packer',
      zh: 'Syntegon Elematic 1001 SL 侧推装箱机演示',
    },
    videoUrl: 'https://www.youtube.com/watch?v=BRG_nHDuOqE',
    vendorWebsiteUrl: 'https://www.syntegon.com/solutions/food/case-packer/rsc-case-packer/',
    matchTags: ['sideLoad', 'topLoad', 'hotMelt', 'pharma-gmp', 'dry-food'],
    verifiedAt: '2026-12-24',
  },
  {
    id: 'cama-in-mtl-monoblock',
    vendorName: 'Cama Group',
    region: 'IT / US',
    seriesName: 'IN Series RSC & IF/MTL Monoblock',
    solutionAngle: {
      en: 'Hygienic Monoblock Forming, Robotic Loading & Hot-Melt Closing',
      zh: '卫生型一体机开箱、伺服抓取与热熔胶封合',
    },
    workflowAlignment: {
      en: 'Showcases compact stainless monoblock forming, servo-grouped top/side RSC loading, positive flap folding, and hot-melt glue sealing for food & pharma lines — compare with Washdown/Pharma + Hot-Melt Glue.',
      zh: '展示紧凑型卫生级不锈钢一体机成型、伺服编组入箱、强制折盖与热熔胶封合工艺，可切至「湿区/制药 + 热熔胶」对照查看。',
    },
    videoTitle: {
      en: 'Cama Group — Top Loading and Case Packing for Coffee Industry',
      zh: 'Cama Group 顶装与开装封一体机演示',
    },
    videoUrl: 'https://www.youtube.com/watch?v=3SBlD1k1OPQ',
    vendorWebsiteUrl: 'https://camagroup.com/packaging-machines-rsc-case-packing/',
    matchTags: ['topLoad', 'sideLoad', 'hotMelt', 'wet-washdown', 'pharma-gmp'],
    verifiedAt: '2026-12-24',
  },
];
