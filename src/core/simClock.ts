/**
 * Guardrail #8: Pure deterministic simulation clock mutated in R3F useFrame
 * without triggering React useState/Zustand re-renders per frame.
 * Frame delta is strictly clamped to Math.min(delta, 0.05).
 */
export const MAX_FRAME_DELTA_SEC = 0.05;

export interface SimClockState {
  time: number;
}

export const simClock: SimClockState = {
  time: 0,
};

export function clampFrameDelta(deltaSec: number): number {
  if (!Number.isFinite(deltaSec) || deltaSec <= 0) {
    return 0;
  }
  return Math.min(deltaSec, MAX_FRAME_DELTA_SEC);
}

export function advanceSimClock(deltaSec: number, playbackSpeed: number, isPlaying: boolean): number {
  if (!isPlaying) {
    return simClock.time;
  }
  const clamped = clampFrameDelta(deltaSec);
  const safeSpeed = Number.isFinite(playbackSpeed) && playbackSpeed > 0 ? playbackSpeed : 1;
  simClock.time += clamped * safeSpeed;
  return simClock.time;
}

export function resetSimClock(initialTime = 0): void {
  simClock.time = initialTime;
}
