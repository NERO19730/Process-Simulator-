import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { ThreeEvent } from '@react-three/fiber';
import {
  CAD_PALETTE,
  EDGE_THRESHOLD,
  RENDER_ORDER,
  getOpaqueMaterialProps,
  getTranslucentMaterialProps,
} from './materials';

export interface TechnicalMeshProps {
  geometry: THREE.BufferGeometry;
  color: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
  opacity?: number;
  renderOrder?: number;
  edges?: boolean;
  edgeThreshold?: number;
  edgeColor?: string;
  selected?: boolean;
  doubleSided?: boolean;
  castShadow?: boolean;
  receiveShadow?: boolean;
  onSelect?: () => void;
  meshRef?: React.Ref<THREE.Mesh>;
}

/**
 * Unified CAD Technical Illustration Mesh with restrained EdgesGeometry outline
 * and strict transparent depthWrite=false + renderOrder sorting (Guardrail #5).
 * Note: Negative scale values are strictly prohibited (Guardrail #3).
 */
export const TechnicalMesh: React.FC<TechnicalMeshProps> = ({
  geometry,
  color,
  position,
  rotation,
  scale,
  opacity = 1,
  renderOrder,
  edges = true,
  edgeThreshold = EDGE_THRESHOLD.BOX,
  edgeColor,
  selected = false,
  doubleSided = false,
  castShadow = false,
  receiveShadow = false,
  onSelect,
  meshRef,
}) => {
  const isTranslucent = opacity < 0.995;
  const isHidden = opacity <= 0.01;

  const edgesGeometry = useMemo(() => {
    if (!edges) return null;
    return new THREE.EdgesGeometry(geometry, edgeThreshold);
  }, [geometry, edges, edgeThreshold]);

  useEffect(() => {
    return () => {
      edgesGeometry?.dispose();
    };
  }, [edgesGeometry]);

  if (isHidden) {
    return null;
  }

  const effectiveRenderOrder =
    renderOrder ?? (isTranslucent ? RENDER_ORDER.SAFETY_GUARD : RENDER_ORDER.OPAQUE);

  const resolvedEdgeColor =
    edgeColor ??
    (selected
      ? '#0284C7'
      : isTranslucent
        ? CAD_PALETTE.edgeTranslucent
        : CAD_PALETTE.edgeDark);

  const handleClick = onSelect
    ? (e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        onSelect();
      }
    : undefined;

  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh
        ref={meshRef}
        geometry={geometry}
        renderOrder={effectiveRenderOrder}
        castShadow={castShadow && !isTranslucent}
        receiveShadow={receiveShadow && !isTranslucent}
        onClick={handleClick}
      >
        {isTranslucent ? (
          <meshStandardMaterial {...getTranslucentMaterialProps(color, opacity)} />
        ) : (
          <meshStandardMaterial
            {...getOpaqueMaterialProps(color, selected)}
            side={doubleSided ? THREE.DoubleSide : THREE.FrontSide}
          />
        )}
      </mesh>
      {edgesGeometry && (
        <lineSegments
          geometry={edgesGeometry}
          renderOrder={effectiveRenderOrder + 1}
        >
          <lineBasicMaterial
            color={resolvedEdgeColor}
            transparent={isTranslucent}
            opacity={isTranslucent ? Math.min(0.85, opacity * 1.45 + 0.12) : 0.78}
            depthWrite={false}
          />
        </lineSegments>
      )}
    </group>
  );
};
