import type { UnitSystem } from './types';

export const MM_PER_INCH = 25.4;
export const FT_PER_METER = 3.280839895013123;
export const GAL_PER_M3 = 264.1720523581484;
export const FT3_PER_M3 = 35.31466672148859;
export const LBFT3_PER_KGM3 = 0.06242796057614461;

export function mmToIn(mm: number): number {
  return mm / MM_PER_INCH;
}

export function inToMm(inches: number): number {
  return inches * MM_PER_INCH;
}

export function mToFt(m: number): number {
  return m * FT_PER_METER;
}

export function ftToM(ft: number): number {
  return ft / FT_PER_METER;
}

export function m3ToFt3(m3: number): number {
  return m3 * FT3_PER_M3;
}

export function m3ToGal(m3: number): number {
  return m3 * GAL_PER_M3;
}

export function kgM3ToLbFt3(kgM3: number): number {
  return kgM3 * LBFT3_PER_KGM3;
}

export function cToF(celsius: number): number {
  return celsius * 1.8 + 32;
}

export function fToC(fahrenheit: number): number {
  return (fahrenheit - 32) / 1.8;
}

export function formatLengthMm(mm: number, units: UnitSystem, metricDecimals = 0): string {
  if (units === 'imperial') {
    return `${mmToIn(mm).toFixed(2)} in`;
  }
  return `${mm.toFixed(metricDecimals)} mm`;
}

export function formatLengthM(meters: number, units: UnitSystem, decimals = 2): string {
  if (units === 'imperial') {
    return `${mToFt(meters).toFixed(decimals)} ft`;
  }
  return `${meters.toFixed(decimals)} m`;
}

export function formatEnvelopeM(
  lengthM: number,
  widthM: number,
  heightM: number,
  units: UnitSystem,
): string {
  if (units === 'imperial') {
    return `${mToFt(lengthM).toFixed(1)} × ${mToFt(widthM).toFixed(1)} × ${mToFt(heightM).toFixed(1)} ft`;
  }
  return `${lengthM.toFixed(2)} × ${widthM.toFixed(2)} × ${heightM.toFixed(2)} m`;
}

export function formatWebSpeedMpm(mPerMin: number, units: UnitSystem): string {
  if (units === 'imperial') {
    return `${mToFt(mPerMin).toFixed(1)} ft/min`;
  }
  return `${mPerMin.toFixed(1)} m/min`;
}

export function formatVolumeM3(m3: number, units: UnitSystem): string {
  if (units === 'imperial') {
    return `${Math.round(m3ToGal(m3)).toLocaleString('en-US')} gal`;
  }
  return `${m3.toFixed(1)} m³`;
}

export function formatGasFlowNm3d(nm3PerDay: number, units: UnitSystem): string {
  if (units === 'imperial') {
    return `${Math.round(m3ToFt3(nm3PerDay)).toLocaleString('en-US')} scfd`;
  }
  return `${Math.round(nm3PerDay).toLocaleString('en-US')} Nm³/d`;
}

export function formatTempC(tempC: number, units: UnitSystem): string {
  if (units === 'imperial') {
    return `${cToF(tempC).toFixed(1)} °F`;
  }
  return `${tempC.toFixed(1)} °C`;
}

export function formatNumber(n: number, decimals = 0): string {
  return n.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}
