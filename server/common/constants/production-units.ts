export const PRODUCTION_UNITS = [
  '下料',
  '焊接',
  'CNC',
  '打磨',
  '喷粉',
  '溜丝',
  'T1线',
  'T2线',
  'T3线',
] as const;

export type ProductionUnitName = (typeof PRODUCTION_UNITS)[number];

export type UnitStatus = 'normal' | 'abnormal' | 'pending';
