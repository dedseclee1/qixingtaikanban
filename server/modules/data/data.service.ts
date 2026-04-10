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

const BOM_HEADER_MAP: Record<string, string> = {
  // 中文表头映射
  'SPU': 'spu',
  'SKU': 'sku',
  'BOM层级': 'bom_level',
  '子项物料编码': 'sub_material_code',
  '物料名称': 'material_name',
  '规格型号': 'spec_model',
  '物料属性': 'material_property',
  'BOM版本': 'bom_version',
  '数据状态': 'data_status',
  '单位': 'unit',
  '用量': 'dosage',
  '用量:分母': 'dosage_denominator',
  '子项类型': 'sub_type',
  '标准用量': 'standard_dosage',
  '实际数量': 'actual_quantity',
  '辅助属性': 'auxiliary_attr',
  '用量类型': 'dosage_type',
  '是否跳层': 'is_skip',
  '固定损耗': 'fixed_loss',
  '变动损耗率': 'variable_loss_rate',
  '替代策略': 'replacement_strategy',
  '替代方式': 'replacement_method',
  '替代主料': 'replacement_main',
  '生效日期': 'effective_date',
  '失效日期': 'expiry_date',
  '备注': 'remark',
  '存在联副产品': 'has_by_product',
  '最小订货量': 'min_order_quantity',
  '标准子项用量(不考虑精度)': 'standard_sub_dosage',
  '实际子项用量(不考虑精度)': 'actual_sub_dosage',
  // 英文表头映射（兼容旧模板）
  'spu': 'spu',
  'sku': 'sku',
  'bom_level': 'bom_level',
  'sub_material_code': 'sub_material_code',
  'material_name': 'material_name',
  'spec_model': 'spec_model',
  'material_property': 'material_property',
  'bom_version': 'bom_version',
  'data_status': 'data_status',
  'unit': 'unit',
  'dosage': 'dosage',
  'dosage_denominator': 'dosage_denominator',
  'sub_type': 'sub_type',
  'standard_dosage': 'standard_dosage',
  'actual_quantity': 'actual_quantity',
  'auxiliary_attr': 'auxiliary_attr',
  'dosage_type': 'dosage_type',
  'is_skip': 'is_skip',
  'fixed_loss': 'fixed_loss',
  'variable_loss_rate': 'variable_loss_rate',
  'replacement_strategy': 'replacement_strategy',
  'replacement_method': 'replacement_method',
  'replacement_main': 'replacement_main',
  'effective_date': 'effective_date',
  'expiry_date': 'expiry_date',
  'remark': 'remark',
  'has_by_product': 'has_by_product',
  'min_order_quantity': 'min_order_quantity',
  'standard_sub_dosage': 'standard_sub_dosage',
  'actual_sub_dosage': 'actual_sub_dosage',
};

const REPORT_HEADER_MAP: Record<string, string> = {
  // 中文表头映射（与用户模板一致）
  '报工单号': 'report_no',
  '报工时间': 'report_time',
  '生产订单号': 'production_order_no',
  '派工单号': 'dispatch_order_no',
  '产品料号': 'product_code',
  '产品名称': 'product_name',
  '规格型号': 'spec_model',
  '工序编号': 'process_no',
  '工序名称': 'process_name',
  '工位编码': 'station_code',
  '工位名称': 'station_name',
  '合格数量': 'qualified_quantity',
  '不合格数量': 'unqualified_quantity',
  '报工员工': 'report_employee_no',
  '员工姓名': 'employee_name',
  '周转箱号': 'turnover_box_no',
  '周转箱记录号': 'turnover_box_record_no',
  // 英文表头映射（兼容旧模板）
  'report_no': 'report_no',
  'report_time': 'report_time',
  'production_order_no': 'production_order_no',
  'dispatch_order_no': 'dispatch_order_no',
  'product_code': 'product_code',
  'product_name': 'product_name',
  'process_no': 'process_no',
  'process_name': 'process_name',
  'station_code': 'station_code',
  'station_name': 'station_name',
  'qualified_quantity': 'qualified_quantity',
  'unqualified_quantity': 'unqualified_quantity',
  'report_employee_no': 'report_employee_no',
  'employee_name': 'employee_name',
  'turnover_box_no': 'turnover_box_no',
  'turnover_box_record_no': 'turnover_box_record_no',
};

const ATTENDANCE_HEADER_MAP: Record<string, string> = {
  // 中文表头映射
  '业务日期': 'business_date',
  '班次': 'shift',
  '员工工号': 'employee_no',
  '员工姓名': 'employee_name',
  '所属单元': 'belong_unit',
  '实际出勤单元': 'actual_attend_unit',
  '实际出勤SPU': 'actual_attend_spu',
  '出勤状态': 'attendance_status',
  '是否计入': 'is_counted',
  '上班时间': 'on_duty_time',
  '下班时间': 'off_duty_time',
  '班组': 'team',
  '备注': 'remark',
  // 英文表头映射（兼容旧模板）
  'business_date': 'business_date',
  'shift': 'shift',
  'employee_no': 'employee_no',
  'employee_name': 'employee_name',
  'belong_unit': 'belong_unit',
  'actual_attend_unit': 'actual_attend_unit',
  'actual_attend_spu': 'actual_attend_spu',
  'attendance_status': 'attendance_status',
  'is_counted': 'is_counted',
  'on_duty_time': 'on_duty_time',
  'off_duty_time': 'off_duty_time',
  'team': 'team',
  'remark': 'remark',
};

const HEADER_MAPS: Record<ImportType, Record<string, string>> = {
  bom: BOM_HEADER_MAP,
  report: REPORT_HEADER_MAP,
  attendance: ATTENDANCE_HEADER_MAP,
};

@Injectable()
export class DataService {
  private readonly logger = new Logger(DataService.name);

  constructor(
    @Inject(DRIZZLE_DATABASE)
    private readonly db: PostgresJsDatabase
  ) {}

  generateTemplate(type: ImportType): Buffer {
    const headerMap = HEADER_MAPS[type];
    if (!headerMap) {
      throw new BadRequestException('不支持的导入类型');
    }

    // 定义BOM模板字段顺序
    const BOM_TEMPLATE_HEADERS = [
      'SPU',
      'SKU',
      'BOM层级',
      '子项物料编码',
      '物料名称',
      '规格型号',
      '物料属性',
      'BOM版本',
      '数据状态',
      '单位',
      '用量',
      '用量:分母',
      '子项类型',
      '标准用量',
      '实际数量',
      '辅助属性',
      '用量类型',
      '是否跳层',
      '固定损耗',
      '变动损耗率',
      '替代策略',
      '替代方式',
      '替代主料',
      '生效日期',
      '失效日期',
      '备注',
      '存在联副产品',
      '最小订货量',
      '标准子项用量(不考虑精度)',
      '实际子项用量(不考虑精度)',
    ];

    // 定义报工模板字段顺序
    const REPORT_TEMPLATE_HEADERS = [
      '报工单号',
      '报工时间',
      '生产订单号',
      '派工单号',
      '产品料号',
      '产品名称',
      '规格型号',
      '工序编号',
      '工序名称',
      '工位编码',
      '工位名称',
      '合格数量',
      '不合格数量',
      '报工员工',
      '员工姓名',
      '周转箱号',
      '周转箱记录号',
    ];

    // 定义出勤模板字段顺序
    const ATTENDANCE_TEMPLATE_HEADERS = [
      '业务日期',
      '班次',
      '工号',
      '姓名',
      '归属单元',
      '实际出勤单元',
      '实际出勤SPU',
      '计入出勤',
      '上班打卡时间',
      '下班打卡时间',
      '出勤状态',
      '班组',
      '备注',
    ];

    let headers: string[];
    if (type === 'bom') {
      headers = BOM_TEMPLATE_HEADERS;
    } else if (type === 'report') {
      headers = REPORT_TEMPLATE_HEADERS;
    } else if (type === 'attendance') {
      headers = ATTENDANCE_TEMPLATE_HEADERS;
    } else {
      // 其他类型使用原始映射的键（只保留中文表头）
      headers = Object.keys(headerMap).filter(
        (key) => key !== key.toLowerCase()
      );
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
    rows: Record<string, unknown>[],
    isLastBatch?: boolean,
    batchIndex?: number
  ): Promise<UploadConfirmResponse> {
    this.logger.log(
      `开始导入确认: type=${type}, importRecordId=${importRecordId}, rows=${rows.length}, batchIndex=${batchIndex ?? 0}, isLastBatch=${isLastBatch ?? true}`
    );
    let successCount = 0;
    let failedCount = 0;
    let ambiguityCount = 0;

    if (type === 'bom') {
      try {
        const bomRows = rows.map((row) => {
          // 处理bom_level: "0" -> 0, ".1" -> 1, "..2" -> 2
          let bomLevel: number | null = null;
          if (row.bom_level != null && row.bom_level !== '') {
            const levelStr = String(row.bom_level).replace(/^\.+/, '');
            const parsed = parseInt(levelStr, 10);
            bomLevel = isNaN(parsed) ? null : parsed;
          }

          // 清理extraData，移除undefined值确保JSON可序列化
          const extraData: Record<string, unknown> = {};
          for (const [key, value] of Object.entries(row)) {
            if (value !== undefined) {
              extraData[key] = value;
            }
          }

          return {
            importBatchId: importRecordId,
            spu: (row.spu as string) || null,
            sku: (row.sku as string) || null,
            bomLevel,
            subMaterialCode: (row.sub_material_code as string) || null,
            materialName: (row.material_name as string) || null,
            specModel: (row.spec_model as string) || null,
            bomVersion: (row.bom_version as string) || null,
            dataStatus: (row.data_status as string) || null,
            unit: (row.unit as string) || null,
            dosage: row.dosage ? parseFloat(String(row.dosage)) : null,
            subType: (row.sub_type as string) || null,
            isSkip: row.is_skip === '是' || row.is_skip === true,
            extraData,
          };
        });

        // 分批插入，每批1000条避免内存问题
        const BATCH_SIZE = 1000;
        for (let i = 0; i < bomRows.length; i += BATCH_SIZE) {
          const batch = bomRows.slice(i, i + BATCH_SIZE);
          await this.db.insert(rawBom).values(batch);
          this.logger.debug(`BOM分批插入: ${Math.min(i + batch.length, bomRows.length)}/${bomRows.length}`);
        }
        successCount = bomRows.length;
      } catch (err) {
        this.logger.error(
          `BOM批量导入失败: ${err instanceof Error ? err.stack : String(err)}`
        );
        failedCount = rows.length;
      }
    } else if (type === 'report') {
      try {
        const reportRows = rows.map((row) => {
          const productCode = (row.product_code as string) || '';
          const mappingStatus = productCode ? 'success' : 'failed';
          return {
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
          };
        });

        // 分批插入，每批1000条
        const BATCH_SIZE = 1000;
        for (let i = 0; i < reportRows.length; i += BATCH_SIZE) {
          const batch = reportRows.slice(i, i + BATCH_SIZE);
          await this.db.insert(rawReport).values(batch);
          this.logger.debug(`报工分批插入: ${Math.min(i + batch.length, reportRows.length)}/${reportRows.length}`);
        }
        successCount = reportRows.length;
      } catch (err) {
        this.logger.error(`报工批量导入失败: ${String(err)}`);
        failedCount = rows.length;
      }
    } else if (type === 'attendance') {
      try {
        const attendanceRows = rows.map((row) => ({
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
          normalizedUnit:
            (row.actual_attend_unit as string) ||
            (row.belong_unit as string) ||
            null,
          extraData: row,
        }));

        // 分批插入，每批1000条
        const BATCH_SIZE = 1000;
        for (let i = 0; i < attendanceRows.length; i += BATCH_SIZE) {
          const batch = attendanceRows.slice(i, i + BATCH_SIZE);
          await this.db.insert(rawAttendance).values(batch);
          this.logger.debug(`出勤分批插入: ${Math.min(i + batch.length, attendanceRows.length)}/${attendanceRows.length}`);
        }
        successCount = attendanceRows.length;
      } catch (err) {
        this.logger.error(`出勤批量导入失败: ${String(err)}`);
        failedCount = rows.length;
      }
    }

    // 只在最后一批或单批导入时更新导入记录统计
    const shouldUpdateRecord = isLastBatch !== false;

    if (shouldUpdateRecord) {
      try {
        this.logger.log(
          `更新导入记录: importRecordId=${importRecordId}, successCount=${successCount}, failedCount=${failedCount}`
        );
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
      } catch (updateErr) {
        this.logger.error(
          `更新导入记录失败: importRecordId=${importRecordId}, error=${updateErr instanceof Error ? updateErr.stack : String(updateErr)}`
        );
        throw updateErr;
      }
    }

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
