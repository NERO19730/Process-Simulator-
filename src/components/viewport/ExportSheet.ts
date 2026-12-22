import * as THREE from 'three';
import type {
  BoundingEnvelope,
  EquipmentPort,
  FlowDirection,
  Language,
  MetricCardData,
  SubassemblySpec,
  UnitSystem,
} from '../../core/types';
import { VIEW_PRESET_MAP } from '../../core/views';
import { formatEnvelopeM, formatLengthM } from '../../core/units';
import { t } from '../../core/i18n';

export interface FourViewSheetContext {
  gl: THREE.WebGLRenderer;
  scene: THREE.Scene;
  liveCamera: THREE.Camera;
  equipmentCode: string;
  equipmentTitle: string;
  flowDirection: FlowDirection;
  solverSummary: string;
  lang: Language;
  units: UnitSystem;
  envelope: BoundingEnvelope;
  specs: readonly SubassemblySpec[];
  metrics: readonly MetricCardData[];
  ports: readonly EquipmentPort[];
  shareUrl: string;
}

const SHEET_W = 2400;
const SHEET_H = 1700;

function drawDimensionLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  label: string,
  offsetPx: number,
  orientation: 'horizontal' | 'vertical',
): void {
  ctx.save();
  ctx.strokeStyle = '#0F172A';
  ctx.fillStyle = '#0F172A';
  ctx.lineWidth = 1.8;
  ctx.font = '600 17px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const arrow = 8;

  if (orientation === 'horizontal') {
    const dy = y1 + offsetPx;
    // Extension lines
    ctx.beginPath();
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1.2;
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1, dy + Math.sign(offsetPx) * 8);
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2, dy + Math.sign(offsetPx) * 8);
    ctx.stroke();

    // Main dimension line
    ctx.strokeStyle = '#0284C7';
    ctx.fillStyle = '#0284C7';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x1, dy);
    ctx.lineTo(x2, dy);
    ctx.stroke();

    // Arrowheads
    const leftX = Math.min(x1, x2);
    const rightX = Math.max(x1, x2);
    ctx.beginPath();
    ctx.moveTo(leftX, dy);
    ctx.lineTo(leftX + arrow, dy - 4.5);
    ctx.lineTo(leftX + arrow, dy + 4.5);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(rightX, dy);
    ctx.lineTo(rightX - arrow, dy - 4.5);
    ctx.lineTo(rightX - arrow, dy + 4.5);
    ctx.closePath();
    ctx.fill();

    // Label pill
    const midX = (x1 + x2) / 2;
    const textW = ctx.measureText(label).width + 16;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(midX - textW / 2, dy - 12, textW, 24);
    ctx.strokeStyle = '#BAE6FD';
    ctx.lineWidth = 1;
    ctx.strokeRect(midX - textW / 2, dy - 12, textW, 24);
    ctx.fillStyle = '#0369A1';
    ctx.fillText(label, midX, dy);
  } else {
    const dx = x1 + offsetPx;
    // Extension lines
    ctx.beginPath();
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1.2;
    ctx.moveTo(x1, y1);
    ctx.lineTo(dx + Math.sign(offsetPx) * 8, y1);
    ctx.moveTo(x2, y2);
    ctx.lineTo(dx + Math.sign(offsetPx) * 8, y2);
    ctx.stroke();

    // Main dimension line
    ctx.strokeStyle = '#0284C7';
    ctx.fillStyle = '#0284C7';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(dx, y1);
    ctx.lineTo(dx, y2);
    ctx.stroke();

    const topY = Math.min(y1, y2);
    const botY = Math.max(y1, y2);
    ctx.beginPath();
    ctx.moveTo(dx, topY);
    ctx.lineTo(dx - 4.5, topY + arrow);
    ctx.lineTo(dx + 4.5, topY + arrow);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(dx, botY);
    ctx.lineTo(dx - 4.5, botY - arrow);
    ctx.lineTo(dx + 4.5, botY - arrow);
    ctx.closePath();
    ctx.fill();

    const midY = (y1 + y2) / 2;
    ctx.save();
    ctx.translate(dx, midY);
    ctx.rotate(-Math.PI / 2);
    const textW = ctx.measureText(label).width + 16;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-textW / 2, -12, textW, 24);
    ctx.strokeStyle = '#BAE6FD';
    ctx.lineWidth = 1;
    ctx.strokeRect(-textW / 2, -12, textW, 24);
    ctx.fillStyle = '#0369A1';
    ctx.fillText(label, 0, 0);
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Guardrail #10: Reuses the single R3F WebGLRenderer to render 4 views sequentially
 * (Top, Front, Right Side, Isometric) and immediately copies each view synchronously
 * to an offscreen 2D <canvas> with engineering dimension callouts, BOM legend, and CAD Title Block.
 */
export async function exportFourViewEngineeringSheet(
  params: FourViewSheetContext,
): Promise<string> {
  const {
    gl,
    scene,
    liveCamera,
    equipmentCode,
    equipmentTitle,
    flowDirection,
    solverSummary,
    lang,
    units,
    envelope,
    specs,
    metrics,
    ports,
    shareUrl,
  } = params;

  const sheet = document.createElement('canvas');
  sheet.width = SHEET_W;
  sheet.height = SHEET_H;
  const ctx = sheet.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to acquire 2D canvas context for 4-View Sheet.');
  }

  // Sheet paper background + border
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, SHEET_W, SHEET_H);

  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 28, SHEET_W - 56, SHEET_H - 56);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(38, 38, SHEET_W - 76, SHEET_H - 76);

  // Zone ticks (A-D vertical, 1-6 horizontal)
  ctx.font = '700 14px monospace';
  ctx.fillStyle = '#475569';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cols = ['1', '2', '3', '4', '5', '6'];
  cols.forEach((c, idx) => {
    const x = 38 + ((SHEET_W - 76) * (idx + 0.5)) / cols.length;
    ctx.fillText(c, x, 17);
    ctx.fillText(c, x, SHEET_H - 17);
  });
  const rows = ['A', 'B', 'C', 'D'];
  rows.forEach((r, idx) => {
    const y = 38 + ((SHEET_H - 76) * (idx + 0.5)) / rows.length;
    ctx.fillText(r, 16, y);
    ctx.fillText(r, SHEET_W - 16, y);
  });

  //Temporarily hide helper grids marked excludeFromExport during engineering capture
  const hiddenObjects: THREE.Object3D[] = [];
  scene.traverse((obj) => {
    if (obj.userData?.excludeFromExport && obj.visible) {
      obj.visible = false;
      hiddenObjects.push(obj);
    }
  });

  const prevClearColor = new THREE.Color();
  gl.getClearColor(prevClearColor);
  const prevClearAlpha = gl.getClearAlpha();
  const prevAutoClear = gl.autoClear;

  const bufW = gl.domElement.width;
  const bufH = gl.domElement.height;
  const bufAspect = bufW / Math.max(1, bufH);

  // 4 View cells on the left/main drafting area (x: 56..1756, y: 56..1644)
  const cells = [
    {
      id: 'top' as const,
      title: lang === 'zh' ? '1. 俯视图 TOP PLAN (ORTHO)' : '1. TOP PLAN VIEW (ORTHO)',
      x: 58,
      y: 58,
      w: 830,
      h: 760,
      spanX: envelope.lengthM,
      spanY: envelope.widthM,
    },
    {
      id: 'iso_f_r_t' as const,
      title: lang === 'zh' ? '2. 等轴测总成图 ISOMETRIC' : '2. ISOMETRIC ASSEMBLY VIEW',
      x: 908,
      y: 58,
      w: 830,
      h: 760,
      spanX: envelope.boundingRadiusM * 1.95,
      spanY: envelope.boundingRadiusM * 1.55,
    },
    {
      id: 'front' as const,
      title: lang === 'zh' ? '3. 主视图 FRONT ELEVATION (ORTHO)' : '3. FRONT ELEVATION (ORTHO)',
      x: 58,
      y: 842,
      w: 830,
      h: 790,
      spanX: envelope.lengthM,
      spanY: envelope.heightM,
    },
    {
      id: 'right' as const,
      title: lang === 'zh' ? '4. 侧视图 SIDE ELEVATION (ORTHO)' : '4. SIDE ELEVATION (ORTHO)',
      x: 908,
      y: 842,
      w: 830,
      h: 790,
      spanX: envelope.widthM,
      spanY: envelope.heightM,
    },
  ];

  const target = new THREE.Vector3(0, envelope.centerY, 0);
  const dist = Math.max(4, envelope.boundingRadiusM * 3.2);

  try {
    gl.autoClear = true;
    gl.setClearColor('#FFFFFF', 1);

    for (const cell of cells) {
      // Cell card & header
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(cell.x, cell.y, cell.w, cell.h);
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 2;
      ctx.strokeRect(cell.x, cell.y, cell.w, cell.h);

      const padTop = 44;
      const padBottom = 64;
      const padSide = 64;
      const drawX = cell.x + padSide;
      const drawY = cell.y + padTop;
      const drawW = cell.w - padSide * 2;
      const drawH = cell.h - padTop - padBottom;
      const drawAspect = drawW / drawH;

      // Build tight OrthographicCamera matching drawW/drawH while accounting for gl buffer aspect
      const margin = 1.24;
      let halfH = Math.max((cell.spanY * margin) / 2, (cell.spanX * margin) / (2 * drawAspect));
      halfH = Math.max(0.8, halfH);
      const halfWForDraw = halfH * drawAspect;

      // Expand camera frustum to match full WebGL buffer aspect so central crop matches drawAspect 1:1
      let camHalfW: number;
      let camHalfH: number;
      let sx = 0;
      let sy = 0;
      let sw = bufW;
      let sh = bufH;

      if (bufAspect >= drawAspect) {
        camHalfH = halfH;
        camHalfW = halfH * bufAspect;
        sw = Math.round(bufH * drawAspect);
        sx = Math.round((bufW - sw) / 2);
      } else {
        camHalfW = halfWForDraw;
        camHalfH = halfWForDraw / bufAspect;
        sh = Math.round(bufW / drawAspect);
        sy = Math.round((bufH - sh) / 2);
      }

      const preset = VIEW_PRESET_MAP[cell.id];
      const orthoCam = new THREE.OrthographicCamera(
        -camHalfW,
        camHalfW,
        camHalfH,
        -camHalfH,
        0.05,
        dist * 4,
      );
      orthoCam.up.set(...preset.up);
      orthoCam.position.set(
        target.x + preset.direction[0] * dist,
        target.y + preset.direction[1] * dist,
        target.z + preset.direction[2] * dist,
      );
      orthoCam.lookAt(target);
      orthoCam.updateProjectionMatrix();
      orthoCam.updateMatrixWorld(true);

      gl.clear(true, true, true);
      gl.render(scene, orthoCam);

      // Immediate synchronous copy from single WebGL drawing buffer into 2D sheet canvas
      ctx.drawImage(gl.domElement, sx, sy, sw, sh, drawX, drawY, drawW, drawH);

      // View title banner
      ctx.fillStyle = '#0F172A';
      ctx.font = '700 18px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(cell.title, cell.x + 18, cell.y + 14);

      // Precision CAD Dimension Overlays computed from exact camera world-to-pixel scale
      const pxPerMeter = drawW / (halfWForDraw * 2);
      const cx = drawX + drawW / 2;
      const cy = drawY + drawH / 2;

      if (cell.id === 'top') {
        const halfLPx = (envelope.lengthM / 2) * pxPerMeter;
        const halfWPx = (envelope.widthM / 2) * pxPerMeter;
        drawDimensionLine(
          ctx,
          cx - halfLPx,
          cy + halfWPx,
          cx + halfLPx,
          cy + halfWPx,
          `L = ${formatLengthM(envelope.lengthM, units)}`,
          34,
          'horizontal',
        );
        drawDimensionLine(
          ctx,
          cx + halfLPx,
          cy - halfWPx,
          cx + halfLPx,
          cy + halfWPx,
          `W = ${formatLengthM(envelope.widthM, units)}`,
          34,
          'vertical',
        );
      } else if (cell.id === 'front') {
        const halfLPx = (envelope.lengthM / 2) * pxPerMeter;
        const floorYPx = cy + envelope.centerY * pxPerMeter;
        const topYPx = floorYPx - envelope.heightM * pxPerMeter;
        drawDimensionLine(
          ctx,
          cx - halfLPx,
          floorYPx,
          cx + halfLPx,
          floorYPx,
          `L = ${formatLengthM(envelope.lengthM, units)} (${flowDirection === 'L2R' ? 'FLOW →' : '← FLOW'})`,
          32,
          'horizontal',
        );
        drawDimensionLine(
          ctx,
          cx + halfLPx,
          topYPx,
          cx + halfLPx,
          floorYPx,
          `H = ${formatLengthM(envelope.heightM, units)}`,
          34,
          'vertical',
        );
        if (envelope.deckHeightM) {
          const deckYPx = floorYPx - envelope.deckHeightM * pxPerMeter;
          ctx.save();
          ctx.setLineDash([6, 5]);
          ctx.strokeStyle = '#059669';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(cx - halfLPx - 16, deckYPx);
          ctx.lineTo(cx + halfLPx - 8, deckYPx);
          ctx.stroke();
          const deckText = `DECK ${formatLengthM(envelope.deckHeightM, units)}`;
          ctx.font = '600 13px monospace';
          const dw = ctx.measureText(deckText).width + 10;
          ctx.fillStyle = 'rgba(255,255,255,0.92)';
          ctx.fillRect(cell.x + 14, deckYPx + 6, dw, 20);
          ctx.fillStyle = '#047857';
          ctx.fillText(deckText, cell.x + 19, deckYPx + 10);
          ctx.restore();
        }
      } else if (cell.id === 'right') {
        const halfWPx = (envelope.widthM / 2) * pxPerMeter;
        const floorYPx = cy + envelope.centerY * pxPerMeter;
        const topYPx = floorYPx - envelope.heightM * pxPerMeter;
        drawDimensionLine(
          ctx,
          cx - halfWPx,
          floorYPx,
          cx + halfWPx,
          floorYPx,
          `W = ${formatLengthM(envelope.widthM, units)}`,
          32,
          'horizontal',
        );
        drawDimensionLine(
          ctx,
          cx + halfWPx,
          topYPx,
          cx + halfWPx,
          floorYPx,
          `H = ${formatLengthM(envelope.heightM, units)}`,
          34,
          'vertical',
        );
      }
    }
  } finally {
    // Restore original scene helpers & WebGL clear state, and immediately re-render live view
    for (const obj of hiddenObjects) {
      obj.visible = true;
    }
    gl.autoClear = prevAutoClear;
    gl.setClearColor(prevClearColor, prevClearAlpha);
    gl.render(scene, liveCamera);
  }

  // Right Engineering Column (x: 1762..2342): Subassembly BOM + Process Metrics + Title Block
  const colX = 1762;
  const colW = 580;

  // 1. Subassembly Legend / Bill of Materials
  const bomY = 58;
  const bomH = 620;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(colX, bomY, colW, bomH);
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 2;
  ctx.strokeRect(colX, bomY, colW, bomH);

  ctx.fillStyle = '#0F172A';
  ctx.fillRect(colX, bomY, colW, 42);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 17px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    lang === 'zh' ? '子装配体与材质明细 (SUBASSEMBLIES)' : 'SUBASSEMBLY SCHEDULE & MATERIALS',
    colX + 16,
    bomY + 21,
  );

  specs.slice(0, 9).forEach((spec, idx) => {
    const rowY = bomY + 56 + idx * 61;
    ctx.fillStyle = spec.colorHex;
    ctx.fillRect(colX + 16, rowY + 4, 18, 18);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.strokeRect(colX + 16, rowY + 4, 18, 18);

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 15px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillText(`${spec.index}. ${t(spec.name, lang)}`, colX + 44, rowY + 13);

    ctx.fillStyle = '#475569';
    ctx.font = '400 13px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    const matStr = t(spec.materialSpec, lang);
    ctx.fillText(matStr.length > 52 ? `${matStr.slice(0, 50)}…` : matStr, colX + 44, rowY + 34);

    if (idx < specs.length - 1) {
      ctx.strokeStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.moveTo(colX + 14, rowY + 52);
      ctx.lineTo(colX + colW - 14, rowY + 52);
      ctx.stroke();
    }
  });

  // 2. Process Parameters, Solved KPIs & Ports Table
  const kpiY = 698;
  const kpiH = 540;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(colX, kpiY, colW, kpiH);
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 2;
  ctx.strokeRect(colX, kpiY, colW, kpiH);

  ctx.fillStyle = '#0369A1';
  ctx.fillRect(colX, kpiY, colW, 42);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 17px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillText(
    lang === 'zh' ? '实时选型指标与端口坐标 (KPIs & PORTS)' : 'DERIVED PROCESS KPIs & LINE PORTS',
    colX + 16,
    kpiY + 21,
  );

  metrics.slice(0, 6).forEach((m, idx) => {
    const ry = kpiY + 62 + idx * 54;
    ctx.fillStyle = '#475569';
    ctx.font = '600 14px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(t(m.label, lang), colX + 16, ry);

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 17px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(
      units === 'imperial' ? m.imperialValue : m.metricValue,
      colX + colW - 16,
      ry,
    );

    ctx.strokeStyle = '#F1F5F9';
    ctx.beginPath();
    ctx.moveTo(colX + 16, ry + 24);
    ctx.lineTo(colX + colW - 16, ry + 24);
    ctx.stroke();
  });

  // Ports summary footer inside KPI box
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 14px monospace';
  ctx.fillText('PORTS CONTRACT (1u = 1.00 m):', colX + 16, kpiY + 398);
  ports.slice(0, 3).forEach((p, idx) => {
    ctx.fillStyle = '#334155';
    ctx.font = '500 13px monospace';
    const posStr = p.position.map((v) => v.toFixed(2)).join(', ');
    ctx.fillText(
      `• ${p.id.toUpperCase()}: [${posStr}] m (${p.media})`,
      colX + 16,
      kpiY + 426 + idx * 26,
    );
  });

  // 3. ISO/ANSI Engineering Title Block
  const tbY = 1258;
  const tbH = 374;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(colX, tbY, colW, tbH);
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(colX, tbY, colW, tbH);

  ctx.fillStyle = '#0F172A';
  ctx.fillRect(colX, tbY, colW, 56);
  ctx.fillStyle = '#38BDF8';
  ctx.font = '800 20px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillText('PROCESS-SIMULATOR // CAD SHEET', colX + 18, tbY + 28);

  const tbRows: Array<[string, string]> = [
    [lang === 'zh' ? '设备名称 EQUIPMENT' : 'EQUIPMENT', equipmentTitle],
    [lang === 'zh' ? '型号编码 DWG NO.' : 'DWG / MODEL', `${equipmentCode} (REV 3.0)`],
    [
      lang === 'zh' ? '外廓包络 ENVELOPE' : 'ENVELOPE (L×W×H)',
      formatEnvelopeM(envelope.lengthM, envelope.widthM, envelope.heightM, units),
    ],
    [
      lang === 'zh' ? '物流方向 / 选型' : 'FLOW / SOLVER',
      `${flowDirection === 'L2R' ? 'L → R (+X)' : 'R → L (-X)'} · ${solverSummary}`,
    ],
    [
      lang === 'zh' ? '基准比例 / 单位' : 'SCALE / UNITS',
      `1 unit = 1.00 m · ${units === 'imperial' ? 'IMPERIAL (in/ft)' : 'METRIC (mm/m)'}`,
    ],
    [
      lang === 'zh' ? '出图时间 DATE' : 'GENERATED UTC',
      new Date().toISOString().replace('T', ' ').slice(0, 19) + 'Z',
    ],
  ];

  tbRows.forEach(([k, v], idx) => {
    const ry = tbY + 80 + idx * 42;
    ctx.fillStyle = '#64748B';
    ctx.font = '700 12px monospace';
    ctx.fillText(k, colX + 18, ry);

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 15px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillText(v.length > 40 ? `${v.slice(0, 38)}…` : v, colX + 185, ry);

    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(colX, ry + 20);
    ctx.lineTo(colX + colW, ry + 20);
    ctx.stroke();
  });

  ctx.fillStyle = '#64748B';
  ctx.font = '400 11px monospace';
  const cleanUrl = shareUrl.length > 68 ? `${shareUrl.slice(0, 66)}…` : shareUrl;
  ctx.fillText(`SNAPSHOT: ${cleanUrl}`, colX + 18, tbY + tbH - 18);

  const dataUrl = sheet.toDataURL('image/png');

  // Trigger automatic file download
  const link = document.createElement('a');
  const safeSlug = equipmentCode.toLowerCase().replace(/[^a-z0-9-]+/g, '-');
  link.download = `process-simulator-${safeSlug}-${flowDirection.toLowerCase()}-4view.png`;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  return dataUrl;
}
