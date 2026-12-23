import type * as THREE from 'three';
import type { ProjectMeta } from './types';

/**
 * Lightweight imperative bridge between the single R3F <Canvas>,
 * the CSS-3D ViewCube overlay, the 4-View Sheet PNG Exporter, and Slide PNG Capture.
 * Avoids storing per-frame camera matrices in React state (Guardrail #8 & #10).
 */
export type CameraOrientationListener = (quaternion: THREE.Quaternion) => void;

export interface FourViewExportOptions {
  includeClearanceZones: boolean;
  projectMeta: ProjectMeta;
}

export interface SlideCaptureOptions {
  background: 'white' | 'transparent' | 'studio';
  includeOverlays: boolean;
}

export type FourViewExportHandler = (options?: Partial<FourViewExportOptions>) => Promise<string>;
export type SlideCaptureHandler = (options: SlideCaptureOptions) => Promise<string>;

class ViewportBridge {
  private orientationListeners = new Set<CameraOrientationListener>();
  private exportHandler: FourViewExportHandler | null = null;
  private slideCaptureHandler: SlideCaptureHandler | null = null;

  subscribeOrientation(listener: CameraOrientationListener): () => void {
    this.orientationListeners.add(listener);
    return () => {
      this.orientationListeners.delete(listener);
    };
  }

  emitOrientation(quaternion: THREE.Quaternion): void {
    for (const listener of this.orientationListeners) {
      listener(quaternion);
    }
  }

  registerExportHandler(handler: FourViewExportHandler | null): void {
    this.exportHandler = handler;
  }

  registerSlideCaptureHandler(handler: SlideCaptureHandler | null): void {
    this.slideCaptureHandler = handler;
  }

  async triggerFourViewExport(options?: Partial<FourViewExportOptions>): Promise<string> {
    if (!this.exportHandler) {
      throw new Error('3D Viewport renderer is not ready yet.');
    }
    return this.exportHandler(options);
  }

  async triggerSlideCapture(options: SlideCaptureOptions): Promise<string> {
    if (!this.slideCaptureHandler) {
      throw new Error('3D Viewport renderer is not ready yet.');
    }
    return this.slideCaptureHandler(options);
  }
}

export const viewportBridge = new ViewportBridge();
