import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { FlowSign } from '../core/types';
import { CAD_PALETTE, EDGE_THRESHOLD, RENDER_ORDER } from './materials';
import { TechnicalMesh } from './TechnicalMesh';
import { createHmiFaceplateTexture } from './cadGeometry';

export interface LevelingLegAssembly3DProps {
  x: number;
  z: number;
  topY: number;
  legRadius?: number;
  footRadius?: number;
  specId: string;
  selected?: boolean;
  onSelect?: (specId: string) => void;
}

/**
 * Grounded sanitary leveling foot assembly: pad bottom sits strictly at y = 0.000
 * and meets topY cleanly with zero floating gap (Playbook Law #1).
 */
export const LevelingLegAssembly3D: React.FC<LevelingLegAssembly3DProps> = ({
  x,
  z,
  topY,
  legRadius = 0.026,
  footRadius = 0.056,
  specId,
  selected = false,
  onSelect,
}) => {
  const footH = 0.032;
  const spindleH = Math.min(0.11, Math.max(0.03, topY * 0.14));
  const tubeH = Math.max(0.04, topY - footH - spindleH);

  const geoms = useMemo(
    () => ({
      pad: new THREE.CylinderGeometry(footRadius * 0.85, footRadius, footH, 16),
      spindle: new THREE.CylinderGeometry(legRadius * 0.56, legRadius * 0.56, spindleH, 12),
      tube: new THREE.CylinderGeometry(legRadius, legRadius, tubeH, 16),
      cap: new THREE.CylinderGeometry(legRadius * 1.38, legRadius * 1.38, 0.024, 16),
    }),
    [footRadius, legRadius, footH, spindleH, tubeH],
  );

  useEffect(() => {
    return () => {
      Object.values(geoms).forEach((g) => g.dispose());
    };
  }, [geoms]);

  const handleSelect = onSelect ? () => onSelect(specId) : undefined;

  return (
    <group position={[x, 0, z]}>
      <TechnicalMesh
        geometry={geoms.pad}
        color={CAD_PALETTE.frameBaseDark}
        position={[0, footH / 2, 0]}
        edgeThreshold={EDGE_THRESHOLD.CURVED}
        selected={selected}
        onSelect={handleSelect}
      />
      <TechnicalMesh
        geometry={geoms.spindle}
        color={CAD_PALETTE.hmiSlate}
        position={[0, footH + spindleH / 2, 0]}
        edges={false}
        selected={selected}
        onSelect={handleSelect}
      />
      <TechnicalMesh
        geometry={geoms.tube}
        color={CAD_PALETTE.stainlessPolished}
        position={[0, footH + spindleH + tubeH / 2, 0]}
        edgeThreshold={EDGE_THRESHOLD.CURVED}
        selected={selected}
        onSelect={handleSelect}
      />
      <TechnicalMesh
        geometry={geoms.cap}
        color={CAD_PALETTE.frameBaseDark}
        position={[0, topY - 0.012, 0]}
        edges={false}
        selected={selected}
        onSelect={handleSelect}
      />
    </group>
  );
};

export interface AndonStackLight3DProps {
  position: [number, number, number];
  warningsCount: number;
  specId: string;
  selected?: boolean;
  onSelect?: (specId: string) => void;
}

/**
 * 3-tier industrial Andon stack beacon wired directly to derived warning count.
 */
export const AndonStackLight3D: React.FC<AndonStackLight3DProps> = ({
  position,
  warningsCount,
  specId,
  selected = false,
  onSelect,
}) => {
  const geoms = useMemo(
    () => ({
      pole: new THREE.CylinderGeometry(0.014, 0.016, 0.34, 12),
      base: new THREE.CylinderGeometry(0.042, 0.046, 0.036, 14),
      seg: new THREE.CylinderGeometry(0.036, 0.036, 0.055, 16),
      cap: new THREE.CylinderGeometry(0.038, 0.038, 0.022, 16),
    }),
    [],
  );

  useEffect(() => {
    return () => {
      Object.values(geoms).forEach((g) => g.dispose());
    };
  }, [geoms]);

  const hasWarn = warningsCount > 0;
  const handleSelect = onSelect ? () => onSelect(specId) : undefined;

  return (
    <group position={position}>
      <TechnicalMesh
        geometry={geoms.base}
        color={CAD_PALETTE.hmiSlate}
        position={[0, 0.018, 0]}
        edges={false}
        selected={selected}
        onSelect={handleSelect}
      />
      <TechnicalMesh
        geometry={geoms.pole}
        color={CAD_PALETTE.stainlessPolished}
        position={[0, 0.17, 0]}
        edges={false}
        selected={selected}
        onSelect={handleSelect}
      />
      {/* Green / Amber / Red tiers */}
      <TechnicalMesh
        geometry={geoms.seg}
        color={hasWarn ? '#64748B' : '#10B981'}
        position={[0, 0.36, 0]}
        edges={false}
        selected={selected}
        onSelect={handleSelect}
      />
      <TechnicalMesh
        geometry={geoms.seg}
        color={hasWarn ? '#F59E0B' : '#94A3B8'}
        position={[0, 0.42, 0]}
        edges={false}
        selected={selected}
        onSelect={handleSelect}
      />
      <TechnicalMesh
        geometry={geoms.seg}
        color={warningsCount >= 2 ? '#DC2626' : '#64748B'}
        position={[0, 0.48, 0]}
        edges={false}
        selected={selected}
        onSelect={handleSelect}
      />
      <TechnicalMesh
        geometry={geoms.cap}
        color={CAD_PALETTE.hmiSlate}
        position={[0, 0.518, 0]}
        edges={false}
        selected={selected}
        onSelect={handleSelect}
      />
    </group>
  );
};

export interface HmiSwingConsole3DProps {
  position: [number, number, number];
  rotationY?: number;
  title: string;
  metricLine: string;
  accentHex?: string;
  specId: string;
  selected?: boolean;
  onSelect?: (specId: string) => void;
}

/**
 * Reusable industrial touchscreen HMI console with 0 KB procedural CanvasTexture readout.
 * Always disposes generated CanvasTexture and geometries on unmount/update.
 */
export const HmiSwingConsole3D: React.FC<HmiSwingConsole3DProps> = ({
  position,
  rotationY = 0,
  title,
  metricLine,
  accentHex = '#38BDF8',
  specId,
  selected = false,
  onSelect,
}) => {
  const screenTex = useMemo(
    () => createHmiFaceplateTexture(title, metricLine, accentHex),
    [title, metricLine, accentHex],
  );

  const geoms = useMemo(
    () => ({
      arm: new THREE.BoxGeometry(0.055, 0.055, 0.24),
      bezel: new THREE.BoxGeometry(0.38, 0.27, 0.05),
      screen: new THREE.PlaneGeometry(0.33, 0.215),
    }),
    [],
  );

  useEffect(() => {
    return () => {
      screenTex.dispose();
    };
  }, [screenTex]);

  useEffect(() => {
    return () => {
      Object.values(geoms).forEach((g) => g.dispose());
    };
  }, [geoms]);

  const handleSelect = onSelect ? () => onSelect(specId) : undefined;

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <TechnicalMesh
        geometry={geoms.arm}
        color={CAD_PALETTE.stainlessPolished}
        position={[0, 0, -0.14]}
        selected={selected}
        onSelect={handleSelect}
      />
      <TechnicalMesh
        geometry={geoms.bezel}
        color={CAD_PALETTE.hmiSlate}
        position={[0, 0, 0]}
        selected={selected}
        onSelect={handleSelect}
      />
      <mesh
        geometry={geoms.screen}
        position={[0, 0, 0.026]}
        renderOrder={RENDER_ORDER.OPAQUE_EDGES}
        onClick={(e) => {
          if (!onSelect) return;
          e.stopPropagation();
          onSelect(specId);
        }}
      >
        <meshBasicMaterial map={screenTex} toneMapped={false} />
      </mesh>
    </group>
  );
};

export interface ConveyorBedSection3DProps {
  uStart: number;
  uEnd: number;
  flowSign: FlowSign;
  deckY?: number;
  beltWidth: number;
  beltColor?: string;
  specId: string;
  selected?: boolean;
  onSelect?: (specId: string) => void;
}

/**
 * Reusable sanitary conveyor bed section spanning uStart..uEnd with side rails, end rollers,
 * and grounded leveling leg pairs reaching y = 0.000.
 */
export const ConveyorBedSection3D: React.FC<ConveyorBedSection3DProps> = ({
  uStart,
  uEnd,
  flowSign,
  deckY = 0.9,
  beltWidth,
  beltColor = CAD_PALETTE.beltFoodBlue,
  specId,
  selected = false,
  onSelect,
}) => {
  const len = Math.max(0.24, Math.abs(uEnd - uStart));
  const uMid = (uStart + uEnd) * 0.5;
  const xMid = uMid * flowSign;
  const beltThick = 0.036;
  const railH = 0.09;
  const railW = 0.026;
  const railOffsetZ = beltWidth / 2 + railW / 2 + 0.004;
  const rollerR = 0.044;
  const legTopY = deckY - beltThick - 0.01;
  const legInset = Math.min(0.18, len * 0.22);

  const geoms = useMemo(
    () => ({
      belt: new THREE.BoxGeometry(len, beltThick, beltWidth),
      rail: new THREE.BoxGeometry(len, railH, railW),
      roller: new THREE.CylinderGeometry(rollerR, rollerR, beltWidth + 0.01, 18),
    }),
    [len, beltThick, beltWidth, railH, railW, rollerR],
  );

  useEffect(() => {
    return () => {
      Object.values(geoms).forEach((g) => g.dispose());
    };
  }, [geoms]);

  const handleSelect = onSelect ? () => onSelect(specId) : undefined;

  return (
    <group>
      <TechnicalMesh
        geometry={geoms.belt}
        color={beltColor}
        position={[xMid, deckY - beltThick / 2, 0]}
        selected={selected}
        onSelect={handleSelect}
      />
      <TechnicalMesh
        geometry={geoms.rail}
        color={CAD_PALETTE.stainlessPolished}
        position={[xMid, deckY - railH / 2 + 0.01, -railOffsetZ]}
        selected={selected}
        onSelect={handleSelect}
      />
      <TechnicalMesh
        geometry={geoms.rail}
        color={CAD_PALETTE.stainlessPolished}
        position={[xMid, deckY - railH / 2 + 0.01, railOffsetZ]}
        selected={selected}
        onSelect={handleSelect}
      />
      <TechnicalMesh
        geometry={geoms.roller}
        color={CAD_PALETTE.hmiSlate}
        position={[uStart * flowSign, deckY - rollerR, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        edgeThreshold={EDGE_THRESHOLD.CURVED}
        selected={selected}
        onSelect={handleSelect}
      />
      <TechnicalMesh
        geometry={geoms.roller}
        color={CAD_PALETTE.hmiSlate}
        position={[uEnd * flowSign, deckY - rollerR, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        edgeThreshold={EDGE_THRESHOLD.CURVED}
        selected={selected}
        onSelect={handleSelect}
      />
      <LevelingLegAssembly3D
        x={(uStart + legInset) * flowSign}
        z={-railOffsetZ}
        topY={legTopY}
        specId={specId}
        selected={selected}
        onSelect={onSelect}
      />
      <LevelingLegAssembly3D
        x={(uStart + legInset) * flowSign}
        z={railOffsetZ}
        topY={legTopY}
        specId={specId}
        selected={selected}
        onSelect={onSelect}
      />
      <LevelingLegAssembly3D
        x={(uEnd - legInset) * flowSign}
        z={-railOffsetZ}
        topY={legTopY}
        specId={specId}
        selected={selected}
        onSelect={onSelect}
      />
      <LevelingLegAssembly3D
        x={(uEnd - legInset) * flowSign}
        z={railOffsetZ}
        topY={legTopY}
        specId={specId}
        selected={selected}
        onSelect={onSelect}
      />
    </group>
  );
};
