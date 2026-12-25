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
import { captureCurrentSlidePng, exportFourViewEngineeringSheet } from './ExportSheet';
import { ViewCube3D } from './ViewCube3D';
import type {
  AssumptionSummaryItem,
  BoundingEnvelope,
  ClearanceZone2D,
  DxfFootprintShape,
  EquipmentCategoryId,
  EquipmentId,
  EquipmentPort,
  FlowDirection,
  HygienicProfile,
  MetricCardData,
  ServiceEnvelope2D,
  SoftWarning,
  SubassemblySpec,
  UtilityEstimateItem,
  VendorReference,
} from '../../core/types';

export interface ActiveEquipmentDescriptor {
  equipmentId: EquipmentId;
  categoryId: EquipmentCategoryId;
  dxfFootprint: DxfFootprintShape;
  hygienicProfile: HygienicProfile;
  code: string;
  title: string;
  flowDirection: FlowDirection;
  solverSummary: string;
  envelope: BoundingEnvelope;
  serviceEnvelope: ServiceEnvelope2D;
  clearanceZones: readonly ClearanceZone2D[];
  specs: readonly SubassemblySpec[];
  metrics: readonly MetricCardData[];
  utilities: readonly UtilityEstimateItem[];
  assumptions: readonly AssumptionSummaryItem[];
  warnings: readonly SoftWarning[];
  ports: readonly EquipmentPort[];
  vendorReferences: readonly VendorReference[];
  activeReferenceTags?: readonly string[];
  renderScene: () => React.ReactNode;
}

interface ViewportControllerProps {
  descriptor: ActiveEquipmentDescriptor;
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
}

const STUDIO_BG = '#F4F7FA';

const ViewportController: React.FC<ViewportControllerProps> = ({ descriptor, controlsRef }) => {
  const { camera, gl, scene, size } = useThree();
  const activeView = useSimulatorStore((s) => s.activeView);
  const viewSnapNonce = useSimulatorStore((s) => s.viewSnapNonce);
  const projection = useSimulatorStore((s) => s.projection);
  const isPlaying = useSimulatorStore((s) => s.isPlaying);
  const playbackSpeed = useSimulatorStore((s) => s.playbackSpeed);
  const lang = useSimulatorStore((s) => s.lang);
  const units = useSimulatorStore((s) => s.units);
  const includeClearanceInExport = useSimulatorStore((s) => s.includeClearanceInExport);
  const projectMeta = useSimulatorStore((s) => s.projectMeta);
  const getShareableUrl = useSimulatorStore((s) => s.getShareableUrl);

  const tweenRef = useRef<gsap.core.Tween | null>(null);
  const camRadius = descriptor.envelope.cameraBoundingRadiusM;
  const camCenterY = descriptor.envelope.cameraCenterY ?? descriptor.envelope.centerY;

  // Guardrail #6: Dynamic near/far clipping planes based on camera bounding sphere radius
  useEffect(() => {
    const { near, far } = computeDynamicClipPlanes(camRadius);
    camera.near = near;
    camera.far = far;
    camera.updateProjectionMatrix();
  }, [camera, camRadius, projection]);

  // Smooth GSAP ViewCube camera snap (6 faces + 8 spherical corners) & projection framing
  useEffect(() => {
    const controls = controlsRef.current;
    const pose = computeCameraPoseForView(activeView, [0, camCenterY, 0], camRadius);

    tweenRef.current?.kill();

    const animState = {
      px: camera.position.x,
      py: camera.position.y,
      pz: camera.position.z,
      tx: controls ? controls.target.x : 0,
      ty: controls ? controls.target.y : camCenterY,
      tz: controls ? controls.target.z : 0,
      ux: camera.up.x,
      uy: camera.up.y,
      uz: camera.up.z,
    };

    if (camera instanceof THREE.OrthographicCamera) {
      const targetZoom = Math.min(size.width, size.height) / (camRadius * 2.3);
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
      duration: 0.48,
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

  // Register single-WebGLRenderer offscreen 4-View Sheet & Slide Capture callbacks (Guardrail #10)
  useEffect(() => {
    viewportBridge.registerExportHandler((opts) =>
      exportFourViewEngineeringSheet({
        gl,
        scene,
        liveCamera: camera,
        equipmentCode: descriptor.code,
        equipmentTitle: descriptor.title,
        hygienicProfile: descriptor.hygienicProfile,
        flowDirection: descriptor.flowDirection,
        solverSummary: descriptor.solverSummary,
        lang,
        units,
        envelope: descriptor.envelope,
        serviceEnvelope: descriptor.serviceEnvelope,
        specs: descriptor.specs,
        metrics: descriptor.metrics,
        utilities: descriptor.utilities,
        warnings: descriptor.warnings,
        ports: descriptor.ports,
        includeClearanceZones: opts?.includeClearanceZones ?? includeClearanceInExport,
        projectMeta: opts?.projectMeta ?? projectMeta,
        shareUrl: getShareableUrl(),
      }),
    );

    viewportBridge.registerSlideCaptureHandler((opts) =>
      captureCurrentSlidePng({
        gl,
        scene,
        liveCamera: camera,
        equipmentCode: descriptor.code,
        background: opts.background,
        includeOverlays: opts.includeOverlays,
      }),
    );

    return () => {
      viewportBridge.registerExportHandler(null);
      viewportBridge.registerSlideCaptureHandler(null);
    };
  }, [
    gl,
    scene,
    camera,
    descriptor,
    lang,
    units,
    includeClearanceInExport,
    projectMeta,
    getShareableUrl,
  ]);

  // Guardrail #8: Pure simClock update with delta <= 0.05 + ViewCube orientation stream
  useFrame((_, delta) => {
    advanceSimClock(delta, playbackSpeed, isPlaying);
    viewportBridge.emitOrientation(camera.quaternion);
  });

  return null;
};

const CadGroundReference: React.FC<{ radius: number }> = ({ radius }) => {
  const gridSpan = Math.max(14, Math.ceil(radius * 4) * 2);
  return (
    <group userData={{ excludeFromExport: true }}>
      <gridHelper
        args={[gridSpan, gridSpan * 2, '#CBD5E1', '#E2E8F0']}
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
 * Uses procedural <Lightformer> studio softboxes + <Hud> 3D spherical ViewCube (Guardrail #10 & #11).
 */
export const SceneViewport: React.FC<SceneViewportProps> = ({ descriptor }) => {
  const projection = useSimulatorStore((s) => s.projection);
  const setSelectedSpecId = useSimulatorStore((s) => s.setSelectedSpecId);
  const controlsRef = useRef<OrbitControlsImpl | null>(null);

  const camRadius = descriptor.envelope.cameraBoundingRadiusM;
  const camCenterY = descriptor.envelope.cameraCenterY ?? descriptor.envelope.centerY;

  const initialPose = computeCameraPoseForView('iso_f_r_t', [0, camCenterY, 0], camRadius);
  const clip = computeDynamicClipPlanes(camRadius);

  return (
    <div className="relative h-full w-full" style={{ backgroundColor: STUDIO_BG }}>
      <Canvas
        dpr={[1, 2]}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance',
          preserveDrawingBuffer: false, // Guardrail #10: kept false for live performance
        }}
        onPointerMissed={() => setSelectedSpecId(null)}
      >
        <color attach="background" args={[STUDIO_BG]} />

        {projection === 'perspective' ? (
          <PerspectiveCamera
            makeDefault
            fov={36}
            near={clip.near}
            far={clip.far}
            position={initialPose.position}
          />
        ) : (
          <OrthographicCamera
            makeDefault
            zoom={125}
            near={clip.near}
            far={clip.far}
            position={initialPose.position}
          />
        )}

        {/* Procedural Studio Lighting — 0 external HDR network requests (Guardrail #11) */}
        <ambientLight intensity={0.72} />
        <directionalLight position={[7, 11, 8]} intensity={1.25} color="#FFFFFF" />
        <directionalLight position={[-6, 6, -5]} intensity={0.55} color="#E0F2FE" />
        <directionalLight position={[0, -4, 4]} intensity={0.22} color="#F8FAFC" />

        <Environment resolution={128}>
          <Lightformer
            form="rect"
            intensity={1.7}
            color="#FFFFFF"
            scale={[10, 10, 1]}
            position={[0, 8, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          />
          <Lightformer
            form="rect"
            intensity={1.15}
            color="#F8FAFC"
            scale={[8, 5, 1]}
            position={[6, 3, 6]}
            target={[0, 1, 0]}
          />
          <Lightformer
            form="rect"
            intensity={0.9}
            color="#E0F2FE"
            scale={[8, 5, 1]}
            position={[-6, 3, -5]}
            target={[0, 1, 0]}
          />
        </Environment>

        <OrbitControls
          ref={controlsRef}
          makeDefault
          target={[0, camCenterY, 0]}
          enableDamping
          dampingFactor={0.08}
          minDistance={Math.max(1.1, camRadius * 0.55)}
          maxDistance={Math.max(18, camRadius * 6)}
        />

        <ViewportController descriptor={descriptor} controlsRef={controlsRef} />

        <CadGroundReference radius={camRadius} />

        <SceneChunkErrorBoundary resetKey={descriptor.code}>
          <Suspense fallback={null}>{descriptor.renderScene()}</Suspense>
        </SceneChunkErrorBoundary>

        {/* True 3D Spherical ViewCube inside the same WebGL context (excluded from ExportSheet) */}
        <ViewCube3D />
      </Canvas>
    </div>
  );
};
