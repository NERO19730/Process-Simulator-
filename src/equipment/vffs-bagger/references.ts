import type { VendorReference } from '../../core/types';

/**
 * Verified link-only real-OEM references for Slice #4 Vertical Form-Fill-Seal (VFFS-2600).
 * Strictly external <a> links — zero iframes, zero embedded players, zero remote thumbnails.
 */
export const VFFS_BAGGER_VENDOR_REFERENCES: readonly VendorReference[] = [
  {
    id: 'syntegon-svx-sve',
    vendorName: 'Syntegon',
    region: 'DE / US',
    seriesName: 'SVX / SVE Series',
    solutionAngle: {
      en: 'High-Speed Continuous Servo VFFS & Multi-Bag Flexibility',
      zh: '高速连续伺服立式包装与多袋型快换方案',
    },
    workflowAlignment: {
      en: 'Showcases next-generation open hygienic framing, automated film tracking, and high-rate pillow/flat-bottom bagmaking — compare directly against default 10-Head Weigher + Pillow Bag.',
      zh: '展示新一代开放式卫生机架、自动纠偏放卷与高速枕式/方底袋成型工艺，可直接对照本模型默认「10斗组合秤 + 枕式袋」。',
    },
    videoTitle: {
      en: 'Syntegon VFFS Machine — Next Level Vertical Food Packaging',
      zh: 'Syntegon SVX 新一代立式食品包装机演示',
    },
    videoUrl: 'https://www.youtube.com/watch?v=TN9vVGWpmtA',
    vendorWebsiteUrl: 'https://www.syntegon.com/solutions/food/vertical-form-fill-seal-machines/svx-series/',
    matchTags: ['dry-food', 'wet-washdown', 'multihead', 'pillow'],
    verifiedAt: '2026-12-25',
  },
  {
    id: 'ima-ilapak-vegatronic-6000',
    vendorName: 'IMA Ilapak',
    region: 'CH / IT',
    seriesName: 'Vegatronic 6000 / 6400',
    solutionAngle: {
      en: 'Hygienic Open-Frame VFFS for Pillow & Block-Bottom Bags',
      zh: '开放式卫生立包机（枕式与四边折角块底袋）',
    },
    workflowAlignment: {
      en: 'Highlights accessible cantilever rear unwind, hygienic washdown option, and block-bottom gusseted formats for coffee, powder, or dairy — switch to Servo Auger + Block-Bottom to compare.',
      zh: '突出后置开放式放卷、高压水洗选装及咖啡粉/乳粉自立块底袋成型；可切换「伺服螺杆 + 折边块底袋」对照。',
    },
    videoTitle: {
      en: 'IMA Ilapak Vegatronic 6000 DZ Vertical Packaging Machine',
      zh: 'IMA Ilapak Vegatronic 6000 DZ 立式包装机演示',
    },
    videoUrl: 'https://www.youtube.com/watch?v=dkyL_51bPrE',
    vendorWebsiteUrl: 'https://imagroup.com/machines/vegatronic-6000/',
    matchTags: ['dry-food', 'wet-washdown', 'gussetedBlock', 'auger'],
    verifiedAt: '2026-12-25',
  },
  {
    id: 'ishida-inspira-ccw',
    vendorName: 'Ishida',
    region: 'JP / UK',
    seriesName: 'INSPIRA + CCW Multihead Weigher',
    solutionAngle: {
      en: 'Integrated Snack Multihead Weighing & Vertical Bagmaker',
      zh: '零食多头组合秤与立式制袋机一体化方案',
    },
    workflowAlignment: {
      en: 'Demonstrates tightly synchronized combinatorial multihead drop timing with cross-seal jaw closure and gentle incline takeaway for fragile snacks.',
      zh: '演示多头组合秤下料相位与横封钳口开闭的精密协同，以及面向易碎膨化食品的缓坡输出输送。',
    },
    videoTitle: {
      en: 'Ishida New Bagmaker INSPIRA Overview',
      zh: 'Ishida INSPIRA 立式包装机官方演示',
    },
    videoUrl: 'https://www.youtube.com/watch?v=9bTXWXKBzwg',
    vendorWebsiteUrl: 'https://www.ishida.com/en/products/packing/bagmaker/inspira.html',
    matchTags: ['dry-food', 'multihead', 'pillow'],
    verifiedAt: '2026-12-25',
  },
];
