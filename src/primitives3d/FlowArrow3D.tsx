import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { FlowSign } from '../core/types';
import { RENDER_ORDER } from './materials';

export interface FlowArrow3DProps {
  position: [number, number, number];
  /** Explicit +1 (L2R) or -1 (R2L) flowSign — NEVER uses negative scale (Guardrail #3) */
  flowSign: FlowSign;
  color?: string;
  length?: number;
}

export const FlowArrow3D: React.FC<FlowArrow3DProps> = ({
  position,
  flowSign,
  color = '#0284C7',
  length = 0.36,
}) => {
  const shaftLength = Math.max(0.12, length * 0.65);
  const headLength = Math.max(0.08, length * 0.35);

  const { shaftGeom, headGeom } = useMemo(() => {
    return {
      shaftGeom: new THREE.CylinderGeometry(0.018, 0.018, shaftLength, 12),
      headGeom: new THREE.ConeGeometry(0.048, headLength, 14),
    };
  }, [shaftLength, headLength]);

  useEffect(() => {
    return () => {
      shaftGeom.dispose();
      headGeom.dispose();
    };
  }, [shaftGeom, headGeom]);

  // Cone points along +Y by default; rotate around Z by -pi/2 for +X (L2R) or +pi/2 for -X (R2L)
  const rotZ = flowSign === 1 ? -Math.PI / 2 : Math.PI / 2;

  return (
    <group position={position} rotation={[0, 0, rotZ]}>
      <mesh
        geometry={shaftGeom}
        position={[0, -headLength * 0.4, 0]}
        renderOrder={RENDER_ORDER.PORT_OVERLAY}
      >
        <meshStandardMaterial color={color} roughness={0.4} metalness={0.1} />
      </mesh>
      <mesh
        geometry={headGeom}
        position={[0, shaftLength * 0.5, 0]}
        renderOrder={RENDER_ORDER.PORT_OVERLAY}
      >
        <meshStandardMaterial color={color} roughness={0.4} metalness={0.1} />
      </mesh>
    </group>
  );
};
