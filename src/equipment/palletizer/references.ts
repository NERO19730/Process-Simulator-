import type { VendorReference } from '../../core/types';

/**
 * Verified link-only real-OEM references for Slice #7 Palletizer (PAL-450).
 * Strictly external <a> links — zero iframes, zero embedded players, zero remote thumbnails.
 */
export const PALLETIZER_VENDOR_REFERENCES: readonly VendorReference[] = [
  {
    id: 'fanuc-m410ic-185',
    vendorName: 'FANUC',
    region: 'JP / US',
    seriesName: 'M-410iC/185 (4-Axis)',
    solutionAngle: {
      en: 'Dedicated 4-Axis Heavy-Duty Robotic Case Palletizing',
      zh: '经典 4 轴工业重载纸箱码垛机器人',
    },
    workflowAlignment: {
      en: 'Demonstrates high-payload 4-axis parallelogram kinematics with self-leveling wrist EOAT and perimeter safeguarding — aligns directly with default 4-Axis Robot + Interlocked mode.',
      zh: '展示 4 轴平行四连杆自调平腕部运动学与围栏防护方案，直接对应本模型默认「4 轴码垛机器人 + 交错互锁」。',
    },
    videoTitle: {
      en: 'Robotic Mixed Case Palletizing with FANUC M-410iC/185',
      zh: 'FANUC M-410iC/185 纸箱码垛机器人演示',
    },
    videoUrl: 'https://www.youtube.com/watch?v=lkX9L5aMZIg',
    vendorWebsiteUrl: 'https://www.fanuc.eu/eu-en/product/robot/m-410ic185',
    matchTags: ['dry-food', 'pharma-gmp', 'robotic4Axis', 'interlocked'],
    verifiedAt: '2026-12-25',
  },
  {
    id: 'abb-irb-460',
    vendorName: 'ABB',
    region: 'SE / CH',
    seriesName: 'IRB 460 Palletizing Robot',
    solutionAngle: {
      en: 'Compact High-Speed 4-Axis End-of-Line Robot Cell',
      zh: '紧凑型高速 4 轴后段码垛工作站',
    },
    workflowAlignment: {
      en: 'Benchmarks high-cycle pick-and-place reach, low interference radius, and streamlined cleanroom/food end-of-line layouts.',
      zh: '对标高节拍抓放工作半径、紧凑回转包络及洁净/食品后段独立工作站布置。',
    },
    videoTitle: {
      en: "World's Fastest Palletising Robot — ABB IRB 460",
      zh: 'ABB IRB 460 高速 4 轴码垛机器人演示',
    },
    videoUrl: 'https://www.youtube.com/watch?v=kAGpNpiL_MY',
    vendorWebsiteUrl:
      'https://www.abb.com/global/en/areas/robotics/products/robots/articulated-robots/medium-robots/irb-460',
    matchTags: ['dry-food', 'robotic4Axis', 'column'],
    verifiedAt: '2026-12-25',
  },
  {
    id: 'krones-modulpal-pro',
    vendorName: 'Krones',
    region: 'DE',
    seriesName: 'Modulpal Pro',
    solutionAngle: {
      en: 'High-Level Modular Layer Palletizing System',
      zh: '高速模块化高位整层码垛机',
    },
    workflowAlignment: {
      en: 'Showcases vertical twin-rail hoist column, elevated layer assembly table, and automatic empty pallet magazine for beverage lines — switch to High-Level Layer to compare.',
      zh: '展示双导轨升降立柱、高位整层编组平台与空托盘堆垛仓；可切换「高位整层码垛机」对照查看。',
    },
    videoTitle: {
      en: 'Krones Modulpal Single-Column Palletising System',
      zh: 'Krones Modulpal 单柱高位码垛系统演示',
    },
    videoUrl: 'https://www.youtube.com/watch?v=dq6qHBwcb4Y',
    vendorWebsiteUrl:
      'https://www.krones.com/en/products/filling-and-packing-technology/single-machines/palletising-technology/krones-modulpal-pro/',
    matchTags: ['wet-washdown', 'highLevelLayer', 'interlocked'],
    verifiedAt: '2026-12-25',
  },
];
