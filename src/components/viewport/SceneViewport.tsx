import React, { Suspense, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  Environment,
  Lightformer,
  OrbitControls,
  OrthographicCamera,
  PerspectiveCamera,
} from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import gsap from 'gsap';
import { computeCameraPoseForView, computeDynamicClipPlanes } from '../../core/views';
import { advanceSimClock } from '../../core/simClock';
import { useSimulatorStore } from '../../core/store';
import { viewportBridge } from '../../core/cameraBus';
import { CAD_PALETTE } from '../../primitives3d/materials';
import { exportFourViewEngineeringSheet } from './ExportSheet';
import type {
  BoundingEnvelope,
  EquipmentPort,
  FlowDirection,
  MetricCardData,
  SubassemblySpec,
} from '../../core/types';

export interface ActiveEquipmentDescriptor {
  code: string;
  title: string;
  flowDirection: FlowDirection;
  solverSummary: string;
  envelope: BoundingEnvelope;
  specs: readonly SubassemblySpec[];
  metrics: readonly MetricCardData[];
  ports: readonly EquipmentPort[];
  renderScene: () => React.ReactNode;
}

interface ViewportControllerProps {
  descriptor: ActiveEquipmentDescriptor;
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
}

const ViewportController: React.FC<ViewportControllerProps> = ({ descriptor, controlsRef }) => {
  const { camera, gl, scene, size } = useThree();
  const activeView = useSimulatorStore((s) => s.activeView);
  const viewSnapNonce = useSimulatorStore((s) => s.viewSnapNonce);
  const projection = useSimulatorStore((s) => s.projection);
  const isPlaying = useSimulatorStore((s) => s.isPlaying);
  const playbackSpeed = useSimulatorStore((s) => s.playbackSpeed);
  const lang = useSimulatorStore((s) => s.lang);
  const units = useSimulatorStore((s) => s.units);
  const getShareableUrl = useSimulatorStore((s) => s.getShareableUrl);

  const tweenRef = useRef<gsap.core.Tween | null>(null);

  // Guardrail #6: Dynamic near/far clipping planes based on current bounding sphere radius
  useEffect(() => {
    const { near, far } = computeDynamicClipPlanes(descriptor.envelope.boundingRadiusM);
    camera.near = near;
    camera.far = far;
    camera.updateProjectionMatrix();
  }, [camera, descriptor.envelope.boundingRadiusM, projection]);

  // Smooth GSAP ViewCube camera snap (6 faces + 8 corners) & projection framing
  useEffect(() => {
    const controls = controlsRef.current;
    const pose = computeCameraPoseForView(
      activeView,
      [0, descriptor.envelope.centerY, 0],
      descriptor.envelope.boundingRadiusM,
    );

    tweenRef.current?.kill();

    const animState = {
      px: camera.position.x,
      py: camera.position.y,
      pz: camera.position.z,
      tx: controls ? controls.target.x : 0,
      ty: controls ? controls.target.y : descriptor.envelope.centerY,
      tz: controls ? controls.target.z : 0,
      ux: camera.up.x,
      uy: camera.up.y,
      uz: camera.up.z,
    };

    if (camera instanceof THREE.OrthographicCamera) {
      const targetZoom =
        Math.min(size.width, size.height) / (descriptor.envelope.boundingRadiusM * 2.45);
      camera.zoom = Math.max(45, targetZoom);
      camera.updateProjectionMatrix();
    }

    tweenRef.current = gsap.to(animState, {
      px: pose.position[0],
      py: pose.position[1],
      pz: pose.position[2],
      tx: pose.target[0],
      ty: pose.target[1],
      tz: pose.target[2],
      ux: pose.up[0],
      uy: pose.up[1],
      uz: pose.up[2],
      duration: 0.52,
      ease: 'power3.out',
      onUpdate: () => {
        camera.position.set(animState.px, animState.py, animState.pz);
        camera.up.set(animState.ux, animState.uy, animState.uz).normalize();
        if (controls) {
          controls.target.set(animState.tx, animState.ty, animState.tz);
          controls.update();
        } else {
          camera.lookAt(animState.tx, animState.ty, animState.tz);
        }
      },
    });

    return () => {
      tweenRef.current?.kill();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeView, viewSnapNonce, projection]);

  // Register single-WebGLRenderer offscreen 4-View Sheet export callback (Guardrail #10)
  useEffect(() => {
    viewportBridge.registerExportHandler(() =>
      exportFourViewEngineeringSheet({
        gl,
        scene,
        liveCamera: camera,
        equipmentCode: descriptor.code,
        equipmentTitle: descriptor.title,
        flowDirection: descriptor.flowDirection,
        solverSummary: descriptor.solverSummary,
        lang,
        units,
        envelope: descriptor.envelope,
        specs: descriptor.specs,
        metrics: descriptor.metrics,
        ports: descriptor.ports,
        shareUrl: getShareableUrl(),
      }),
    );

    return () => {
      viewportBridge.registerExportHandler(null);
    };
  }, [gl, scene, camera, descriptor, lang, units, getShareableUrl]);

  // Guardrail #8: Pure simClock update with delta <= 0.05 + ViewCube orientation stream
  useFrame((_, delta) => {
    advanceSimClock(delta, playbackSpeed, isPlaying);
    viewportBridge.emitOrientation(camera.quaternion);
  });

  return null;
};

const CadGroundReference: React.FC<{ radius: number }> = ({ radius }) => {
  const gridSpan = Math.max(10, Math.ceil(radius * 4) * 2);
  return (
    <group userData={{ excludeFromExport: true }}>
      <gridHelper
        args={[gridSpan, gridSpan * 2, '#94A3B8', '#CBD5E1']}
        position={[0, 0.001, 0]}
      />
    </group>
  );
};

class SceneChunkErrorBoundary extends React.Component<
  { resetKey: string; children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: { resetKey: string }) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (this.state.hasError) {
      return null;
    }
    return this.props.children;
  }
}

export interface SceneViewportProps {
  descriptor: ActiveEquipmentDescriptor;
}

/**
 * Globally SINGLE <Canvas> instance (WebGL 2, 0 external HDR CDN requests).
 * Uses procedural <Lightformer> studio softboxes per Guardrail #10 & #11.
 */
export const SceneViewport: React.FC<SceneViewportProps> = ({ descriptor }) => {
  const projection = useSimulatorStore((s) => s.projection);
  const setSelectedSpecId = useSimulatorStore((s) => s.setSelectedSpecId);
  const controlsRef = useRef<OrbitControlsImpl | null>(null);

  const initialPose = computeCameraPoseForView(
    'iso_f_r_t',
    [0, descriptor.envelope.centerY, 0],
    descriptor.envelope.boundingRadiusM,
  );
  const clip = computeDynamicClipPlanes(descriptor.envelope.boundingRadiusM);

  return (
    <div className="relative h-full w-full cad-grid-bg">
      <Canvas
        dpr={[1, 2]}
        gl={{
          antialias: true,
          alpha: false,
          powerPreference: 'high-performance',
          preserveDrawingBuffer: false, // Guardrail #10: kept false for live performance
        }}
        onPointerMissed={() => setSelectedSpecId(null)}
      >
        <color attach="background" args={[CAD_PALETTE.canvasBg]} />

        {projection === 'perspective' ? (
          <PerspectiveCamera
            makeDefault
            fov={38}
            near={clip.near}
            far={clip.far}
            position={initialPose.position}
          />
        ) : (
          <OrthographicCamera
            makeDefault
            zoom={120}
            near={clip.near}
            far={clip.far}
            position={initialPose.position}
          />
        )}

        {/* Procedural Studio Lighting — 0 external HDR network requests (Guardrail #11) */}
        <ambientLight intensity={0.78} />
        <directionalLight position={[6, 10, 7]} intensity={1.15} color="#FFFFFF" />
        <directionalLight position={[-6, 5, -5]} intensity={0.52} color="#E0F2FE" />
        <directionalLight position={[0, -4, 4]} intensity={0.22} color="#F8FAFC" />

        <Environment resolution={128}>
          <Lightformer
            form="rect"
            intensity={1.6}
            color="#FFFFFF"
            scale={[10, 10, 1]}
            position={[0, 8, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          />
          <Lightformer
            form="rect"
            intensity={1.1}
            color="#F8FAFC"
            scale={[8, 5, 1]}
            position={[6, 3, 6]}
            target={[0, 1, 0]}
          />
          <Lightformer
            form="rect"
            intensity={0.85}
            color="#E0F2FE"
            scale={[8, 5, 1]}
            position={[-6, 3, -5]}
            target={[0, 1, 0]}
          />
        </Environment>

        <OrbitControls
          ref={controlsRef}
          makeDefault
          target={[0, descriptor.envelope.centerY, 0]}
          enableDamping
          dampingFactor={0.09}
          minDistance={Math.max(1.2, descriptor.envelope.boundingRadiusM * 0.65)}
          maxDistance={Math.max(18, descriptor.envelope.boundingRadiusM * 6)}
        />

        <ViewportController descriptor={descriptor} controlsRef={controlsRef} />

        <CadGroundReference radius={descriptor.envelope.boundingRadiusM} />

        <SceneChunkErrorBoundary resetKey={descriptor.code}>
          <Suspense fallback={null}>{descriptor.renderScene()}</Suspense>
        </SceneChunkErrorBoundary>
      </Canvas>
    </div>
  );
};
