import * as THREE from 'three';
import type {
  BoundingEnvelope,
  EquipmentPort,
  FlowDirection,
  HygienicProfile,
  Language,
  MetricCardData,
  ProjectMeta,
  ServiceEnvelope2D,
  SoftWarning,
  SubassemblySpec,
  UnitSystem,
  UtilityEstimateItem,
} from '../../core/types';
import { VIEW_PRESET_MAP } from '../../core/views';
import { formatCoord3M, formatEnvelopeM, formatLengthM } from '../../core/units';
import { HYGIENIC_PROFILES } from '../../core/hygienicProfiles';
import { t } from '../../core/i18n';

export interface FourViewSheetContext {
  gl: THREE.WebGLRenderer;
  scene: THREE.Scene;
  liveCamera: THREE.Camera;
  equipmentCode: string;
  equipmentTitle: string;
  hygienicProfile: HygienicProfile;
  flowDirection: FlowDirection;
  solverSummary: string;
  lang: Language;
  units: UnitSystem;
  envelope: BoundingEnvelope;
  serviceEnvelope: ServiceEnvelope2D;
  specs: readonly SubassemblySpec[];
  metrics: readonly MetricCardData[];
  utilities: readonly UtilityEstimateItem[];
  warnings: readonly SoftWarning[];
  ports: readonly EquipmentPort[];
  includeClearanceZones: boolean;
  projectMeta: ProjectMeta;
  shareUrl: string;
}

export interface SlideCaptureContext {
  gl: THREE.WebGLRenderer;
  scene: THREE.Scene;
  liveCamera: THREE.Camera;
  equipmentCode: string;
  background: 'white' | 'transparent' | 'studio';
  includeOverlays: boolean;
}

const SHEET_W = 2400;
const SHEET_H = 1700;

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const hasCjk = /[\u3000-\u9fff\uff00-\uffef]/.test(text);
  const tokens: string[] = hasCjk
    ? Array.from(text.matchAll(/[\u3000-\u9fff\uff00-\uffef]|[^\s\u3000-\u9fff\uff00-\uffef]+|\s+/g), (m) => m[0])
    : text.split(/(\s+)/).filter((t) => t.length > 0);

  const trimWithEllipsis = (str: string): string => {
    let trimmed = str.trimEnd();
    while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
      trimmed = trimmed.slice(0, -1).trimEnd();
    }
    return `${trimmed}…`;
  };

  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (!current && /^\s+$/.test(token)) continue;
    const candidate = `${current}${token}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (lines.length === maxLines - 1) {
        current = trimWithEllipsis(current || token);
        lines.push(current);
        return lines;
      }
      if (current.trimEnd()) {
        lines.push(current.trimEnd());
      }
      current = /^\s+$/.test(token) ? '' : token;
    }
  }

  if (current.trimEnd() && lines.length < maxLines) {
    lines.push(current.trimEnd());
  }
  return lines;
}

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
    ctx.beginPath();
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1.2;
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1, dy + Math.sign(offsetPx) * 8);
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2, dy + Math.sign(offsetPx) * 8);
    ctx.stroke();

    ctx.strokeStyle = '#0284C7';
    ctx.fillStyle = '#0284C7';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x1, dy);
    ctx.lineTo(x2, dy);
    ctx.stroke();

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
    ctx.beginPath();
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1.2;
    ctx.moveTo(x1, y1);
    ctx.lineTo(dx + Math.sign(offsetPx) * 8, y1);
    ctx.moveTo(x2, y2);
    ctx.lineTo(dx + Math.sign(offsetPx) * 8, y2);
    ctx.stroke();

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
 * to an offscreen 2D <canvas> with engineering dimension callouts, BOM legend, advisories,
 * line tie-in ports, and editable Title Block.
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
    hygienicProfile,
    flowDirection,
    solverSummary,
    lang,
    units,
    envelope,
    serviceEnvelope,
    specs,
    metrics,
    warnings,
    ports,
    includeClearanceZones,
    projectMeta,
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

  // Hide helper grids/mannequins; hide clearance floor zones only when toggle is off
  const hiddenObjects: THREE.Object3D[] = [];
  scene.traverse((obj) => {
    const shouldHide =
      Boolean(obj.userData?.excludeFromExport) ||
      (!includeClearanceZones && Boolean(obj.userData?.isClearanceZone));
    if (shouldHide && obj.visible) {
      obj.visible = false;
      hiddenObjects.push(obj);
    }
  });

  const prevClearColor = new THREE.Color();
  gl.getClearColor(prevClearColor);
  const prevClearAlpha = gl.getClearAlpha();
  const prevAutoClear = gl.autoClear;
  const prevSceneBg = scene.background;

  const bufW = gl.domElement.width;
  const bufH = gl.domElement.height;
  const bufAspect = bufW / Math.max(1, bufH);

  const topSpanX = includeClearanceZones ? serviceEnvelope.lengthM : envelope.lengthM;
  const topSpanY = includeClearanceZones ? serviceEnvelope.widthM : envelope.widthM;
  const topCenterX = includeClearanceZones ? (serviceEnvelope.minX + serviceEnvelope.maxX) / 2 : 0;
  const topCenterZ = includeClearanceZones ? (serviceEnvelope.minZ + serviceEnvelope.maxZ) / 2 : 0;

  const cells = [
    {
      id: 'top' as const,
      title: lang === 'zh'
        ? includeClearanceZones
          ? '1. 俯视图 TOP PLAN (含检修通道)'
          : '1. 俯视图 TOP PLAN (ORTHO)'
        : includeClearanceZones
          ? '1. TOP PLAN VIEW (WITH CLEARANCES)'
          : '1. TOP PLAN VIEW (ORTHO)',
      x: 58,
      y: 58,
      w: 830,
      h: 760,
      spanX: topSpanX,
      spanY: topSpanY,
      target: new THREE.Vector3(topCenterX, envelope.centerY, topCenterZ),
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
      target: new THREE.Vector3(0, envelope.centerY, 0),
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
      target: new THREE.Vector3(0, envelope.centerY, 0),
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
      target: new THREE.Vector3(0, envelope.centerY, 0),
    },
  ];

  const dist = Math.max(4, Math.max(envelope.boundingRadiusM, envelope.cameraBoundingRadiusM) * 3.2);

  try {
    gl.autoClear = true;
    scene.background = new THREE.Color('#FFFFFF');
    gl.setClearColor('#FFFFFF', 1);

    for (const cell of cells) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(cell.x, cell.y, cell.w, cell.h);
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 2;
      ctx.strokeRect(cell.x, cell.y, cell.w, cell.h);

      const padTop = 44;
      const padBottom = 68;
      const padSide = 68;
      const drawX = cell.x + padSide;
      const drawY = cell.y + padTop;
      const drawW = cell.w - padSide * 2;
      const drawH = cell.h - padTop - padBottom;
      const drawAspect = drawW / drawH;

      const margin = 1.24;
      let halfH = Math.max((cell.spanY * margin) / 2, (cell.spanX * margin) / (2 * drawAspect));
      halfH = Math.max(0.8, halfH);
      const halfWForDraw = halfH * drawAspect;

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
        cell.target.x + preset.direction[0] * dist,
        cell.target.y + preset.direction[1] * dist,
        cell.target.z + preset.direction[2] * dist,
      );
      orthoCam.lookAt(cell.target);
      orthoCam.updateProjectionMatrix();
      orthoCam.updateMatrixWorld(true);

      gl.clear(true, true, true);
      gl.render(scene, orthoCam);
      ctx.drawImage(gl.domElement, sx, sy, sw, sh, drawX, drawY, drawW, drawH);

      ctx.fillStyle = '#0F172A';
      ctx.font = '700 18px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(cell.title, cell.x + 18, cell.y + 14);

      const pxPerMeter = drawW / (halfWForDraw * 2);
      const cx = drawX + drawW / 2;
      const cy = drawY + drawH / 2;

      if (cell.id === 'top') {
        if (includeClearanceZones) {
          // Dashed amber bounding rectangle for total service/aisle footprint
          const sLeft = cx + (serviceEnvelope.minX - topCenterX) * pxPerMeter;
          const sRight = cx + (serviceEnvelope.maxX - topCenterX) * pxPerMeter;
          const sTop = cy + (serviceEnvelope.minZ - topCenterZ) * pxPerMeter;
          const sBot = cy + (serviceEnvelope.maxZ - topCenterZ) * pxPerMeter;
          ctx.save();
          ctx.setLineDash([8, 6]);
          ctx.strokeStyle = '#D97706';
          ctx.lineWidth = 1.8;
          ctx.strokeRect(sLeft, sTop, sRight - sLeft, sBot - sTop);
          ctx.restore();

          drawDimensionLine(
            ctx,
            sLeft,
            sBot,
            sRight,
            sBot,
            `${lang === 'zh' ? '总长' : 'SVC L'} = ${formatLengthM(serviceEnvelope.lengthM, units)}`,
            34,
            'horizontal',
          );
          drawDimensionLine(
            ctx,
            sRight,
            sTop,
            sRight,
            sBot,
            `${lang === 'zh' ? '总宽' : 'SVC W'} = ${formatLengthM(serviceEnvelope.widthM, units)}`,
            34,
            'vertical',
          );
        } else {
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
        }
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
    for (const obj of hiddenObjects) {
      obj.visible = true;
    }
    scene.background = prevSceneBg;
    gl.autoClear = prevAutoClear;
    gl.setClearColor(prevClearColor, prevClearAlpha);
    gl.render(scene, liveCamera);
  }

  // Right Engineering Column (x: 1762..2342)
  const colX = 1762;
  const colW = 580;

  // 1. Subassembly Legend / Bill of Materials (wrapped up to 2 lines, no aggressive 50-char slice)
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

  const visibleSpecs = specs.slice(0, 9);
  const rowStep = Math.floor((bomH - 54) / Math.max(1, visibleSpecs.length));
  visibleSpecs.forEach((spec, idx) => {
    const rowY = bomY + 48 + idx * rowStep;
    ctx.fillStyle = spec.colorHex;
    ctx.fillRect(colX + 16, rowY + 6, 16, 16);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.strokeRect(colX + 16, rowY + 6, 16, 16);

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 14px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillText(`${spec.index}. ${t(spec.name, lang)}`, colX + 42, rowY + 13);

    ctx.fillStyle = '#475569';
    ctx.font = '400 12px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    const matLines = wrapTextLines(ctx, t(spec.materialSpec, lang), colW - 60, 2);
    matLines.forEach((line, lIdx) => {
      ctx.fillText(line, colX + 42, rowY + 31 + lIdx * 15);
    });

    if (idx < visibleSpecs.length - 1) {
      ctx.strokeStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.moveTo(colX + 14, rowY + rowStep - 4);
      ctx.lineTo(colX + colW - 14, rowY + rowStep - 4);
      ctx.stroke();
    }
  });

  // 2. Process Parameters, Solved KPIs, Active Advisories & Tie-In Ports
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
    lang === 'zh' ? '关键指标、警示与接口 (KPIs & PORTS)' : 'PROCESS KPIs, ADVISORIES & PORTS',
    colX + 16,
    kpiY + 21,
  );

  metrics.slice(0, 6).forEach((m, idx) => {
    const ry = kpiY + 62 + idx * 46;
    ctx.fillStyle = '#475569';
    ctx.font = '600 13.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(t(m.label, lang), colX + 16, ry);

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 16px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(
      units === 'imperial' ? m.imperialValue : m.metricValue,
      colX + colW - 16,
      ry,
    );

    ctx.strokeStyle = '#F1F5F9';
    ctx.beginPath();
    ctx.moveTo(colX + 16, ry + 21);
    ctx.lineTo(colX + colW - 16, ry + 21);
    ctx.stroke();
  });

  // Active advisories banner so clamped/risk warnings never disappear silently on exported sheets
  const advY = kpiY + 332;
  ctx.textAlign = 'left';
  if (warnings.length > 0) {
    ctx.fillStyle = '#FFFBEB';
    ctx.fillRect(colX + 12, advY, colW - 24, 72);
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(colX + 12, advY, colW - 24, 72);
    ctx.fillStyle = '#92400E';
    ctx.font = '700 12px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillText(
      `⚠ ${warnings.length} ${lang === 'zh' ? '项工程提示 ACTIVE ADVISORIES:' : 'ACTIVE ADVISORIES:'}`,
      colX + 20,
      advY + 17,
    );
    ctx.font = '500 11.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    warnings.slice(0, 2).forEach((w, idx) => {
      const text = `• ${t(w.title, lang)}`;
      const clipped = text.length > 68 ? `${text.slice(0, 66)}…` : text;
      ctx.fillText(clipped, colX + 20, advY + 37 + idx * 17);
    });
  } else {
    ctx.fillStyle = '#ECFDF5';
    ctx.fillRect(colX + 12, advY + 12, colW - 24, 34);
    ctx.strokeStyle = '#10B981';
    ctx.lineWidth = 1;
    ctx.strokeRect(colX + 12, advY + 12, colW - 24, 34);
    ctx.fillStyle = '#065F46';
    ctx.font = '700 12.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillText(
      lang === 'zh'
        ? '✓ 全部指标处于推荐工艺区间（无警告）'
        : '✓ Within nominal design envelope (0 advisories)',
      colX + 22,
      advY + 29,
    );
  }

  // Humanized, unit-aware Line Tie-In Ports footer
  const portsY = kpiY + 422;
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 13.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillText(
    lang === 'zh' ? '产线对接端口 (LINE TIE-IN PORTS):' : 'LINE TIE-IN PORTS:',
    colX + 16,
    portsY,
  );
  ports.slice(0, 3).forEach((p, idx) => {
    ctx.fillStyle = '#334155';
    ctx.font = '500 12px monospace';
    const mediaText = p.mediaLabel ? t(p.mediaLabel, lang) : p.media;
    ctx.fillText(
      `• ${t(p.label, lang)}: ${formatCoord3M(p.position, units)}`,
      colX + 16,
      portsY + 24 + idx * 30,
    );
    ctx.fillStyle = '#64748B';
    ctx.font = '400 11px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillText(mediaText, colX + 28, portsY + 38 + idx * 30);
  });

  // 3. ISO/ANSI Engineering Title Block with Editable Project Metadata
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
  const bannerText = projectMeta.projectName
    ? projectMeta.projectName.toUpperCase()
    : 'PROCESS-SIMULATOR // CONCEPT SHEET';
  ctx.fillText(bannerText.slice(0, 38), colX + 18, tbY + 28);

  const profDef = HYGIENIC_PROFILES[hygienicProfile];
  const tbRows: Array<[string, string]> = [
    [lang === 'zh' ? '设备名称 EQUIPMENT' : 'EQUIPMENT', equipmentTitle],
    [
      lang === 'zh' ? '位号/型号 TAG / MODEL' : 'TAG / MODEL',
      projectMeta.equipmentTag ? `${projectMeta.equipmentTag} · ${equipmentCode}` : `${equipmentCode} (REV 3.0)`,
    ],
    [
      lang === 'zh' ? '卫生等级 HYGIENIC' : 'ENVIRONMENT',
      t(profDef.label, lang),
    ],
    [
      lang === 'zh' ? '物理外廓 / 总占地' : 'MACHINE / SERVICE',
      `${formatEnvelopeM(envelope.lengthM, envelope.widthM, envelope.heightM, units)} · Svc ${formatLengthM(serviceEnvelope.lengthM, units)}×${formatLengthM(serviceEnvelope.widthM, units)}`,
    ],
    [
      lang === 'zh' ? '物流方向 / 选型' : 'FLOW / SOLVER',
      `${flowDirection === 'L2R' ? 'L → R' : 'R → L'} · ${solverSummary}`,
    ],
    [
      lang === 'zh' ? '编制 / 日期' : 'BY / DATE (UTC)',
      `${projectMeta.preparedBy || '—'} · ${new Date().toISOString().replace('T', ' ').slice(0, 16)}Z`,
    ],
  ];

  tbRows.forEach(([k, v], idx) => {
    const ry = tbY + 80 + idx * 42;
    ctx.fillStyle = '#64748B';
    ctx.font = '700 11.5px monospace';
    ctx.fillText(k, colX + 18, ry);

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 13.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillText(v.length > 48 ? `${v.slice(0, 46)}…` : v, colX + 178, ry);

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
  const link = document.createElement('a');
  const safeSlug = (projectMeta.equipmentTag || equipmentCode).toLowerCase().replace(/[^a-z0-9-]+/g, '-');
  link.download = `process-simulator-${safeSlug}-${flowDirection.toLowerCase()}-4view.png`;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  return dataUrl;
}

/**
 * Captures the user's current live 3D camera angle as a clean PNG for PowerPoint slides.
 * Reuses the single WebGLRenderer synchronously with preserveDrawingBuffer: false (Guardrail #10).
 */
export async function captureCurrentSlidePng(params: SlideCaptureContext): Promise<string> {
  const { gl, scene, liveCamera, equipmentCode, background, includeOverlays } = params;

  const hiddenObjects: THREE.Object3D[] = [];
  scene.traverse((obj) => {
    const shouldHide =
      Boolean(obj.userData?.excludeFromExport) ||
      (!includeOverlays && Boolean(obj.userData?.isClearanceZone));
    if (shouldHide && obj.visible) {
      obj.visible = false;
      hiddenObjects.push(obj);
    }
  });

  const prevClearColor = new THREE.Color();
  gl.getClearColor(prevClearColor);
  const prevClearAlpha = gl.getClearAlpha();
  const prevAutoClear = gl.autoClear;
  const prevSceneBg = scene.background;

  const bufW = Math.max(1, gl.domElement.width);
  const bufH = Math.max(1, gl.domElement.height);
  const out = document.createElement('canvas');
  out.width = bufW;
  out.height = bufH;
  const ctx = out.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to acquire 2D canvas context for Slide Capture.');
  }

  try {
    gl.autoClear = true;
    if (background === 'transparent') {
      scene.background = null;
      gl.setClearColor('#000000', 0);
    } else if (background === 'white') {
      scene.background = new THREE.Color('#FFFFFF');
      gl.setClearColor('#FFFFFF', 1);
    } else {
      scene.background = new THREE.Color('#F4F7FA');
      gl.setClearColor('#F4F7FA', 1);
    }

    gl.clear(true, true, true);
    gl.render(scene, liveCamera);
    ctx.clearRect(0, 0, bufW, bufH);
    ctx.drawImage(gl.domElement, 0, 0, bufW, bufH);
  } finally {
    for (const obj of hiddenObjects) {
      obj.visible = true;
    }
    scene.background = prevSceneBg;
    gl.autoClear = prevAutoClear;
    gl.setClearColor(prevClearColor, prevClearAlpha);
    gl.render(scene, liveCamera);
  }

  const dataUrl = out.toDataURL('image/png');
  const link = document.createElement('a');
  const safeSlug = equipmentCode.toLowerCase().replace(/[^a-z0-9-]+/g, '-');
  link.download = `process-simulator-${safeSlug}-slide-${background}.png`;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  return dataUrl;
}
