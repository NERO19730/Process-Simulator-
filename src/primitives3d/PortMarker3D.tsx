import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { Html } from '@react-three/drei';
import type { EquipmentPort, Language } from '../core/types';
import { t } from '../core/i18n';
import { formatCoord3M } from '../core/units';
import { useSimulatorStore } from '../core/store';
import { RENDER_ORDER } from './materials';

export interface PortMarker3DProps {
  port: EquipmentPort;
  lang: Language;
  visible: boolean;
}

export const PortMarker3D: React.FC<PortMarker3DProps> = ({ port, lang, visible }) => {
  const units = useSimulatorStore((s) => s.units);

  const { ringGeom, coneGeom } = useMemo(() => {
    return {
      ringGeom: new THREE.TorusGeometry(0.085, 0.014, 10, 24),
      coneGeom: new THREE.ConeGeometry(0.042, 0.11, 14),
    };
  }, []);

  useEffect(() => {
    return () => {
      ringGeom.dispose();
      coneGeom.dispose();
    };
  }, [ringGeom, coneGeom]);

  const quaternion = useMemo(() => {
    const dir = new THREE.Vector3(...port.direction).normalize();
    // For inlet ports, flow enters inward (-direction); for outlet/utility, flow exits outward (+direction)
    const flowVec = port.type === 'inlet' ? dir.clone().negate() : dir;
    const q = new THREE.Quaternion();
    q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), flowVec);
    return q;
  }, [port.direction, port.type]);

  if (!visible) return null;

  const color =
    port.type === 'inlet'
      ? '#0284C7'
      : port.type === 'outlet'
        ? '#059669'
        : '#D97706';

  return (
    <group position={port.position}>
      <group quaternion={quaternion}>
        <mesh
          geometry={ringGeom}
          rotation={[Math.PI / 2, 0, 0]}
          renderOrder={RENDER_ORDER.PORT_OVERLAY}
        >
          <meshStandardMaterial color={color} roughness={0.35} metalness={0.15} />
        </mesh>
        <mesh
          geometry={coneGeom}
          position={[0, 0.09, 0]}
          renderOrder={RENDER_ORDER.PORT_OVERLAY}
        >
          <meshStandardMaterial color={color} roughness={0.35} metalness={0.15} />
        </mesh>
      </group>
      <Html position={[0, 0.19, 0]} center zIndexRange={[6, 0]} style={{ pointerEvents: 'none' }}>
        <div className="rounded border border-slate-300/90 bg-slate-900/85 px-1.5 py-0.5 text-[10px] font-mono text-slate-100 shadow-sm whitespace-nowrap">
          <span
            className="mr-1 inline-block h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: color }}
          />
          {t(port.label, lang)} {formatCoord3M(port.position, units)}
        </div>
      </Html>
    </group>
  );
};
