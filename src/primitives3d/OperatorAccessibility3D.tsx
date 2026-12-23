import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { EDGE_THRESHOLD, RENDER_ORDER } from './materials';
import { TechnicalMesh } from './TechnicalMesh';

export interface OperatorPoseHandles {
  root: React.RefObject<THREE.Group | null>;
  head: React.RefObject<THREE.Group | null>;
  torso: React.RefObject<THREE.Group | null>;
  armL: React.RefObject<THREE.Group | null>;
  forearmL: React.RefObject<THREE.Group | null>;
  armR: React.RefObject<THREE.Group | null>;
  forearmR: React.RefObject<THREE.Group | null>;
  legL: React.RefObject<THREE.Group | null>;
  legR: React.RefObject<THREE.Group | null>;
}

export interface OperatorMannequin3DProps {
  handles?: OperatorPoseHandles;
  position?: [number, number, number];
  rotationY?: number;
  serviceMode?: boolean;
  visible?: boolean;
  onSelect?: () => void;
}

/**
 * 1.75 m Architectural CAD Technical-Illustration Ergonomic Operator Figure
 * (50th-percentile industrial operator: eye level 1.63 m, standing elbow 1.05 m).
 * Local +Z is forward (direction of helmet visor & boots).
 * Rotation sign convention: negative limb rotation.x swings arm/leg FORWARD (+Z).
 */
export const OperatorMannequin3D: React.FC<OperatorMannequin3DProps> = ({
  handles,
  position = [0, 0, 0],
  rotationY = Math.PI,
  serviceMode = false,
  visible = true,
  onSelect,
}) => {
  const geoms = useMemo(() => {
    return {
      pelvis: new THREE.CylinderGeometry(0.135, 0.125, 0.15, 16),
      torso: new THREE.CylinderGeometry(0.165, 0.135, 0.45, 18),
      vestBand: new THREE.CylinderGeometry(0.169, 0.155, 0.14, 18),
      neck: new THREE.CylinderGeometry(0.045, 0.052, 0.08, 12),
      head: new THREE.SphereGeometry(0.098, 18, 16),
      helmetDome: new THREE.SphereGeometry(0.11, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
      helmetVisor: new THREE.BoxGeometry(0.15, 0.014, 0.075),
      shoulderJoint: new THREE.SphereGeometry(0.052, 14, 12),
      upperArm: new THREE.CylinderGeometry(0.045, 0.039, 0.27, 14),
      elbowJoint: new THREE.SphereGeometry(0.039, 12, 10),
      forearm: new THREE.CylinderGeometry(0.038, 0.032, 0.25, 14),
      hand: new THREE.SphereGeometry(0.036, 12, 10),
      thigh: new THREE.CylinderGeometry(0.058, 0.047, 0.43, 14),
      shin: new THREE.CylinderGeometry(0.046, 0.037, 0.41, 14),
      boot: new THREE.BoxGeometry(0.092, 0.06, 0.21),
    };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(geoms).forEach((g) => g.dispose());
    };
  }, [geoms]);

  if (!visible) return null;

  const jacketColor = '#475569';
  const trouserColor = '#334155';
  const accentColor = serviceMode ? '#F59E0B' : '#0284C7';
  const skinMannequin = '#E2E8F0';

  return (
    <group
      ref={handles?.root}
      position={position}
      rotation={[0, rotationY, 0]}
      userData={{ excludeFromExport: true, isOperatorMannequin: true }}
    >
      {/* Pelvis */}
      <TechnicalMesh
        geometry={geoms.pelvis}
        color={trouserColor}
        position={[0, 0.91, 0]}
        scale={[1.06, 1, 0.72]}
        edgeThreshold={EDGE_THRESHOLD.CURVED}
        onSelect={onSelect}
      />

      {/* Articulated Torso + Head + Arms */}
      <group ref={handles?.torso} position={[0, 0.98, 0]}>
        <TechnicalMesh
          geometry={geoms.torso}
          color={jacketColor}
          position={[0, 0.22, 0]}
          scale={[1.08, 1, 0.68]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
          onSelect={onSelect}
        />
        <TechnicalMesh
          geometry={geoms.vestBand}
          color={accentColor}
          position={[0, 0.24, 0]}
          scale={[1.08, 1, 0.69]}
          edges={false}
          onSelect={onSelect}
        />
        <TechnicalMesh
          geometry={geoms.neck}
          color={skinMannequin}
          position={[0, 0.47, 0]}
          edges={false}
        />

        {/* Head + Industrial Hard-Hat (visor points local +Z) */}
        <group ref={handles?.head} position={[0, 0.58, 0]}>
          <TechnicalMesh
            geometry={geoms.head}
            color={skinMannequin}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
            onSelect={onSelect}
          />
          <TechnicalMesh
            geometry={geoms.helmetDome}
            color={accentColor}
            position={[0, 0.018, 0]}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
            onSelect={onSelect}
          />
          <TechnicalMesh
            geometry={geoms.helmetVisor}
            color={accentColor}
            position={[0, 0.025, 0.095]}
            rotation={[0.12, 0, 0]}
          />
        </group>

        {/* Left Arm (+X in local coords when facing +Z) */}
        <group ref={handles?.armL} position={[0.215, 0.4, 0]}>
          <TechnicalMesh
            geometry={geoms.shoulderJoint}
            color={jacketColor}
            edges={false}
          />
          <TechnicalMesh
            geometry={geoms.upperArm}
            color={jacketColor}
            position={[0, -0.135, 0]}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
          />
          <group ref={handles?.forearmL} position={[0, -0.27, 0]}>
            <TechnicalMesh geometry={geoms.elbowJoint} color={jacketColor} edges={false} />
            <TechnicalMesh
              geometry={geoms.forearm}
              color={jacketColor}
              position={[0, -0.125, 0]}
              edgeThreshold={EDGE_THRESHOLD.CURVED}
            />
            <TechnicalMesh
              geometry={geoms.hand}
              color={accentColor}
              position={[0, -0.26, 0]}
              edges={false}
            />
          </group>
        </group>

        {/* Right Arm (-X in local coords when facing +Z) */}
        <group ref={handles?.armR} position={[-0.215, 0.4, 0]}>
          <TechnicalMesh
            geometry={geoms.shoulderJoint}
            color={jacketColor}
            edges={false}
          />
          <TechnicalMesh
            geometry={geoms.upperArm}
            color={jacketColor}
            position={[0, -0.135, 0]}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
          />
          <group ref={handles?.forearmR} position={[0, -0.27, 0]}>
            <TechnicalMesh geometry={geoms.elbowJoint} color={jacketColor} edges={false} />
            <TechnicalMesh
              geometry={geoms.forearm}
              color={jacketColor}
              position={[0, -0.125, 0]}
              edgeThreshold={EDGE_THRESHOLD.CURVED}
            />
            <TechnicalMesh
              geometry={geoms.hand}
              color={accentColor}
              position={[0, -0.26, 0]}
              edges={false}
            />
          </group>
        </group>
      </group>

      {/* Left Leg (+X) */}
      <group ref={handles?.legL} position={[0.095, 0.89, 0]}>
        <TechnicalMesh
          geometry={geoms.thigh}
          color={trouserColor}
          position={[0, -0.215, 0]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
        />
        <TechnicalMesh
          geometry={geoms.shin}
          color={trouserColor}
          position={[0, -0.635, 0]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
        />
        <TechnicalMesh
          geometry={geoms.boot}
          color="#1E293B"
          position={[0, -0.86, 0.04]}
        />
      </group>

      {/* Right Leg (-X) */}
      <group ref={handles?.legR} position={[-0.095, 0.89, 0]}>
        <TechnicalMesh
          geometry={geoms.thigh}
          color={trouserColor}
          position={[0, -0.215, 0]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
        />
        <TechnicalMesh
          geometry={geoms.shin}
          color={trouserColor}
          position={[0, -0.635, 0]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
        />
        <TechnicalMesh
          geometry={geoms.boot}
          color="#1E293B"
          position={[0, -0.86, 0.04]}
        />
      </group>
    </group>
  );
};

export type AccessZoneTone = 'operator' | 'maintenance' | 'changeover';

export interface AccessibilityZoneFloor3DProps {
  center: [number, number];
  size: [number, number];
  code: string;
  title: string;
  subtitle: string;
  tone?: AccessZoneTone;
  facing?: 'front' | 'rear';
  emphasized?: boolean;
  visible?: boolean;
  onSelect?: () => void;
}

const TONE_PALETTE: Record<
  AccessZoneTone,
  { border: string; fillRgba: string; badgeBg: string; text: string }
> = {
  operator: {
    border: '#0284C7',
    fillRgba: 'rgba(14, 165, 233, 0.11)',
    badgeBg: '#0284C7',
    text: '#0C4A6E',
  },
  changeover: {
    border: '#0D9488',
    fillRgba: 'rgba(20, 184, 166, 0.12)',
    badgeBg: '#0F766E',
    text: '#134E4A',
  },
  maintenance: {
    border: '#D97706',
    fillRgba: 'rgba(245, 158, 11, 0.13)',
    badgeBg: '#D97706',
    text: '#78350F',
  },
};

function createFloorZoneTexture(
  widthM: number,
  depthM: number,
  code: string,
  title: string,
  subtitle: string,
  tone: AccessZoneTone,
  emphasized: boolean,
): THREE.CanvasTexture {
  const pxPerM = 320;
  const w = Math.max(360, Math.min(1600, Math.round(widthM * pxPerM)));
  const h = Math.max(240, Math.min(1200, Math.round(depthM * pxPerM)));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const pal = TONE_PALETTE[tone];

  if (ctx) {
    ctx.clearRect(0, 0, w, h);

    // Subtle blueprint floor tint
    ctx.fillStyle = pal.fillRgba;
    ctx.fillRect(8, 8, w - 16, h - 16);

    // Diagonal safety hatch stripes along perimeter for maintenance zones
    if (tone === 'maintenance') {
      ctx.save();
      ctx.strokeStyle = 'rgba(217, 119, 6, 0.15)';
      ctx.lineWidth = 12;
      for (let x = -h; x < w + h; x += 52) {
        ctx.beginPath();
        ctx.moveTo(x, 10);
        ctx.lineTo(x + h, h - 10);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Dashed architectural boundary rectangle
    ctx.save();
    ctx.strokeStyle = pal.border;
    ctx.lineWidth = emphasized ? 7 : 5;
    ctx.setLineDash([22, 14]);
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.restore();

    // Solid corner L-brackets
    ctx.strokeStyle = pal.border;
    ctx.lineWidth = 7;
    const c = 32;
    const corners: Array<[number, number, number, number]> = [
      [10, 10, 1, 1],
      [w - 10, 10, -1, 1],
      [10, h - 10, 1, -1],
      [w - 10, h - 10, -1, -1],
    ];
    for (const [cx, cy, sx, sy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx + sx * c, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + sy * c);
      ctx.stroke();
    }

    // Blueprint label plaque positioned near outer aisle edge so doors/legs never cover it
    const padX = 24;
    const pillH = 32;
    const labelY = h > 250 ? h - 76 : h * 0.5 - 14;

    ctx.font = '800 19px ui-monospace, SFMono-Regular, Menlo, monospace';
    const codeW = ctx.measureText(code).width + 22;
    ctx.fillStyle = pal.badgeBg;
    ctx.fillRect(padX, labelY - pillH / 2, codeW, pillH);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(code, padX + codeW / 2, labelY + 1);

    // Zone title (clamped cleanly to inner width so zero letters clip)
    const titleX = padX + codeW + 12;
    const maxTitleW = Math.max(80, w - titleX - 24);
    ctx.fillStyle = pal.text;
    ctx.font = '800 22px -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(title, titleX, labelY + 1, maxTitleW);

    // Dimension / clearance subtitle
    const maxSubW = Math.max(100, w - padX * 2);
    ctx.fillStyle = pal.text;
    ctx.font = '700 18px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(subtitle, padX, labelY + 32, maxSubW);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Floor-projected architectural CAD accessibility & keep-out zone footprint (y = 0.003 m).
 * Zero floating DOM clutter; excluded automatically from 4-View machine drafting export.
 */
export const AccessibilityZoneFloor3D: React.FC<AccessibilityZoneFloor3DProps> = ({
  center,
  size,
  code,
  title,
  subtitle,
  tone = 'operator',
  facing = 'front',
  emphasized = false,
  visible = true,
  onSelect,
}) => {
  const planeGeom = useMemo(() => new THREE.PlaneGeometry(size[0], size[1]), [size[0], size[1]]);
  const texture = useMemo(
    () => createFloorZoneTexture(size[0], size[1], code, title, subtitle, tone, emphasized),
    [size[0], size[1], code, title, subtitle, tone, emphasized],
  );

  useEffect(() => {
    return () => {
      planeGeom.dispose();
    };
  }, [planeGeom]);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  if (!visible) return null;

  return (
    <mesh
      geometry={planeGeom}
      position={[center[0], 0.003, center[1]]}
      rotation={[-Math.PI / 2, 0, facing === 'rear' ? Math.PI : 0]}
      renderOrder={RENDER_ORDER.OPAQUE + 1}
      userData={{ isClearanceZone: true }}
      onClick={
        onSelect
          ? (e) => {
              e.stopPropagation();
              onSelect();
            }
          : undefined
      }
    >
      <meshBasicMaterial
        map={texture}
        transparent
        opacity={emphasized ? 0.96 : 0.84}
        depthWrite={false}
        polygonOffset
        polygonOffsetFactor={-1}
      />
    </mesh>
  );
};
