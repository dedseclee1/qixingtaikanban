import { logger } from '@lark-apaas/client-toolkit/logger';
import { axiosForBackend } from '@lark-apaas/client-toolkit/utils/getAxiosForBackend';
import type {
  OverviewStats,
  OverviewUnit,
  OverviewException,
  UnitSummary,
  UnitSpuDetail,
  UnitException,
  UnitTrendItem,
  ImportRecordListResponse,
  AmbiguityListResponse,
  AmbiguitySplitResponse,
  UploadValidateResponse,
  UploadConfirmResponse,
  UploadConfirmRequest,
} from '@shared/api.interface';

export async function getOverviewStats(
  startDate?: string,
  endDate?: string
): Promise<OverviewStats> {
  const params = new URLSearchParams();
  if (startDate) params.append('startDate', startDate);
  if (endDate) params.append('endDate', endDate);

  const response = await axiosForBackend({
    url: `/api/overview/stats?${params.toString()}`,
    method: 'GET',
  });
  return response.data;
}

export async function getOverviewUnits(
  startDate?: string,
  endDate?: string
): Promise<OverviewUnit[]> {
  const params = new URLSearchParams();
  if (startDate) params.append('startDate', startDate);
  if (endDate) params.append('endDate', endDate);

  const response = await axiosForBackend({
    url: `/api/overview/units?${params.toString()}`,
    method: 'GET',
  });
  return response.data;
}

export async function getOverviewExceptions(
  startDate?: string,
  endDate?: string
): Promise<OverviewException[]> {
  const params = new URLSearchParams();
  if (startDate) params.append('startDate', startDate);
  if (endDate) params.append('endDate', endDate);

  const response = await axiosForBackend({
    url: `/api/overview/exceptions?${params.toString()}`,
    method: 'GET',
  });
  return response.data;
}

export async function getUnitSummary(
  unitId: string,
  startDate?: string,
  endDate?: string
): Promise<UnitSummary> {
  const params = new URLSearchParams();
  if (startDate) params.append('startDate', startDate);
  if (endDate) params.append('endDate', endDate);

  const queryString = params.toString();
  const encodedUnitId = encodeURIComponent(unitId);
  const url = queryString
    ? `/api/unit/${encodedUnitId}/summary?${queryString}`
    : `/api/unit/${encodedUnitId}/summary`;

  const response = await axiosForBackend({
    url,
    method: 'GET',
  });
  return response.data;
}

export async function getUnitSpuDetails(
  unitId: string,
  startDate?: string,
  endDate?: string
): Promise<UnitSpuDetail[]> {
  const params = new URLSearchParams();
  if (startDate) params.append('startDate', startDate);
  if (endDate) params.append('endDate', endDate);

  const queryString = params.toString();
  const encodedUnitId = encodeURIComponent(unitId);
  const url = queryString
    ? `/api/unit/${encodedUnitId}/spu?${queryString}`
    : `/api/unit/${encodedUnitId}/spu`;

  const response = await axiosForBackend({
    url,
    method: 'GET',
  });
  return response.data;
}

export async function getUnitExceptions(
  unitId: string,
  startDate?: string,
  endDate?: string
): Promise<UnitException[]> {
  const params = new URLSearchParams();
  if (startDate) params.append('startDate', startDate);
  if (endDate) params.append('endDate', endDate);

  const queryString = params.toString();
  const encodedUnitId = encodeURIComponent(unitId);
  const url = queryString
    ? `/api/unit/${encodedUnitId}/exceptions?${queryString}`
    : `/api/unit/${encodedUnitId}/exceptions`;

  const response = await axiosForBackend({
    url,
    method: 'GET',
  });
  return response.data;
}

export async function getUnitTrend(
  unitId: string,
  startDate?: string,
  endDate?: string
): Promise<UnitTrendItem[]> {
  const params = new URLSearchParams();
  if (startDate) params.append('startDate', startDate);
  if (endDate) params.append('endDate', endDate);

  const queryString = params.toString();
  const encodedUnitId = encodeURIComponent(unitId);
  const url = queryString
    ? `/api/unit/${encodedUnitId}/trend?${queryString}`
    : `/api/unit/${encodedUnitId}/trend`;

  const response = await axiosForBackend({
    url,
    method: 'GET',
  });
  return response.data;
}

export async function downloadTemplate(type: 'bom' | 'report' | 'attendance'): Promise<void> {
  const response = await axiosForBackend({
    url: `/api/data/template/${type}`,
    method: 'GET',
    responseType: 'blob',
  });

  const blob = new Blob([response.data], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const filenameMap: Record<string, string> = {
    bom: 'BOM导入模板.xlsx',
    report: '报工导入模板.xlsx',
    attendance: '出勤导入模板.xlsx',
  };
  a.download = filenameMap[type];
  a.click();
  window.URL.revokeObjectURL(url);
}

export async function validateUpload(body: {
  fileName: string;
  type: 'bom' | 'report' | 'attendance';
  coverMode: 'full' | 'date' | 'append';
  totalRows: number;
}): Promise<UploadValidateResponse> {
  const response = await axiosForBackend({
    url: '/api/data/upload/validate',
    method: 'POST',
    data: body,
  });
  return response.data;
}

export async function confirmImport(
  body: UploadConfirmRequest
): Promise<UploadConfirmResponse> {
  const response = await axiosForBackend({
    url: '/api/data/upload/confirm',
    method: 'POST',
    data: body,
  });
  return response.data;
}

export async function getImportRecords(
  page: number = 1,
  pageSize: number = 20
): Promise<ImportRecordListResponse> {
  const response = await axiosForBackend({
    url: `/api/data/import-records?page=${page}&pageSize=${pageSize}`,
    method: 'GET',
  });
  return response.data;
}

export async function getAmbiguityList(
  status: 'pending' | 'completed' = 'pending',
  page: number = 1,
  pageSize: number = 20
): Promise<AmbiguityListResponse> {
  const response = await axiosForBackend({
    url: `/api/ambiguity/list?status=${status}&page=${page}&pageSize=${pageSize}`,
    method: 'GET',
  });
  return response.data;
}

export async function submitSplit(body: {
  ambiguityId: string;
  splitDetails: Array<{ spu: string; quantity: number }>;
  remark?: string;
}): Promise<AmbiguitySplitResponse> {
  const response = await axiosForBackend({
    url: '/api/ambiguity/split',
    method: 'POST',
    data: body,
  });
  return response.data;
}
