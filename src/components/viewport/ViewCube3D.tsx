import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { Hud, OrthographicCamera } from '@react-three/drei';
import type { ThreeEvent } from '@react-three/fiber';
import type { CornerViewId, FaceViewId } from '../../core/types';
import { VIEW_PRESET_MAP } from '../../core/views';
import { t } from '../../core/i18n';
import { useSimulatorStore } from '../../core/store';
import { viewportBridge } from '../../core/cameraBus';
import { createViewCubeFaceTexture } from '../../primitives3d/cadGeometry';

/**
 * Three.js BoxGeometry material indices map strictly to:
 * 0: +X (right), 1: -X (left), 2: +Y (top), 3: -Y (bottom), 4: +Z (front), 5: -Z (back)
 */
const BOX_FACE_IDS: readonly FaceViewId[] = ['right', 'left', 'top', 'bottom', 'front', 'back'];

const CORNER_SPHERES: ReadonlyArray<{
  id: CornerViewId;
  pos: [number, number, number];
}> = [
  { id: 'iso_f_r_t', pos: [0.5, 0.5, 0.5] },
  { id: 'iso_f_l_t', pos: [-0.5, 0.5, 0.5] },
  { id: 'iso_b_r_t', pos: [0.5, 0.5, -0.5] },
  { id: 'iso_b_l_t', pos: [-0.5, 0.5, -0.5] },
  { id: 'iso_f_r_b', pos: [0.5, -0.5, 0.5] },
  { id: 'iso_f_l_b', pos: [-0.5, -0.5, 0.5] },
  { id: 'iso_b_r_b', pos: [0.5, -0.5, -0.5] },
  { id: 'iso_b_l_b', pos: [-0.5, -0.5, -0.5] },
];

const VIEWCUBE_SCALE_PX = 52;

const ViewCubeSceneContent: React.FC = () => {
  const { size } = useThree();
  const lang = useSimulatorStore((s) => s.lang);
  const activeView = useSimulatorStore((s) => s.activeView);
  const snapToView = useSimulatorStore((s) => s.snapToView);

  const cubeGroupRef = useRef<THREE.Group | null>(null);
  const [hoveredFace, setHoveredFace] = useState<FaceViewId | null>(null);
  const [hoveredCorner, setHoveredCorner] = useState<CornerViewId | null>(null);

  // Sync orientation every frame to main camera quaternion via viewportBridge
  useEffect(() => {
    const invQ = new THREE.Quaternion();
    return viewportBridge.subscribeOrientation((camQuat) => {
      const grp = cubeGroupRef.current;
      if (!grp) return;
      invQ.copy(camQuat).invert();
      grp.quaternion.copy(invQ);
    });
  }, []);

  // Build shared geometries once and dispose on unmount
  const geoms = useMemo(() => {
    const boxGeom = new THREE.BoxGeometry(1, 1, 1);
    const boxEdges = new THREE.EdgesGeometry(boxGeom, 20);
    const cornerSphere = new THREE.SphereGeometry(0.145, 24, 24);
    const axisShaft = new THREE.CylinderGeometry(0.018, 0.018, 0.36, 12);
    const axisCone = new THREE.ConeGeometry(0.044, 0.1, 14);
    const originBall = new THREE.SphereGeometry(0.032, 14, 14);
    return { boxGeom, boxEdges, cornerSphere, axisShaft, axisCone, originBall };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(geoms).forEach((g) => g.dispose());
    };
  }, [geoms]);

  // Build crisp 256×256 procedural CanvasTextures for each face (rebuilt cleanly on lang change)
  const faceTextures = useMemo(() => {
    return BOX_FACE_IDS.map((faceId) => {
      const label = t(VIEW_PRESET_MAP[faceId].shortLabel, lang);
      const active = activeView === faceId;
      const hovered = hoveredFace === faceId;
      const bg = active ? '#E0F2FE' : hovered ? '#BAE6FD' : '#F8FAFC';
      const border = active || hovered ? '#0284C7' : '#94A3B8';
      const text = active ? '#0369A1' : '#1E293B';
      return createViewCubeFaceTexture(label, bg, text, border);
    });
  }, [lang, activeView, hoveredFace]);

  useEffect(() => {
    return () => {
      faceTextures.forEach((tex) => tex.dispose());
    };
  }, [faceTextures]);

  // Pointer cursor feedback when hovering faces or spherical vertices
  useEffect(() => {
    document.body.style.cursor = hoveredFace || hoveredCorner ? 'pointer' : '';
    return () => {
      document.body.style.cursor = '';
    };
  }, [hoveredFace, hoveredCorner]);

  // Top-right HUD placement matching the companion pill anchored below
  const posX = size.width / 2 - 74;
  const posY = size.height / 2 - 72;

  const handleFaceMove = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    const faceIdx = Math.floor((e.faceIndex ?? 0) / 2);
    const faceId = BOX_FACE_IDS[faceIdx];
    if (faceId && faceId !== hoveredFace) {
      setHoveredFace(faceId);
    }
    if (hoveredCorner) setHoveredCorner(null);
  };

  const handleFaceOut = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHoveredFace(null);
  };

  const handleFaceClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const faceIdx = Math.floor((e.faceIndex ?? 0) / 2);
    const faceId = BOX_FACE_IDS[faceIdx];
    if (faceId) {
      snapToView(faceId);
    }
  };

  return (
    <>
      <OrthographicCamera makeDefault position={[0, 0, 200]} />
      <ambientLight intensity={0.95} />
      <directionalLight position={[120, 180, 140]} intensity={1.1} color="#FFFFFF" />
      <directionalLight position={[-100, -80, 90]} intensity={0.45} color="#E0F2FE" />

      <group position={[posX, posY, 0]} scale={[VIEWCUBE_SCALE_PX, VIEWCUBE_SCALE_PX, VIEWCUBE_SCALE_PX]}>
        <group ref={cubeGroupRef}>
          {/* 6 Orthographic Cube Faces */}
          <mesh
            geometry={geoms.boxGeom}
            onPointerMove={handleFaceMove}
            onPointerOut={handleFaceOut}
            onClick={handleFaceClick}
          >
            {faceTextures.map((tex, idx) => (
              <meshStandardMaterial
                key={BOX_FACE_IDS[idx]}
                attach={`material-${idx}`}
                map={tex}
                roughness={0.55}
                metalness={0.05}
              />
            ))}
          </mesh>

          {/* Crisp CAD cube edges */}
          <lineSegments geometry={geoms.boxEdges}>
            <lineBasicMaterial color="#334155" />
          </lineSegments>

          {/* 8 True 3D Solid Spherical Corner Vertices (always round spheres from every orbit angle!) */}
          {CORNER_SPHERES.map(({ id, pos }) => {
            const isActive = activeView === id;
            const isHovered = hoveredCorner === id;
            const color = isActive ? '#0284C7' : isHovered ? '#38BDF8' : '#F59E0B';
            const sphereScale = isActive || isHovered ? 1.22 : 1.0;

            return (
              <mesh
                key={id}
                geometry={geoms.cornerSphere}
                position={pos}
                scale={[sphereScale, sphereScale, sphereScale]}
                onPointerOver={(e) => {
                  e.stopPropagation();
                  setHoveredCorner(id);
                  setHoveredFace(null);
                }}
                onPointerOut={(e) => {
                  e.stopPropagation();
                  setHoveredCorner((prev) => (prev === id ? null : prev));
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  snapToView(id);
                }}
              >
                <meshStandardMaterial
                  color={color}
                  roughness={0.28}
                  metalness={0.14}
                  emissive={isActive ? '#0284C7' : isHovered ? '#0EA5E9' : '#000000'}
                  emissiveIntensity={isActive || isHovered ? 0.22 : 0}
                />
              </mesh>
            );
          })}

          {/* Subtle X / Y / Z Axis Triad */}
          <group position={[-0.64, -0.64, -0.64]}>
            <mesh geometry={geoms.originBall}>
              <meshStandardMaterial color="#475569" roughness={0.5} />
            </mesh>

            {/* +X (Red) */}
            <group rotation={[0, 0, -Math.PI / 2]}>
              <mesh geometry={geoms.axisShaft} position={[0, 0.18, 0]}>
                <meshStandardMaterial color="#EF4444" roughness={0.4} />
              </mesh>
              <mesh geometry={geoms.axisCone} position={[0, 0.39, 0]}>
                <meshStandardMaterial color="#EF4444" roughness={0.4} />
              </mesh>
            </group>

            {/* +Y (Green) */}
            <group>
              <mesh geometry={geoms.axisShaft} position={[0, 0.18, 0]}>
                <meshStandardMaterial color="#10B981" roughness={0.4} />
              </mesh>
              <mesh geometry={geoms.axisCone} position={[0, 0.39, 0]}>
                <meshStandardMaterial color="#10B981" roughness={0.4} />
              </mesh>
            </group>

            {/* +Z (Blue) */}
            <group rotation={[Math.PI / 2, 0, 0]}>
              <mesh geometry={geoms.axisShaft} position={[0, 0.18, 0]}>
                <meshStandardMaterial color="#3B82F6" roughness={0.4} />
              </mesh>
              <mesh geometry={geoms.axisCone} position={[0, 0.39, 0]}>
                <meshStandardMaterial color="#3B82F6" roughness={0.4} />
              </mesh>
            </group>
          </group>
        </group>
      </group>
    </>
  );
};

/**
 * True WebGL 3D ViewCube rendered inside Drei <Hud> portal overlay
 * on the SINGLE global WebGL context (Guardrail #10).
 * Automatically excluded from offscreen 4-View Sheet PNG exports.
 */
export const ViewCube3D: React.FC = () => {
  return (
    <Hud renderPriority={1}>
      <ViewCubeSceneContent />
    </Hud>
  );
};
