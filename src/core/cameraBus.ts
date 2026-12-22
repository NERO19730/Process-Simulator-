import type * as THREE from 'three';

/**
 * Lightweight imperative bridge between the single R3F <Canvas>,
 * the CSS-3D ViewCube overlay, and the offscreen 4-View Sheet PNG Exporter.
 * Avoids storing per-frame camera matrices in React state (Guardrail #8 & #10).
 */
export type CameraOrientationListener = (quaternion: THREE.Quaternion) => void;

export type FourViewExportHandler = () => Promise<string>;

class ViewportBridge {
  private orientationListeners = new Set<CameraOrientationListener>();
  private exportHandler: FourViewExportHandler | null = null;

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

  async triggerFourViewExport(): Promise<string> {
    if (!this.exportHandler) {
      throw new Error('3D Viewport renderer is not ready yet.');
    }
    return this.exportHandler();
  }
}

export const viewportBridge = new ViewportBridge();
