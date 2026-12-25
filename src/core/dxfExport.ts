import type {
  BoundingEnvelope,
  ClearanceZone2D,
  DxfFootprintShape,
  EquipmentId,
  EquipmentPort,
  FlowDirection,
  ProjectMeta,
  ServiceEnvelope2D,
  UnitSystem,
} from './types';
import { getFlowSign } from './types';

export interface TopViewDxfParams {
  equipmentId: EquipmentId;
  code: string;
  title: string;
  flowDirection: FlowDirection;
  units: UnitSystem;
  envelope: BoundingEnvelope;
  serviceEnvelope: ServiceEnvelope2D;
  clearanceZones: readonly ClearanceZone2D[];
  ports: readonly EquipmentPort[];
  projectMeta?: ProjectMeta;
  footprintShape?: DxfFootprintShape;
}

const INCHES_PER_METER = 39.37007874015748;

function fmt(n: number): string {
  return n.toFixed(2);
}

function dxfLine(
  layer: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  ltype?: string,
): string {
  const parts = ['0', 'LINE', '8', layer];
  if (ltype) parts.push('6', ltype);
  parts.push('10', fmt(x1), '20', fmt(y1), '30', '0.0', '11', fmt(x2), '21', fmt(y2), '31', '0.0');
  return parts.join('\n');
}

function dxfRect(
  layer: string,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
  ltype?: string,
): string {
  return [
    dxfLine(layer, minX, minY, maxX, minY, ltype),
    dxfLine(layer, maxX, minY, maxX, maxY, ltype),
    dxfLine(layer, maxX, maxY, minX, maxY, ltype),
    dxfLine(layer, minX, maxY, minX, minY, ltype),
  ].join('\n');
}

function dxfCircle(layer: string, cx: number, cy: number, r: number): string {
  return ['0', 'CIRCLE', '8', layer, '10', fmt(cx), '20', fmt(cy), '30', '0.0', '40', fmt(r)].join(
    '\n',
  );
}

function dxfText(layer: string, x: number, y: number, height: number, text: string): string {
  // Keep DXF ASCII-safe for maximum AutoCAD/DraftSight R12 compatibility
  const clean = text.replace(/[^\x20-\x7E]/g, ' ').replace(/\s+/g, ' ').trim();
  return [
    '0',
    'TEXT',
    '8',
    layer,
    '10',
    fmt(x),
    '20',
    fmt(y),
    '30',
    '0.0',
    '40',
    fmt(height),
    '1',
    clean || '-',
  ].join('\n');
}

/**
 * Generates a pure ASCII R12 (AC1009) 1:1 top-view DXF footprint block with zero dependencies.
 * Note: Three.js +Z (front operator side) is mapped to DXF -Y so plan orientation matches Top View.
 */
export function generateTopViewDxf(params: TopViewDxfParams): string {
  const {
    equipmentId,
    code,
    title,
    flowDirection,
    units,
    envelope,
    serviceEnvelope,
    clearanceZones,
    ports,
    projectMeta,
    footprintShape,
  } = params;

  const scale = units === 'imperial' ? INCHES_PER_METER : 1000;
  const unitTag = units === 'imperial' ? 'in' : 'mm';
  const insUnits = units === 'imperial' ? 1 : 4;
  const sx = (m: number) => m * scale;
  const sy = (zM: number) => -zM * scale; // Top-down CAD convention (+Y = North/Rear, -Y = Front)

  const txtH = 0.14 * scale;
  const entities: string[] = [];

  // 1. Physical equipment footprint on EQUIPMENT layer
  const halfL = envelope.lengthM / 2;
  const halfW = envelope.widthM / 2;
  entities.push(dxfRect('EQUIPMENT', sx(-halfL), sy(halfW), sx(halfL), sy(-halfW)));

  const shape = footprintShape ?? (equipmentId === 'biodigester' ? 'circular-tank' : 'rect');
  if (shape === 'circular-tank') {
    const tankRadius = Math.max(1.0, (envelope.widthM - 0.75) / 2);
    entities.push(dxfCircle('EQUIPMENT', 0, 0, sx(tankRadius)));
  } else if (shape === 'multi-tank-skid') {
    const tankRadius = Math.min(envelope.widthM * 0.24, envelope.lengthM * 0.13);
    const offset = tankRadius * 2.35;
    for (const uTank of [-offset, 0, offset]) {
      entities.push(dxfCircle('EQUIPMENT', sx(uTank), sy(-envelope.widthM * 0.12), sx(tankRadius)));
    }
  }

  // Flow direction arrow along centerline
  const sign = getFlowSign(flowDirection);
  const arrowSpan = Math.min(halfL * 0.55, 1.2);
  entities.push(dxfLine('ANNOTATIONS', sx(-arrowSpan * sign), 0, sx(arrowSpan * sign), 0));
  entities.push(
    dxfLine('ANNOTATIONS', sx(arrowSpan * sign), 0, sx((arrowSpan - 0.25) * sign), sx(0.14)),
  );
  entities.push(
    dxfLine('ANNOTATIONS', sx(arrowSpan * sign), 0, sx((arrowSpan - 0.25) * sign), sx(-0.14)),
  );
  entities.push(
    dxfText(
      'ANNOTATIONS',
      sx(-0.45),
      sx(0.22),
      txtH * 0.9,
      `${code} FLOW ${flowDirection === 'L2R' ? 'L->R' : 'R->L'}`,
    ),
  );

  // 2. Operator & maintenance clearance zones on SERVICE_CLEARANCE layer
  for (const zone of clearanceZones) {
    const zMinX = zone.center[0] - zone.size[0] / 2;
    const zMaxX = zone.center[0] + zone.size[0] / 2;
    const zMinZ = zone.center[1] - zone.size[1] / 2;
    const zMaxZ = zone.center[1] + zone.size[1] / 2;
    entities.push(
      dxfRect('SERVICE_CLEARANCE', sx(zMinX), sy(zMaxZ), sx(zMaxX), sy(zMinZ), 'DASHED'),
    );
    entities.push(
      dxfText(
        'ANNOTATIONS',
        sx(zMinX + 0.08),
        sy(zone.center[1] + 0.04),
        txtH * 0.78,
        `${zone.code} ${zone.title.en}`,
      ),
    );
  }

  // Overall combined service envelope rectangle
  entities.push(
    dxfRect(
      'SERVICE_CLEARANCE',
      sx(serviceEnvelope.minX),
      sy(serviceEnvelope.maxZ),
      sx(serviceEnvelope.maxX),
      sy(serviceEnvelope.minZ),
      'DASHED',
    ),
  );

  // 3. Tie-in ports on PORTS layer
  for (const p of ports) {
    const px = sx(p.position[0]);
    const py = sy(p.position[2]);
    entities.push(dxfCircle('PORTS', px, py, sx(0.11)));
    entities.push(
      dxfText(
        'PORTS',
        px + sx(0.16),
        py - sx(0.05),
        txtH * 0.72,
        `${p.id.toUpperCase()} EL ${fmt(p.position[1] * scale)}${unitTag}`,
      ),
    );
  }

  // 4. Compact Title Note below service envelope
  const noteY = sy(serviceEnvelope.maxZ + 0.55);
  const noteX = sx(serviceEnvelope.minX);
  const titleLine = projectMeta?.equipmentTag
    ? `${projectMeta.equipmentTag} | ${title} (${code})`
    : `${title} (${code})`;
  entities.push(dxfText('ANNOTATIONS', noteX, noteY, txtH, titleLine));
  entities.push(
    dxfText(
      'ANNOTATIONS',
      noteX,
      noteY - txtH * 1.6,
      txtH * 0.85,
      `MACHINE: ${fmt(envelope.lengthM * scale)} x ${fmt(envelope.widthM * scale)} x ${fmt(envelope.heightM * scale)} ${unitTag} | TOTAL SERVICE: ${fmt(serviceEnvelope.lengthM * scale)} x ${fmt(serviceEnvelope.widthM * scale)} ${unitTag}`,
    ),
  );
  if (projectMeta?.projectName || projectMeta?.preparedBy) {
    entities.push(
      dxfText(
        'ANNOTATIONS',
        noteX,
        noteY - txtH * 3.1,
        txtH * 0.75,
        `PROJECT: ${projectMeta.projectName || '-'} | BY: ${projectMeta.preparedBy || '-'}`,
      ),
    );
  }

  const header = [
    '0',
    'SECTION',
    '2',
    'HEADER',
    '9',
    '$ACADVER',
    '1',
    'AC1009',
    '9',
    '$INSUNITS',
    '70',
    String(insUnits),
    '0',
    'ENDSEC',
  ].join('\n');

  const tables = [
    '0',
    'SECTION',
    '2',
    'TABLES',
    '0',
    'TABLE',
    '2',
    'LTYPE',
    '70',
    '2',
    '0',
    'LTYPE',
    '2',
    'CONTINUOUS',
    '70',
    '64',
    '3',
    'Solid line',
    '72',
    '65',
    '73',
    '0',
    '40',
    '0.0',
    '0',
    'LTYPE',
    '2',
    'DASHED',
    '70',
    '64',
    '3',
    'Dashed __ __ __',
    '72',
    '65',
    '73',
    '2',
    '40',
    fmt(0.4 * scale),
    '49',
    fmt(0.25 * scale),
    '49',
    fmt(-0.15 * scale),
    '0',
    'ENDTAB',
    '0',
    'TABLE',
    '2',
    'LAYER',
    '70',
    '4',
    '0',
    'LAYER',
    '2',
    'EQUIPMENT',
    '70',
    '64',
    '62',
    '7',
    '6',
    'CONTINUOUS',
    '0',
    'LAYER',
    '2',
    'SERVICE_CLEARANCE',
    '70',
    '64',
    '62',
    '30',
    '6',
    'DASHED',
    '0',
    'LAYER',
    '2',
    'PORTS',
    '70',
    '64',
    '62',
    '3',
    '6',
    'CONTINUOUS',
    '0',
    'LAYER',
    '2',
    'ANNOTATIONS',
    '70',
    '64',
    '62',
    '5',
    '6',
    'CONTINUOUS',
    '0',
    'ENDTAB',
    '0',
    'ENDSEC',
  ].join('\n');

  const body = ['0', 'SECTION', '2', 'ENTITIES', ...entities, '0', 'ENDSEC', '0', 'EOF'].join('\n');

  return [header, tables, body].join('\n');
}

export function downloadDxfFile(content: string, filename: string): void {
  if (typeof document === 'undefined') return;
  const blob = new Blob([content], { type: 'application/dxf;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
