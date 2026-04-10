import { Injectable, Inject, Logger, BadRequestException } from '@nestjs/common';
import { eq, desc, sql } from 'drizzle-orm';
import * as XLSX from 'xlsx';
import {
  DRIZZLE_DATABASE,
  type PostgresJsDatabase,
} from '@lark-apaas/fullstack-nestjs-core';
import {
  rawBom,
  rawReport,
  rawAttendance,
  importRecord,
  ambiguitySplitResult,
} from '@server/database/schema';
import type {
  UploadValidateResponse,
  UploadConfirmResponse,
  ImportRecordListResponse,
  ImportType,
  CoverMode,
} from '@shared/api.interface';

const BOM_HEADERS = [
  'spu', 'sku', 'bom_level', 'sub_material_code', 'material_name',
  'spec_model', 'bom_version', 'data_status', 'unit', 'dosage',
  'sub_type', 'is_skip', 'standard_dosage', 'actual_quantity',
  'auxiliary_attr', 'dosage_type', 'fixed_loss', 'variable_loss_rate',
  'replacement_strategy', 'replacement_method', 'replacement_main',
  'effective_date', 'expiry_date', 'remark', 'has_by_product',
  'min_order_quantity', 'standard_sub_dosage', 'actual_sub_dosage',
];

const REPORT_HEADERS = [
  'report_no', 'report_time', 'production_order_no', 'dispatch_order_no',
  'product_code', 'product_name', 'spec_model', 'process_no',
  'process_name', 'station_code', 'station_name', 'qualified_quantity',
  'unqualified_quantity', 'report_employee_no', 'employee_name',
  'turnover_box_no', 'turnover_box_record_no',
];

const ATTENDANCE_HEADERS = [
  'business_date', 'shift', 'employee_no', 'employee_name',
  'belong_unit', 'actual_attend_unit', 'actual_attend_spu',
  'attendance_status', 'is_counted', 'on_duty_time', 'off_duty_time',
  'team', 'remark',
];

@Injectable()
export class DataService {
  private readonly logger = new Logger(DataService.name);

  constructor(
    @Inject(DRIZZLE_DATABASE)
    private readonly db: PostgresJsDatabase
  ) {}

  generateTemplate(type: ImportType): Buffer {
    const headerMap: Record<ImportType, string[]> = {
      bom: BOM_HEADERS,
      report: REPORT_HEADERS,
      attendance: ATTENDANCE_HEADERS,
    };

    const headers = headerMap[type];
    if (!headers) {
      throw new BadRequestException('不支持的导入类型');
    }

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([headers]);
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  }

  async validateUpload(
    fileName: string,
    type: ImportType,
    coverMode: CoverMode,
    totalRows: number
  ): Promise<UploadValidateResponse> {
    const record = await this.db
      .insert(importRecord)
      .values({
        fileName,
        importType: type,
        coverMode,
        status: 'success',
        totalCount: totalRows,
        failedCount: 0,
      })
      .returning();

    return {
      importRecordId: record[0].id,
      status: 'success',
      totalCount: totalRows,
      failedCount: 0,
    };
  }

  async confirmImport(
    importRecordId: string,
    type: ImportType,
    rows: Record<string, unknown>[]
  ): Promise<UploadConfirmResponse> {
    let successCount = 0;
    let failedCount = 0;
    let ambiguityCount = 0;

    if (type === 'bom') {
      for (const row of rows) {
        try {
          await this.db.insert(rawBom).values({
            importBatchId: importRecordId,
            spu: (row.spu as string) || null,
            sku: (row.sku as string) || null,
            bomLevel: row.bom_level ? parseInt(String(row.bom_level), 10) : null,
            subMaterialCode: (row.sub_material_code as string) || null,
            materialName: (row.material_name as string) || null,
            specModel: (row.spec_model as string) || null,
            bomVersion: (row.bom_version as string) || null,
            dataStatus: (row.data_status as string) || null,
            unit: (row.unit as string) || null,
            dosage: row.dosage ? parseFloat(String(row.dosage)) : null,
            subType: (row.sub_type as string) || null,
            isSkip: row.is_skip === '是' || row.is_skip === true,
            extraData: row,
          });
          successCount++;
        } catch (err) {
          this.logger.error(`BOM导入行失败: ${String(err)}`);
          failedCount++;
        }
      }
    } else if (type === 'report') {
      for (const row of rows) {
        try {
          const productCode = (row.product_code as string) || '';
          const mappingStatus = productCode ? 'success' : 'failed';

          await this.db.insert(rawReport).values({
            importBatchId: importRecordId,
            reportNo: (row.report_no as string) || null,
            productCode,
            productName: (row.product_name as string) || null,
            processName: (row.process_name as string) || null,
            stationCode: (row.station_code as string) || null,
            qualifiedQuantity: row.qualified_quantity
              ? parseInt(String(row.qualified_quantity), 10)
              : 0,
            employeeNo: (row.report_employee_no as string) || null,
            employeeName: (row.employee_name as string) || null,
            productionUnit: null,
            mappingStatus,
            extraData: row,
          });
          successCount++;
        } catch (err) {
          this.logger.error(`报工导入行失败: ${String(err)}`);
          failedCount++;
        }
      }
    } else if (type === 'attendance') {
      for (const row of rows) {
        try {
          await this.db.insert(rawAttendance).values({
            importBatchId: importRecordId,
            businessDate: (row.business_date as string) || null,
            shift: (row.shift as string) || null,
            employeeNo: (row.employee_no as string) || null,
            employeeName: (row.employee_name as string) || null,
            belongUnit: (row.belong_unit as string) || null,
            actualAttendUnit: (row.actual_attend_unit as string) || null,
            actualAttendSpu: (row.actual_attend_spu as string) || null,
            attendanceStatus: (row.attendance_status as string) || null,
            isCounted: row.is_counted === '是' || row.is_counted === true,
            normalizedUnit: (row.actual_attend_unit as string) || (row.belong_unit as string) || null,
            extraData: row,
          });
          successCount++;
        } catch (err) {
          this.logger.error(`出勤导入行失败: ${String(err)}`);
          failedCount++;
        }
      }
    }

    await this.db
      .update(importRecord)
      .set({
        status: 'success',
        totalCount: rows.length,
        successCount,
        failedCount,
        skippedCount: 0,
        ambiguityCount,
      })
      .where(eq(importRecord.id, importRecordId));

    return {
      success: failedCount === 0,
      importRecordId,
      status: 'success',
      totalCount: rows.length,
      successCount,
      failedCount,
      skippedCount: 0,
      ambiguityCount,
    };
  }

  async getImportRecords(
    page: number,
    pageSize: number
  ): Promise<ImportRecordListResponse> {
    const offset = (page - 1) * pageSize;

    const items = await this.db
      .select()
      .from(importRecord)
      .orderBy(desc(importRecord.createdAt))
      .limit(pageSize)
      .offset(offset);

    const countResult = await this.db
      .select({ count: sql<number>`count(*)` })
      .from(importRecord);

    return {
      items: items.map((item) => ({
        id: item.id,
        fileName: item.fileName,
        importType: item.importType as ImportType,
        importTime: item.createdAt.toISOString(),
        status: item.status as ImportRecordListResponse['items'][number]['status'],
        totalCount: item.totalCount ?? 0,
        successCount: item.successCount ?? 0,
        failedCount: item.failedCount ?? 0,
        skippedCount: item.skippedCount ?? 0,
        ambiguityCount: item.ambiguityCount ?? 0,
        pendingSplitQuantity: item.pendingSplitQuantity ?? 0,
        completedSplitQuantity: item.completedSplitQuantity ?? 0,
        failedReason: item.failedReason || undefined,
      })),
      total: countResult[0].count,
    };
  }
}
