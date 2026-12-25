import * as THREE from 'three';
import type { FlowSign } from '../core/types';

/**
 * Generates a crisp 256x256 procedural CAD ViewCube face CanvasTexture
 * (0 KB external assets per Guardrail #11).
 */
export function createViewCubeFaceTexture(
  label: string,
  bgHex = '#F1F5F9',
  textHex = '#0F172A',
  borderHex = '#94A3B8',
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, size, size);

    // Subtle brushed gradient top-to-bottom
    const grad = ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, 'rgba(255,255,255,0.45)');
    grad.addColorStop(1, 'rgba(148,163,184,0.12)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Outer border & subtle inner chamfer frame
    ctx.strokeStyle = borderHex;
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, size - 8, size - 8);

    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 3;
    ctx.strokeRect(16, 16, size - 32, size - 32);

    // Centered bold CAD label
    ctx.fillStyle = textHex;
    const isCjk = /[\u4e00-\u9fff]/.test(label);
    ctx.font = isCjk
      ? '800 84px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif'
      : '800 52px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, size / 2, size / 2 + 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a crisp procedural industrial HMI touchscreen graphic CanvasTexture.
 */
export function createHmiFaceplateTexture(
  title: string,
  metricLine: string,
  accentHex = '#38BDF8',
): THREE.CanvasTexture {
  const w = 320;
  const h = 210;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Dark industrial HMI screen background
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, w, h);

    // Header bar
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(0, 0, w, 36);
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 34, w, 3);

    // Status LED dot
    ctx.fillStyle = '#10B981';
    ctx.beginPath();
    ctx.arc(20, 18, 6, 0, Math.PI * 2);
    ctx.fill();

    // Title text
    ctx.fillStyle = '#E2E8F0';
    ctx.font = '700 15px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 36, 18);

    // Primary KPI readout card
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(16, 52, w - 32, 62);
    ctx.strokeStyle = 'rgba(56,189,248,0.45)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(16, 52, w - 32, 62);

    ctx.fillStyle = accentHex;
    ctx.font = '800 26px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(metricLine, w / 2, 84);

    // Mini process trendline chart
    ctx.fillStyle = '#172033';
    ctx.fillRect(16, 128, w - 32, 64);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    for (let gy = 144; gy < 192; gy += 16) {
      ctx.beginPath();
      ctx.moveTo(16, gy);
      ctx.lineTo(w - 16, gy);
      ctx.stroke();
    }
    ctx.strokeStyle = '#10B981';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    const pts = [0.62, 0.56, 0.44, 0.48, 0.36, 0.41, 0.3, 0.35, 0.28, 0.32];
    pts.forEach((p, idx) => {
      const px = 22 + (idx / (pts.length - 1)) * (w - 44);
      const py = 132 + p * 54;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Builds a smooth, continuous double-sided 3D ribbon strip along (u_i * flowSign, y_i)
 * spanning z in [-widthZ / 2, +widthZ / 2]. Eliminates disconnected floating film planes.
 */
export function createFilmRibbonGeometry(
  points: ReadonlyArray<readonly [number, number]>,
  widthZ: number,
  flowSign: FlowSign,
): THREE.BufferGeometry {
  const n = points.length;
  const halfW = widthZ / 2;
  const positions = new Float32Array((n - 1) * 6 * 3);
  let ptr = 0;

  for (let i = 0; i < n - 1; i++) {
    const [u0, y0] = points[i];
    const [u1, y1] = points[i + 1];
    const x0 = u0 * flowSign;
    const x1 = u1 * flowSign;

    // Quad vertices spanning -halfW to +halfW
    // p0 = (x0, y0, -halfW), p1 = (x0, y0, +halfW), p2 = (x1, y1, +halfW), p3 = (x1, y1, -halfW)
    positions[ptr++] = x0;
    positions[ptr++] = y0;
    positions[ptr++] = -halfW;

    positions[ptr++] = x0;
    positions[ptr++] = y0;
    positions[ptr++] = halfW;

    positions[ptr++] = x1;
    positions[ptr++] = y1;
    positions[ptr++] = halfW;

    positions[ptr++] = x0;
    positions[ptr++] = y0;
    positions[ptr++] = -halfW;

    positions[ptr++] = x1;
    positions[ptr++] = y1;
    positions[ptr++] = halfW;

    positions[ptr++] = x1;
    positions[ptr++] = y1;
    positions[ptr++] = -halfW;
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.computeVertexNormals();
  return geom;
}

/**
 * Generates an arc sample list around a roller centered at (cu, cy) with radius r.
 * Angles are in radians in the (u, y) plane measured from +u CCW.
 */
export function sampleArcPoints(
  cu: number,
  cy: number,
  r: number,
  startRad: number,
  endRad: number,
  segments = 8,
): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = 0; i <= segments; i++) {
    const a = startRad + ((endRad - startRad) * i) / segments;
    out.push([cu + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return out;
}

/**
 * Guardrail #4: Solid thick-walled annular sector using LatheGeometry (phiStart, phiLength)
 * PLUS exact solid radial cross-section Cap Meshes at both cut faces (zero ClippingPlane).
 */
export function buildSolidAnnularCutaway(
  rIn: number,
  rOut: number,
  y0: number,
  y1: number,
  phiStart: number,
  phiLength: number,
  radialSegments = 52,
): { bodyGeom: THREE.BufferGeometry; capGeom: THREE.BufferGeometry | null } {
  const profile = [
    new THREE.Vector2(rIn, y0),
    new THREE.Vector2(rOut, y0),
    new THREE.Vector2(rOut, y1),
    new THREE.Vector2(rIn, y1),
    new THREE.Vector2(rIn, y0),
  ];

  const bodyGeom = new THREE.LatheGeometry(profile, radialSegments, phiStart, phiLength);

  if (phiLength >= Math.PI * 2 - 0.005) {
    return { bodyGeom, capGeom: null };
  }

  const phiA = phiStart;
  const phiB = phiStart + phiLength;

  const pt = (r: number, y: number, phi: number): [number, number, number] => [
    r * Math.sin(phi),
    y,
    r * Math.cos(phi),
  ];

  const a0 = pt(rIn, y0, phiA);
  const a1 = pt(rOut, y0, phiA);
  const a2 = pt(rOut, y1, phiA);
  const a3 = pt(rIn, y1, phiA);

  const b0 = pt(rIn, y0, phiB);
  const b1 = pt(rOut, y0, phiB);
  const b2 = pt(rOut, y1, phiB);
  const b3 = pt(rIn, y1, phiB);

  const positions = new Float32Array([
    ...a0, ...a1, ...a2,
    ...a0, ...a2, ...a3,
    ...b0, ...b2, ...b1,
    ...b0, ...b3, ...b2,
  ]);

  const capGeom = new THREE.BufferGeometry();
  capGeom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  capGeom.computeVertexNormals();

  return { bodyGeom, capGeom };
}

/**
 * Guardrail #4: Solid thick-walled conical frustum cutaway (e.g. hopper / CIP cone bottom)
 * using LatheGeometry (phiStart, phiLength) + exact radial cross-section Cap Meshes.
 */
export function buildConicalFrustumCutaway(
  rBottomIn: number,
  rBottomOut: number,
  rTopIn: number,
  rTopOut: number,
  y0: number,
  y1: number,
  phiStart: number,
  phiLength: number,
  radialSegments = 48,
): { bodyGeom: THREE.BufferGeometry; capGeom: THREE.BufferGeometry | null } {
  const safeBottomIn = Math.max(0.002, rBottomIn);
  const safeBottomOut = Math.max(safeBottomIn + 0.002, rBottomOut);
  const safeTopIn = Math.max(0.002, rTopIn);
  const safeTopOut = Math.max(safeTopIn + 0.002, rTopOut);

  const profile = [
    new THREE.Vector2(safeBottomIn, y0),
    new THREE.Vector2(safeBottomOut, y0),
    new THREE.Vector2(safeTopOut, y1),
    new THREE.Vector2(safeTopIn, y1),
    new THREE.Vector2(safeBottomIn, y0),
  ];

  const bodyGeom = new THREE.LatheGeometry(profile, radialSegments, phiStart, phiLength);

  if (phiLength >= Math.PI * 2 - 0.005) {
    return { bodyGeom, capGeom: null };
  }

  const phiA = phiStart;
  const phiB = phiStart + phiLength;
  const pt = (r: number, y: number, phi: number): [number, number, number] => [
    r * Math.sin(phi),
    y,
    r * Math.cos(phi),
  ];

  const a0 = pt(safeBottomIn, y0, phiA);
  const a1 = pt(safeBottomOut, y0, phiA);
  const a2 = pt(safeTopOut, y1, phiA);
  const a3 = pt(safeTopIn, y1, phiA);

  const b0 = pt(safeBottomIn, y0, phiB);
  const b1 = pt(safeBottomOut, y0, phiB);
  const b2 = pt(safeTopOut, y1, phiB);
  const b3 = pt(safeTopIn, y1, phiB);

  const positions = new Float32Array([
    ...a0, ...a1, ...a2,
    ...a0, ...a2, ...a3,
    ...b0, ...b2, ...b1,
    ...b0, ...b3, ...b2,
  ]);

  const capGeom = new THREE.BufferGeometry();
  capGeom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  capGeom.computeVertexNormals();

  return { bodyGeom, capGeom };
}

/**
 * Hemispherical membrane dome built with LatheGeometry so its (r*sin(phi), y, r*cos(phi))
 * azimuth matches buildSolidAnnularCutaway with zero rotation offset and seats flush at y = 0.
 */
export function buildDomeLathe(
  radius: number,
  phiStart: number,
  phiLength: number,
  radialSegments = 48,
  latSegments = 18,
): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= latSegments; i++) {
    const theta = (Math.PI * 0.5) * (1 - i / latSegments);
    pts.push(
      new THREE.Vector2(Math.max(0.002, radius * Math.sin(theta)), radius * Math.cos(theta)),
    );
  }
  return new THREE.LatheGeometry(pts, radialSegments, phiStart, phiLength);
}

/**
 * Helper to create a structural beam connecting two 3D points (no floating stubs!).
 */
export function buildStrutTransform(
  a: [number, number, number],
  b: [number, number, number],
): { position: [number, number, number]; quaternion: THREE.Quaternion; length: number } {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const mid = va.clone().add(vb).multiplyScalar(0.5);
  const dir = vb.clone().sub(va);
  const length = dir.length();
  const q = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.normalize(),
  );
  return { position: [mid.x, mid.y, mid.z], quaternion: q, length };
}

/**
 * Builds a smooth tubular pipe geometry passing through 3D waypoints.
 */
export function buildCurvedPipeGeometry(
  points: ReadonlyArray<readonly [number, number, number]>,
  radius: number,
  tubularSegments = 28,
  radialSegments = 12,
): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  return new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
}
