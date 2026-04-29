export type UnitStatus = 'normal' | 'abnormal' | 'pending';
export type ImportType = 'bom' | 'report' | 'attendance';
export type CoverMode = 'full' | 'date' | 'append';
export type ImportStatus = 'uploading' | 'validating' | 'success' | 'failed';
export type MappingStatus = 'success' | 'ambiguity' | 'failed';
export type ExceptionType = 'import' | 'mapping' | 'business';
export type Severity = 'low' | 'medium' | 'high';
export type SplitStatus = 'pending' | 'completed';

export const PRODUCTION_UNITS = [
  '下料', '焊接', 'CNC', '打磨', '喷粉', '溜丝', 'T1线', 'T2线', 'T3线',
] as const;

export type ProductionUnit = (typeof PRODUCTION_UNITS)[number];

export interface OverviewStats {
  totalReportQuantity: number;
  totalAttendance: number;
  runningUnits: number;
  pendingUnits: number;
  participatedSpuCount: number;
  abnormalUnits: number;
  statusStats: {
    normal: number;
    abnormal: number;
    pending: number;
  };
  dataSourceMode: string;
  refreshTime: string;
  isSingleDay: boolean;
}

export interface UnitSpuItem {
  spuName: string;
  attendanceCount: number;
  reportQuantity: number;
}

export interface OverviewUnit {
  unitId: string;
  unitName: string;
  status: UnitStatus;
  attendanceCount: number;
  spuList: UnitSpuItem[];
  statusReason?: string;
}

export interface OverviewException {
  unitId: string;
  unitName: string;
  exceptionReason: string;
  businessDate: string;
}

export interface UnitSummary {
  unitName: string;
  currentStatus: UnitStatus;
  refreshTime: string;
  dateRange: [string, string];
  totalReportQuantity: number;
  totalAttendance: number;
  isSingleDay: boolean;
}

export interface UnitSpuDetail {
  spuName: string;
  reportQuantity: number;
  attendanceCount: number;
}

export interface UnitException {
  exceptionType: string;
  severity: Severity;
  description: string;
  businessDate: string;
}

export interface UnitTrendItem {
  businessDate: string;
  reportQuantity: number;
  attendanceCount: number;
  status: UnitStatus;
}

export interface UploadValidateRequest {
  fileName: string;
  type: ImportType;
  coverMode: CoverMode;
  totalRows: number;
  fileData?: string; // base64编码的Excel文件数据
}

export interface UploadValidateResponse {
  importRecordId: string;
  status: ImportStatus;
  totalCount: number;
  failedCount: number;
  failedReason?: string;
  validationErrors?: Array<{ row: number; message: string }>;
}

export interface CumulativeStats {
  totalCount: number;
  successCount: number;
  failedCount: number;
  ambiguityCount: number;
}

export interface UploadConfirmRequest {
  importRecordId: string;
  type: ImportType;
  rows: Record<string, unknown>[];
  isLastBatch?: boolean;
  batchIndex?: number;
  cumulativeStats?: CumulativeStats;
}

export interface UploadConfirmResponse {
  success: boolean;
  importRecordId: string;
  status: ImportStatus;
  totalCount: number;
  successCount: number;
  failedCount: number;
  skippedCount: number;
  ambiguityCount: number;
}

export interface ImportRecordItem {
  id: string;
  fileName: string;
  importType: ImportType;
  importTime: string;
  status: ImportStatus;
  totalCount: number;
  successCount: number;
  failedCount: number;
  skippedCount: number;
  ambiguityCount: number;
  pendingSplitQuantity: number;
  completedSplitQuantity: number;
  failedReason?: string;
}

export interface ImportRecordListResponse {
  items: ImportRecordItem[];
  total: number;
}

export interface CandidateSpu {
  spu: string;
  spuName: string;
}

export interface AmbiguityItem {
  id: string;
  productCode: string;
  productName: string;
  businessDate: string;
  productionUnit: string;
  totalQuantity: number;
  candidateSpus: CandidateSpu[];
  status: SplitStatus;
  importBatchId: string;
}

export interface AmbiguityListResponse {
  items: AmbiguityItem[];
  total: number;
}

export interface SplitDetail {
  spu: string;
  quantity: number;
}

export interface AmbiguitySplitRequest {
  ambiguityId: string;
  splitDetails: SplitDetail[];
  remark?: string;
}

export interface AmbiguitySplitResponse {
  success: boolean;
  ambiguityId: string;
  status: SplitStatus;
}
