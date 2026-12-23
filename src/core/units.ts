import type { UnitSystem } from './types';

export const MM_PER_INCH = 25.4;
export const FT_PER_METER = 3.280839895013123;
export const GAL_PER_M3 = 264.1720523581484;
export const FT3_PER_M3 = 35.31466672148859;
export const LBFT3_PER_KGM3 = 0.06242796057614461;
export const LB_PER_KG = 2.20462262185;
export const US_TON_PER_TONNE = 1.10231131092;
export const SCFM_PER_NLMIN = 0.0353146667;
export const HP_PER_KW = 1.34102209;
export const KBTUH_PER_KW = 3.41214163;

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

export function formatCoord3M(pos: [number, number, number], units: UnitSystem): string {
  if (units === 'imperial') {
    return `[${pos.map((v) => mToFt(v).toFixed(2)).join(', ')}] ft`;
  }
  return `[${pos.map((v) => v.toFixed(2)).join(', ')}] m`;
}

export function formatEnvelopeM(
  lengthM: number,
  widthM: number,
  heightM: number,
  units: UnitSystem,
): string {
  if (units === 'imperial') {
    return `${mToFt(lengthM).toFixed(1)}×${mToFt(widthM).toFixed(1)}×${mToFt(heightM).toFixed(1)} ft`;
  }
  return `${lengthM.toFixed(2)}×${widthM.toFixed(2)}×${heightM.toFixed(2)} m`;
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

export function formatWeightKg(kg: number, units: UnitSystem): string {
  if (units === 'imperial') {
    return `${Math.round(kg * LB_PER_KG).toLocaleString('en-US')} lb`;
  }
  return `${Math.round(kg).toLocaleString('en-US')} kg`;
}

export function formatWeightTonnes(tonnes: number, units: UnitSystem, decimals = 0): string {
  if (units === 'imperial') {
    return `${formatNumber(tonnes * US_TON_PER_TONNE, decimals)} US ton`;
  }
  return `${formatNumber(tonnes, decimals)} t`;
}

export function formatAirFlowNlMin(nlMin: number, units: UnitSystem): string {
  if (units === 'imperial') {
    return `${(nlMin * SCFM_PER_NLMIN).toFixed(1)} scfm`;
  }
  return `${Math.round(nlMin).toLocaleString('en-US')} NL/min`;
}

export function formatElecKw(kw: number, units: UnitSystem): string {
  if (units === 'imperial') {
    return `${(kw * HP_PER_KW).toFixed(1)} hp`;
  }
  return `${kw.toFixed(1)} kW`;
}

export function formatThermalKw(kw: number, units: UnitSystem): string {
  if (units === 'imperial') {
    return `${Math.round(kw * KBTUH_PER_KW).toLocaleString('en-US')} kBTU/h`;
  }
  return `${kw.toFixed(1)} kWth`;
}

export function formatNumber(n: number, decimals = 0): string {
  return n.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}
