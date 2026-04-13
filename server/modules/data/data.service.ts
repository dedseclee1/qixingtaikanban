import { Injectable, Inject, Logger, BadRequestException } from '@nestjs/common';
import { eq, desc, sql, inArray, and } from 'drizzle-orm';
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
  unitSummary,
  bomMapping,
} from '@server/database/schema';
import { PRODUCTION_UNITS } from '@server/common/constants/production-units';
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
  // 中文表头映射（与模板一致的主表头）
  '业务日期': 'business_date',
  '班次': 'shift',
  '员工工号': 'employee_no',
  '员工姓名': 'employee_name',
  '归属单元': 'belong_unit',
  '实际出勤单元': 'actual_attend_unit',
  '实际出勤SPU': 'actual_attend_spu',
  '计入出勤': 'is_counted',
  '上班打卡时间': 'on_duty_time',
  '下班打卡时间': 'off_duty_time',
  '出勤状态': 'attendance_status',
  '班组': 'team',
  '备注': 'remark',
  // 向后兼容旧模板（别名映射）
  '工号': 'employee_no',
  '姓名': 'employee_name',
  '所属单元': 'belong_unit',           // 别名：归属单元/所属单元
  '是否计入': 'is_counted',            // 别名：计入出勤/是否计入
  '是否计入出勤': 'is_counted',        // 别名：计入出勤/是否计入出勤
  '上班时间': 'on_duty_time',          // 别名：上班打卡时间/上班时间
  '下班时间': 'off_duty_time',         // 别名：下班打卡时间/下班时间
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

/**
 * 解析布尔值（支持多种常见格式）
 * 识别为 true: '是', '计入', '计入出勤', 'true', 'TRUE', '1', 1, true, 'y', 'yes', '√'
 * 识别为 false: '否', '不计入', 'false', 'FALSE', '0', 0, false, null, undefined, '', 'n', 'no'
 */
function parseBooleanLike(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value === 1;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    return ['是', '计入', '计入出勤', 'true', '1', 'y', 'yes', '√', '✓', '✔'].includes(normalized);
  }
  return false;
}

/**
 * 检测出勤数据是否存在列错位
 * 错位特征：is_counted 列出现出勤状态值，on_duty_time 列出现布尔值
 */
function detectAttendanceColumnMisalignment(rows: Record<string, unknown>[]): { isMisaligned: boolean; correctedCount: number } {
  if (rows.length === 0) return { isMisaligned: false, correctedCount: 0 };

  // 出勤状态值列表
  const attendanceStatusValues = ['出勤', '缺勤', '请假', '迟到', '早退', '旷工'];
  // 布尔值列表
  const booleanLikeValues = ['是', '否', '计入', '不计入', 'true', 'false', '1', '0'];

  let misalignedCount = 0;

  for (const row of rows) {
    const isCountedVal = String(row.is_counted || '').trim();
    const onDutyTimeVal = String(row.on_duty_time || '').trim();

    // 检测错位特征
    const isCountedLooksLikeStatus = attendanceStatusValues.some(v => isCountedVal.includes(v));
    const onDutyTimeLooksLikeBoolean = booleanLikeValues.some(v => onDutyTimeVal.toLowerCase() === v.toLowerCase());

    if (isCountedLooksLikeStatus && onDutyTimeLooksLikeBoolean) {
      misalignedCount++;
    }
  }

  // 如果超过30%的数据出现错位特征，认为是列错位
  const isMisaligned = misalignedCount > 0 && (misalignedCount / rows.length) > 0.3;

  return { isMisaligned, correctedCount: isMisaligned ? misalignedCount : 0 };
}

/**
 * 修正列错位的出勤数据
 * 错位时：
 * - attendance_status = is_counted (原值)
 * - is_counted = on_duty_time (原值)
 * - on_duty_time = off_duty_time (原值)
 * - off_duty_time = attendance_status (原值)
 */
function correctAttendanceColumnMisalignment(row: Record<string, unknown>): Record<string, unknown> {
  const corrected = { ...row };

  // 保存原始值
  const originalIsCounted = row.is_counted;
  const originalOnDutyTime = row.on_duty_time;
  const originalOffDutyTime = row.off_duty_time;
  const originalAttendanceStatus = row.attendance_status;

  // 修正错位
  corrected.attendance_status = originalIsCounted;
  corrected.is_counted = originalOnDutyTime;
  corrected.on_duty_time = originalOffDutyTime;
  corrected.off_duty_time = originalAttendanceStatus;

  return corrected;
}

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

    // 定义出勤模板字段顺序（与源文件一致）
    const ATTENDANCE_TEMPLATE_HEADERS = [
      '业务日期',
      '班次',
      '员工工号',
      '员工姓名',
      '归属单元',
      '实际出勤单元',
      '实际出勤SPU',
      '出勤状态',
      '计入出勤',
      '上班打卡时间',
      '下班打卡时间',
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
    const normalizedCoverMode: CoverMode = type === 'bom' ? 'full' : coverMode;

    const record = await this.db
      .insert(importRecord)
      .values({
        fileName,
        importType: type,
        coverMode: normalizedCoverMode,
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
    batchIndex?: number,
    cumulativeStats?: { totalCount: number; successCount: number; failedCount: number; ambiguityCount: number }
  ): Promise<UploadConfirmResponse> {
    this.logger.log(
      `开始导入确认: type=${type}, importRecordId=${importRecordId}, rows=${rows.length}, batchIndex=${batchIndex ?? 0}, isLastBatch=${isLastBatch ?? true}`
    );
    // 当前批次统计
    let batchSuccessCount = 0;
    let batchFailedCount = 0;
    let batchAmbiguityCount = 0;

    // 累计统计（整份文件）
    // 如果前端传了 cumulativeStats，直接使用传入的累计值，避免重复累加
    const totalStats = cumulativeStats
      ? { ...cumulativeStats }
      : { totalCount: 0, successCount: 0, failedCount: 0, ambiguityCount: 0 };
    // 只有当前端没有传入 cumulativeStats 时，才累加当前批次行数
    if (!cumulativeStats) {
      totalStats.totalCount += rows.length;
    }

    // 查询导入记录的 coverMode
    const importRecordData = await this.db
      .select({ coverMode: importRecord.coverMode })
      .from(importRecord)
      .where(eq(importRecord.id, importRecordId))
      .limit(1);
    const requestedCoverMode = importRecordData[0]?.coverMode as CoverMode || 'full';
    const normalizedCoverMode: CoverMode = type === 'bom' ? 'full' : requestedCoverMode;
    const coverMode = normalizedCoverMode;

    // 第一批导入前，按 coverMode 清理旧数据
    const isFirstBatch = batchIndex === 0 || batchIndex === undefined;
    if (isFirstBatch && normalizedCoverMode !== 'append') {
      this.logger.log(`第一批导入前清理数据: type=${type}, coverMode=${coverMode}`);
      await this.cleanupDataByCoverMode(type, normalizedCoverMode, rows);
    }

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
        batchSuccessCount = bomRows.length;
        totalStats.successCount += bomRows.length;
      } catch (err) {
        this.logger.error(
          `BOM批量导入失败: ${err instanceof Error ? err.stack : String(err)}`
        );
        batchFailedCount = rows.length;
        totalStats.failedCount += rows.length;
      }
    } else if (type === 'report') {
      try {
        // 先收集所有 productCode
        const productCodes = [...new Set(rows.map(r => (r.product_code as string) || '').filter(Boolean))];

        // 批量查询 bom_mapping，建立 productCode -> 候选SPU列表 映射
        const productCandidateMap = new Map<string, { spu: string; spuName: string }[]>();
        if (productCodes.length > 0) {
          const mappings = await this.db
            .select({ productCode: bomMapping.productCode, spu: bomMapping.spu, spuName: bomMapping.spuName })
            .from(bomMapping)
            .where(inArray(bomMapping.productCode, productCodes));
          for (const item of mappings) {
            if (!item.productCode) continue;
            const existing = productCandidateMap.get(item.productCode) || [];
            existing.push({ spu: item.spu, spuName: item.spuName || item.spu });
            productCandidateMap.set(item.productCode, existing);
          }
        }

        const reportRows = rows.map((row) => {
          const productCode = (row.product_code as string) || '';

          // 根据候选 SPU 数量判断 mappingStatus
          const candidates = productCandidateMap.get(productCode);
          let mappingStatus: 'success' | 'ambiguity' | 'failed' = 'failed';
          if (productCode && candidates && candidates.length > 0) {
            mappingStatus = candidates.length === 1 ? 'success' : 'ambiguity';
          }

          // 解析报工时间
          let reportTime: Date | null = null;
          if (row.report_time) {
            const parsedDate = new Date(String(row.report_time));
            if (!isNaN(parsedDate.getTime())) {
              reportTime = parsedDate;
            }
          }

          // 根据工位编码和工序名称计算生产单元
          const stationCode = (row.station_code as string) || null;
          const processName = (row.process_name as string) || null;
          const productionUnit = this.mapStationToUnit(stationCode, processName);

          return {
            importBatchId: importRecordId,
            reportNo: (row.report_no as string) || null,
            reportTime,
            productCode,
            productName: (row.product_name as string) || null,
            processName,
            stationCode,
            qualifiedQuantity: row.qualified_quantity
              ? parseInt(String(row.qualified_quantity), 10)
              : 0,
            employeeNo: (row.report_employee_no as string) || null,
            employeeName: (row.employee_name as string) || null,
            productionUnit,
            mappingStatus,
            extraData: row,
          };
        });

        // 统计歧义数量
        batchAmbiguityCount = reportRows.filter(r => r.mappingStatus === 'ambiguity').length;
        totalStats.ambiguityCount += batchAmbiguityCount;

        // 分批插入，每批1000条
        const BATCH_SIZE = 1000;
        for (let i = 0; i < reportRows.length; i += BATCH_SIZE) {
          const batch = reportRows.slice(i, i + BATCH_SIZE);
          await this.db.insert(rawReport).values(batch);
          this.logger.debug(`报工分批插入: ${Math.min(i + batch.length, reportRows.length)}/${reportRows.length}`);
        }
        batchSuccessCount = reportRows.length;
        totalStats.successCount += reportRows.length;
      } catch (err) {
        this.logger.error(`报工批量导入失败: ${String(err)}`);
        batchFailedCount = rows.length;
        totalStats.failedCount += rows.length;
      }
    } else if (type === 'attendance') {
      try {
        // 检测列错位
        const { isMisaligned, correctedCount } = detectAttendanceColumnMisalignment(rows);
        if (isMisaligned) {
          this.logger.warn(`检测到出勤文件列顺序错位，将自动修正 ${correctedCount} 条记录`);
        }

        const attendanceRows = rows.map((row) => {
          // 如果需要修正列错位
          const correctedRow = isMisaligned ? correctAttendanceColumnMisalignment(row) : row;

          // 先取 actual_attend_unit，若为空再取 belong_unit
          const rawUnit = (correctedRow.actual_attend_unit as string) || (correctedRow.belong_unit as string) || null;
          // 进行归一化处理
          const normalizedUnit = this.normalizeAttendanceUnit(rawUnit);

          // 将时间字符串转换为 Date 对象
          const parseTimeString = (timeStr: unknown, businessDate: string | null): Date | null => {
            if (!timeStr || !businessDate) return null;
            const time = String(timeStr).trim();
            if (!time) return null;
            // 支持格式：08:00, 8:00, 08:00:00
            const match = time.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
            if (!match) return null;
            const hours = parseInt(match[1], 10);
            const minutes = parseInt(match[2], 10);
            const seconds = match[3] ? parseInt(match[3], 10) : 0;
            const date = new Date(businessDate);
            date.setHours(hours, minutes, seconds, 0);
            return date;
          };

          const businessDate = (correctedRow.business_date as string) || null;

          return {
            importBatchId: importRecordId,
            businessDate,
            shift: (correctedRow.shift as string) || null,
            employeeNo: (correctedRow.employee_no as string) || null,
            employeeName: (correctedRow.employee_name as string) || null,
            belongUnit: (correctedRow.belong_unit as string) || null,
            actualAttendUnit: (correctedRow.actual_attend_unit as string) || null,
            actualAttendSpu: (correctedRow.actual_attend_spu as string) || null,
            attendanceStatus: (correctedRow.attendance_status as string) || null,
            isCounted: parseBooleanLike(correctedRow.is_counted),
            onDutyTime: parseTimeString(correctedRow.on_duty_time, businessDate),
            offDutyTime: parseTimeString(correctedRow.off_duty_time, businessDate),
            normalizedUnit,
            extraData: correctedRow,
          };
        });

        // 分批插入，每批1000条
        const BATCH_SIZE = 1000;
        for (let i = 0; i < attendanceRows.length; i += BATCH_SIZE) {
          const batch = attendanceRows.slice(i, i + BATCH_SIZE);
          await this.db.insert(rawAttendance).values(batch);
          this.logger.debug(`出勤分批插入: ${Math.min(i + batch.length, attendanceRows.length)}/${attendanceRows.length}`);
        }
        batchSuccessCount = attendanceRows.length;
        totalStats.successCount += attendanceRows.length;
      } catch (err) {
        this.logger.error(`出勤批量导入失败: ${String(err)}`);
        batchFailedCount = rows.length;
        totalStats.failedCount += rows.length;
      }
    }

    // 只在最后一批或单批导入时更新导入记录统计并触发数据汇总
    const shouldUpdateRecord = isLastBatch !== false;

    if (shouldUpdateRecord) {
      try {
        this.logger.log(
          `更新导入记录: importRecordId=${importRecordId}, totalCount=${totalStats.totalCount}, successCount=${totalStats.successCount}, failedCount=${totalStats.failedCount}, coverMode=${coverMode}`
        );
        await this.db
          .update(importRecord)
          .set({
            coverMode,
            status: 'success',
            totalCount: totalStats.totalCount,
            successCount: totalStats.successCount,
            failedCount: totalStats.failedCount,
            skippedCount: 0,
            ambiguityCount: totalStats.ambiguityCount,
          })
          .where(eq(importRecord.id, importRecordId));
        
        // BOM 导入完成后重建映射表
        if (type === 'bom') {
          await this.generateBomMapping();
        }
        
        // 数据导入完成后，触发数据汇总
        if (type === 'report' || type === 'attendance') {
          await this.summarizeData(type, importRecordId);
        }
      } catch (updateErr) {
        this.logger.error(
          `更新导入记录失败: importRecordId=${importRecordId}, error=${updateErr instanceof Error ? updateErr.stack : String(updateErr)}`
        );
        throw updateErr;
      }
    }

    return {
      success: batchFailedCount === 0,
      importRecordId,
      status: 'success',
      totalCount: totalStats.totalCount,
      successCount: totalStats.successCount,
      failedCount: totalStats.failedCount,
      skippedCount: 0,
      ambiguityCount: totalStats.ambiguityCount,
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

  async summarizeData(type: ImportType, importBatchId: string): Promise<void> {
    this.logger.log(`开始数据汇总: type=${type}, batchId=${importBatchId}`);

    try {
      if (type === 'report') {
        await this.summarizeReportData(importBatchId);
      } else if (type === 'attendance') {
        await this.summarizeAttendanceData(importBatchId);
      }
    } catch (err) {
      this.logger.error(
        `数据汇总失败: type=${type}, error=${err instanceof Error ? err.stack : String(err)}`
      );
    }
  }

  private async summarizeReportData(importBatchId: string): Promise<void> {
    const records = await this.db
      .select({
        reportTime: rawReport.reportTime,
        stationCode: rawReport.stationCode,
        processName: rawReport.processName,
        qualifiedQuantity: rawReport.qualifiedQuantity,
        productCode: rawReport.productCode,
        productName: rawReport.productName,
        mappingStatus: rawReport.mappingStatus,
      })
      .from(rawReport)
      .where(eq(rawReport.importBatchId, importBatchId));

    if (records.length === 0) return;

    // 批量查询 productCode -> spu/spuName 映射
    const productCodes = [...new Set(records.map(r => r.productCode).filter(Boolean))];
    const productSpuMap = new Map<string, { spu: string; spuName: string }>();
    const productCandidateMap = new Map<string, { spu: string; spuName: string }[]>();
    if (productCodes.length > 0) {
      const mappings = await this.db
        .select({ productCode: bomMapping.productCode, spu: bomMapping.spu, spuName: bomMapping.spuName })
        .from(bomMapping)
        .where(inArray(bomMapping.productCode, productCodes));
      for (const item of mappings) {
        if (!item.productCode) continue;
        // 用于唯一映射
        if (!productSpuMap.has(item.productCode)) {
          productSpuMap.set(item.productCode, { spu: item.spu, spuName: item.spuName || item.spu });
        }
        // 用于候选列表（歧义任务）
        const candidates = productCandidateMap.get(item.productCode) || [];
        candidates.push({ spu: item.spu, spuName: item.spuName || item.spu });
        productCandidateMap.set(item.productCode, candidates);
      }
    }

    // 存储单元级汇总和 SPU 级汇总（按 SPU 分别累加）
    const unitDataMap = new Map<
      string,
      { reportQuantity: number; spuQuantityMap: Map<string, { spu: string; spuName: string; qty: number }> }
    >();

    for (const record of records) {
      // 只统计映射成功的数据
      if (record.mappingStatus !== 'success') continue;

      if (!record.reportTime) continue;

      const dateStr = this.formatDateFromDate(record.reportTime);
      const unit = this.mapStationToUnit(record.stationCode, record.processName);
      if (!unit) continue;

      const key = `${dateStr}|${unit}`;
      const existing = unitDataMap.get(key);
      const qty = record.qualifiedQuantity ?? 0;

      // 从 bom_mapping 映射获取 spu 和 spuName
      const mapped = record.mappingStatus === 'success' && record.productCode
        ? productSpuMap.get(record.productCode)
        : null;

      if (existing) {
        existing.reportQuantity += qty;
        if (mapped) {
          const current = existing.spuQuantityMap.get(mapped.spu);
          if (current) {
            current.qty += qty;
          } else {
            existing.spuQuantityMap.set(mapped.spu, { spu: mapped.spu, spuName: mapped.spuName, qty });
          }
        }
      } else {
        const spuQuantityMap = new Map<string, { spu: string; spuName: string; qty: number }>();
        if (mapped) spuQuantityMap.set(mapped.spu, { spu: mapped.spu, spuName: mapped.spuName, qty });
        unitDataMap.set(key, {
          reportQuantity: qty,
          spuQuantityMap,
        });
      }
    }

    for (const [key, data] of unitDataMap) {
      const [dateStr, unit] = key.split('|');

      // 写入单元级汇总（所有 SPU 合计）
      await this.upsertUnitSummary(dateStr, unit, null, null, data.reportQuantity, 0);

      // 写入 SPU 级汇总（每个 SPU 各自的数量）
      for (const item of data.spuQuantityMap.values()) {
        await this.upsertUnitSummary(dateStr, unit, item.spu, item.spuName, item.qty, 0);
      }
    }

    // 创建歧义任务
    await this.createAmbiguityTasks(importBatchId, records, productCandidateMap);

    this.logger.log(`报工汇总完成: ${unitDataMap.size} 条汇总记录`);
  }

  private async summarizeAttendanceData(importBatchId: string): Promise<void> {
    const records = await this.db
      .select({
        businessDate: rawAttendance.businessDate,
        normalizedUnit: rawAttendance.normalizedUnit,
        actualAttendSpu: rawAttendance.actualAttendSpu,
        isCounted: rawAttendance.isCounted,
        employeeNo: rawAttendance.employeeNo,
      })
      .from(rawAttendance)
      .where(eq(rawAttendance.importBatchId, importBatchId));

    if (records.length === 0) return;

    // 存储单元级和 SPU 级出勤员工（按 SPU 分别统计）
    const unitDataMap = new Map<
      string,
      { employees: Set<string>; spuEmployeeMap: Map<string, Set<string>> }
    >();

    for (const record of records) {
      if (!record.isCounted || !record.businessDate) continue;

      // normalizedUnit 已经是归一化后的固定生产单元值，直接使用
      const unit = record.normalizedUnit;
      if (!unit) continue;

      const dateStr = record.businessDate;
      const key = `${dateStr}|${unit}`;
      const existing = unitDataMap.get(key);

      if (existing) {
        if (record.employeeNo) existing.employees.add(record.employeeNo);
        if (record.actualAttendSpu && record.employeeNo) {
          const spuEmployees = existing.spuEmployeeMap.get(record.actualAttendSpu);
          if (spuEmployees) {
            spuEmployees.add(record.employeeNo);
          } else {
            existing.spuEmployeeMap.set(record.actualAttendSpu, new Set([record.employeeNo]));
          }
        }
      } else {
        const spuEmployeeMap = new Map<string, Set<string>>();
        if (record.actualAttendSpu && record.employeeNo) {
          spuEmployeeMap.set(record.actualAttendSpu, new Set([record.employeeNo]));
        }
        unitDataMap.set(key, {
          employees: record.employeeNo ? new Set([record.employeeNo]) : new Set(),
          spuEmployeeMap,
        });
      }
    }

    // 批量查询所有涉及的 SPU 名称
    const allSpus = new Set<string>();
    for (const data of unitDataMap.values()) {
      for (const spu of data.spuEmployeeMap.keys()) {
        allSpus.add(spu);
      }
    }

    const spuNameMap = new Map<string, string>();
    if (allSpus.size > 0) {
      const spuNames = await this.db
        .select({ spu: bomMapping.spu, spuName: bomMapping.spuName })
        .from(bomMapping)
        .where(inArray(bomMapping.spu, [...allSpus]));
      for (const item of spuNames) {
        if (item.spu) spuNameMap.set(item.spu, item.spuName || item.spu);
      }
    }

    for (const [key, data] of unitDataMap) {
      const [dateStr, unit] = key.split('|');
      const attendanceCount = data.employees.size;

      // 写入单元级汇总（所有员工合计）
      await this.upsertUnitSummary(dateStr, unit, null, null, 0, attendanceCount);

      // 写入 SPU 级汇总（每个 SPU 各自的出勤人数）
      for (const [spu, spuEmployees] of data.spuEmployeeMap) {
        const spuName = spuNameMap.get(spu) || spu;
        await this.upsertUnitSummary(dateStr, unit, spu, spuName, 0, spuEmployees.size);
      }
    }

    this.logger.log(`出勤汇总完成: ${unitDataMap.size} 条汇总记录`);
  }

  private async upsertUnitSummary(
    businessDate: string,
    productionUnit: string,
    spu: string | null,
    spuName: string | null,
    reportQuantity: number,
    attendanceCount: number
  ): Promise<void> {
    const conditions = spu
      ? sql`business_date = ${businessDate} AND production_unit = ${productionUnit} AND spu = ${spu}`
      : sql`business_date = ${businessDate} AND production_unit = ${productionUnit} AND spu IS NULL`;

    const existing = await this.db
      .select({ id: unitSummary.id, reportQuantity: unitSummary.reportQuantity, attendanceCount: unitSummary.attendanceCount })
      .from(unitSummary)
      .where(conditions)
      .limit(1);

    if (existing.length > 0) {
      const newReportQty = (existing[0].reportQuantity ?? 0) + reportQuantity;
      const newAttendCnt = (existing[0].attendanceCount ?? 0) + attendanceCount;
      const status = this.calculateStatus(newReportQty, newAttendCnt);

      await this.db
        .update(unitSummary)
        .set({
          reportQuantity: newReportQty,
          attendanceCount: newAttendCnt,
          status,
        })
        .where(eq(unitSummary.id, existing[0].id));
    } else {
      const status = this.calculateStatus(reportQuantity, attendanceCount);
      await this.db.insert(unitSummary).values({
        businessDate,
        productionUnit,
        spu,
        spuName,
        reportQuantity,
        attendanceCount,
        status,
      });
    }
  }

  private calculateStatus(reportQuantity: number, attendanceCount: number): string {
    if (reportQuantity > 0) return 'normal';
    if (attendanceCount > 0) return 'abnormal';
    return 'pending';
  }

  private mapStationToUnit(stationCode: string | null, processName: string | null): string | null {
    const station = (stationCode || '').trim();
    const process = (processName || '').trim();

    // 1. 按工序名称 + 工位编码组合优先映射
    if (process === '骑行台-包装' && station.includes('T1')) return 'T1线';
    if (process === '骑行台-包装' && station.includes('T2')) return 'T2线';
    if (process === '骑行台-包装' && station.includes('T3')) return 'T3线';

    // 2. 按工序名称映射
    if (process === '焊接1') return '焊接';
    if (process === '铣1') return 'CNC';
    if (process === '打磨1') return '打磨';
    if (process === '喷粉1') return '喷粉';
    if (process === '骑行台-管套组装') return '溜丝';
    if (process === '骑行台-主梁挑选攻丝') return '溜丝';

    // 无法匹配
    return null;
  }

  /**
   * 出勤单元归一化映射
   * 将各种出勤单元名称映射为固定的9个生产单元
   */
  private normalizeAttendanceUnit(unitName: string | null): string | null {
    if (!unitName) return null;
    const normalized = unitName.trim();

    // 固定9个生产单元直接返回
    const fixedUnits = ['下料', '焊接', 'CNC', '打磨', '喷粉', '溜丝', 'T1线', 'T2线', 'T3线'];
    if (fixedUnits.includes(normalized)) {
      return normalized;
    }

    // 别名映射
    const aliasMap: Record<string, string> = {
      '裸机包装': 'T1线',
      '压装': 'T2线',
      '成品包装': 'T3线',
    };

    return aliasMap[normalized] || null;
  }

  private mapAttendanceUnitToUnit(unitName: string | null): string | null {
    return this.normalizeAttendanceUnit(unitName);
  }

  private formatDateFromDate(date: Date): string {
    const d = new Date(date);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  /**
   * 全量重建 BOM 映射表
   * BOM 为全量覆盖导入，先清空旧映射，再基于当前有效 raw_bom 全量重建
   */
  private async generateBomMapping(): Promise<void> {
    this.logger.log('开始全量重建 bom_mapping');

    // 1. 清空旧 bom_mapping
    await this.db.delete(bomMapping);

    // 2. 查询所有 raw_bom 数据
    const bomRecords = await this.db
      .select({
        subMaterialCode: rawBom.subMaterialCode,
        spu: rawBom.spu,
      })
      .from(rawBom)
      .where(eq(rawBom.isSkip, false));

    // 3. 按 productCode 分组，统计每个 productCode 对应的唯一 SPU
    const productSpuMap = new Map<string, Set<string>>();
    for (const record of bomRecords) {
      if (!record.subMaterialCode || !record.spu) continue;
      const existing = productSpuMap.get(record.subMaterialCode) || new Set<string>();
      existing.add(record.spu);
      productSpuMap.set(record.subMaterialCode, existing);
    }

    // 4. 生成 bom_mapping 数据
    const mappings: { productCode: string; spu: string; spuName: string; isUnique: boolean }[] = [];
    for (const [productCode, spuSet] of productSpuMap) {
      const isUnique = spuSet.size === 1;
      for (const spu of spuSet) {
        mappings.push({
          productCode,
          spu,
          spuName: spu, // spuName 与 spu 保持一致
          isUnique,
        });
      }
    }

    // 5. 批量插入
    if (mappings.length > 0) {
      const BATCH_SIZE = 1000;
      for (let i = 0; i < mappings.length; i += BATCH_SIZE) {
        const batch = mappings.slice(i, i + BATCH_SIZE);
        await this.db.insert(bomMapping).values(batch);
      }
    }

    this.logger.log(`bom_mapping 重建完成: ${mappings.length} 条映射`);
  }

  /**
   * 创建歧义任务
   * 对于 mappingStatus = 'ambiguity' 的记录，按 (productCode, businessDate, productionUnit) 分组创建歧义任务
   */
  private async createAmbiguityTasks(
    importBatchId: string,
    records: { reportTime: Date | null; productCode: string | null; productName: string | null; mappingStatus: string | null; qualifiedQuantity: number | null; stationCode: string | null; processName: string | null }[],
    productCandidateMap: Map<string, { spu: string; spuName: string }[]>
  ): Promise<void> {
    // 筛选出歧义记录
    const ambiguityRecords = records.filter(r => r.mappingStatus === 'ambiguity' && r.productCode);
    if (ambiguityRecords.length === 0) return;

    // 按 (productCode, businessDate, productionUnit) 分组
    const keyMap = new Map<string, {
      productCode: string;
      productName: string | null;
      businessDate: string;
      productionUnit: string;
      totalQuantity: number;
    }>();

    for (const record of ambiguityRecords) {
      if (!record.reportTime || !record.productCode) continue;
      const dateStr = this.formatDateFromDate(record.reportTime);
      const unit = this.mapStationToUnit(record.stationCode, record.processName);
      if (!unit) continue;

      const key = `${record.productCode}|${dateStr}|${unit}`;
      const existing = keyMap.get(key);
      const qty = record.qualifiedQuantity ?? 0;

      if (existing) {
        existing.totalQuantity += qty;
      } else {
        keyMap.set(key, {
          productCode: record.productCode,
          productName: record.productName,
          businessDate: dateStr,
          productionUnit: unit,
          totalQuantity: qty,
        });
      }
    }

    if (keyMap.size === 0) return;

    // 获取所有相关的 ambiguityId（如果已存在）
    const existingAmbiguity = await this.db
      .select({ id: ambiguitySplitResult.id, productCode: ambiguitySplitResult.productCode, businessDate: ambiguitySplitResult.businessDate, productionUnit: ambiguitySplitResult.productionUnit })
      .from(ambiguitySplitResult)
      .where(eq(ambiguitySplitResult.importBatchId, importBatchId));

    const existingKeyMap = new Map<string, string>();
    for (const item of existingAmbiguity) {
      const key = `${item.productCode}|${this.formatDateFromDate(item.businessDate as unknown as Date)}|${item.productionUnit}`;
      existingKeyMap.set(key, item.id);
    }

    // 创建歧义任务
    let totalPendingQuantity = 0;
    const ambiguityIds: string[] = [];

    for (const [key, data] of keyMap) {
      const candidates = productCandidateMap.get(data.productCode) || [];
      const candidateSpus = candidates.map(c => ({ spu: c.spu, spuName: c.spuName }));

      totalPendingQuantity += data.totalQuantity;

      // 检查是否已存在
      let ambiguityId = existingKeyMap.get(key);
      if (ambiguityId) {
        ambiguityIds.push(ambiguityId);
        continue;
      }

      // 插入新的歧义任务
      const result = await this.db
        .insert(ambiguitySplitResult)
        .values({
          productCode: data.productCode,
          productName: data.productName,
          businessDate: data.businessDate,
          productionUnit: data.productionUnit,
          importBatchId,
          totalQuantity: data.totalQuantity,
          candidateSpus: candidateSpus as unknown as unknown[],
          status: 'pending',
        })
        .returning({ id: ambiguitySplitResult.id });

      if (result[0]) {
        ambiguityId = result[0].id;
        ambiguityIds.push(ambiguityId);
        // 回填到 existingKeyMap，供后面更新 rawReport 使用
        existingKeyMap.set(key, ambiguityId);
      }
    }

    // 更新 rawReport 的 ambiguityId
    if (ambiguityIds.length > 0) {
      for (const record of ambiguityRecords) {
        if (!record.reportTime || !record.productCode) continue;
        const dateStr = this.formatDateFromDate(record.reportTime);
        const unit = this.mapStationToUnit(record.stationCode, record.processName);
        if (!unit) continue;

        const key = `${record.productCode}|${dateStr}|${unit}`;
        const ambiguityId = existingKeyMap.get(key);
        if (ambiguityId) {
          await this.db
            .update(rawReport)
            .set({ ambiguityId })
            .where(
              and(
                eq(rawReport.importBatchId, importBatchId),
                eq(rawReport.productCode, record.productCode),
                eq(rawReport.productionUnit, unit),
                eq(rawReport.reportTime, record.reportTime)
              )
            );
        }
      }
    }

    // 回写 importRecord 的 ambiguityCount 和 pendingSplitQuantity
    await this.db
      .update(importRecord)
      .set({
        ambiguityCount: ambiguityIds.length,
        pendingSplitQuantity: totalPendingQuantity,
      })
      .where(eq(importRecord.id, importBatchId));

    this.logger.log(`创建歧义任务完成: ${ambiguityIds.length} 个任务, 待拆分数量: ${totalPendingQuantity}`);
  }

  /**
   * 根据 coverMode 清理数据
   * - full: 清理全量数据
   * - date: 清理受影响日期范围的数据（根据当前批次的数据日期）
   * - append: 不清理
   */
  private async cleanupDataByCoverMode(
    type: ImportType,
    coverMode: CoverMode,
    rows: Record<string, unknown>[]
  ): Promise<void> {
    if (coverMode === 'append') {
      return; // 追加模式不清理
    }

    if (type === 'bom') {
      // BOM 导入：full 模式清理全量 raw_bom 和 bom_mapping
      if (coverMode === 'full') {
        this.logger.log('BOM full 模式：清理全量 raw_bom 和 bom_mapping');
        await this.db.delete(rawBom);
        await this.db.delete(bomMapping);
      }
    } else if (type === 'report') {
      // 报工导入：按日期范围清理
      if (coverMode === 'full') {
        this.logger.log('报工 full 模式：清理全量 raw_report，重置 unit_summary 报工数量');
        await this.db.delete(rawReport);
        await this.db.delete(ambiguitySplitResult);
        // 重置所有 unit_summary 的报工数量为0，保留出勤数据，根据出勤数重算 status
        await this.db
          .update(unitSummary)
          .set({
            reportQuantity: 0,
            status: sql`CASE WHEN ${unitSummary.attendanceCount} > 0 THEN 'abnormal' ELSE 'pending' END`,
          });
      } else if (coverMode === 'date') {
        // 从当前批次 rows 中提取日期范围
        const dates = [...new Set(rows.map(r => {
          const reportTime = r.report_time;
          if (reportTime) {
            const parsedDate = new Date(String(reportTime));
            if (!isNaN(parsedDate.getTime())) {
              return this.formatDateFromDate(parsedDate);
            }
          }
          return null;
        }).filter(Boolean))] as string[];
        
        if (dates.length > 0) {
          this.logger.log(`报工 date 模式：清理日期 ${dates.join(',')} 的报工数据`);
          for (const date of dates) {
            // 清理这些日期的原始报工数据
            await this.db
              .delete(rawReport)
              .where(sql`DATE(${rawReport.reportTime}) = ${date}`);
            // 重置这些日期的 unit_summary 报工数量为0，保留出勤数据，根据出勤数重算 status
            await this.db
              .update(unitSummary)
              .set({
                reportQuantity: 0,
                status: sql`CASE WHEN ${unitSummary.attendanceCount} > 0 THEN 'abnormal' ELSE 'pending' END`,
              })
              .where(eq(unitSummary.businessDate, date));
            // 清理这些日期的歧义任务
            await this.db
              .delete(ambiguitySplitResult)
              .where(eq(ambiguitySplitResult.businessDate, date));
          }
        }
      }
      // 报工导入后，需要重新汇总受影响日期的出勤数据（因为 unit_summary 被重置了）
      await this.resummarizeAttendanceForDates(rows, type);
    } else if (type === 'attendance') {
      // 出勤导入：按日期范围清理
      if (coverMode === 'full') {
        this.logger.log('出勤 full 模式：清理全量 raw_attendance 和 unit_summary 出勤数据');
        await this.db.delete(rawAttendance);
        // 清理 unit_summary 中的出勤计数（重置为0），根据报工数重算 status
        await this.db
          .update(unitSummary)
          .set({
            attendanceCount: 0,
            status: sql`CASE WHEN ${unitSummary.reportQuantity} > 0 THEN 'normal' ELSE 'pending' END`,
          });
      } else if (coverMode === 'date') {
        // 从当前批次 rows 中提取日期范围
        const dates = [...new Set(rows.map(r => r.business_date).filter(Boolean))] as string[];
        
        if (dates.length > 0) {
          this.logger.log(`出勤 date 模式：清理日期 ${dates.join(',')} 的出勤数据`);
          for (const date of dates) {
            // 清理这些日期的原始出勤数据
            await this.db
              .delete(rawAttendance)
              .where(eq(rawAttendance.businessDate, date));
            // 清理这些日期的 unit_summary 出勤计数，根据报工数重算 status
            await this.db
              .update(unitSummary)
              .set({
                attendanceCount: 0,
                status: sql`CASE WHEN ${unitSummary.reportQuantity} > 0 THEN 'normal' ELSE 'pending' END`,
              })
              .where(eq(unitSummary.businessDate, date));
          }
        }
      }
    }
  }

  /**
   * 重新汇总指定日期的出勤数据
   * 在报工导入清理后调用，确保出勤数据不被抹掉
   */
  private async resummarizeAttendanceForDates(
    rows: Record<string, unknown>[],
    type: ImportType
  ): Promise<void> {
    if (type !== 'report') return;

    // 从 rows 中提取日期范围
    const dates = [...new Set(rows.map(r => {
      const reportTime = r.report_time;
      if (reportTime) {
        const parsedDate = new Date(String(reportTime));
        if (!isNaN(parsedDate.getTime())) {
          return this.formatDateFromDate(parsedDate);
        }
      }
      return null;
    }).filter(Boolean))] as string[];

    if (dates.length === 0) return;

    this.logger.log(`重新汇总出勤数据: 日期 ${dates.join(',')}`);

    // 先清零这些日期的 attendanceCount，避免重复累加，根据报工数重算 status
    await this.db
      .update(unitSummary)
      .set({
        attendanceCount: 0,
        status: sql`CASE WHEN ${unitSummary.reportQuantity} > 0 THEN 'normal' ELSE 'pending' END`,
      })
      .where(inArray(unitSummary.businessDate, dates));
    this.logger.log(`已清零 ${dates.join(',')} 的 attendanceCount 并重算 status`);

    // 查询这些日期的所有出勤记录
    const records = await this.db
      .select({
        businessDate: rawAttendance.businessDate,
        normalizedUnit: rawAttendance.normalizedUnit,
        actualAttendSpu: rawAttendance.actualAttendSpu,
        isCounted: rawAttendance.isCounted,
        employeeNo: rawAttendance.employeeNo,
      })
      .from(rawAttendance)
      .where(inArray(rawAttendance.businessDate, dates));

    if (records.length === 0) {
      this.logger.log('没有需要重新汇总的出勤记录');
      return;
    }

    // 存储单元级和 SPU 级出勤员工
    const unitDataMap = new Map<
      string,
      { employees: Set<string>; spuEmployeeMap: Map<string, Set<string>> }
    >();

    for (const record of records) {
      if (!record.isCounted || !record.businessDate) continue;

      const unit = this.mapAttendanceUnitToUnit(record.normalizedUnit);
      if (!unit) continue;

      const dateStr = record.businessDate;
      const key = `${dateStr}|${unit}`;
      const existing = unitDataMap.get(key);

      if (existing) {
        if (record.employeeNo) existing.employees.add(record.employeeNo);
        if (record.actualAttendSpu && record.employeeNo) {
          const spuEmployees = existing.spuEmployeeMap.get(record.actualAttendSpu);
          if (spuEmployees) {
            spuEmployees.add(record.employeeNo);
          } else {
            existing.spuEmployeeMap.set(record.actualAttendSpu, new Set([record.employeeNo]));
          }
        }
      } else {
        const spuEmployeeMap = new Map<string, Set<string>>();
        if (record.actualAttendSpu && record.employeeNo) {
          spuEmployeeMap.set(record.actualAttendSpu, new Set([record.employeeNo]));
        }
        unitDataMap.set(key, {
          employees: record.employeeNo ? new Set([record.employeeNo]) : new Set(),
          spuEmployeeMap,
        });
      }
    }

    // 批量查询所有涉及的 SPU 名称
    const allSpus = new Set<string>();
    for (const data of unitDataMap.values()) {
      for (const spu of data.spuEmployeeMap.keys()) {
        allSpus.add(spu);
      }
    }

    const spuNameMap = new Map<string, string>();
    if (allSpus.size > 0) {
      const spuNames = await this.db
        .select({ spu: bomMapping.spu, spuName: bomMapping.spuName })
        .from(bomMapping)
        .where(inArray(bomMapping.spu, [...allSpus]));
      for (const item of spuNames) {
        if (item.spu) spuNameMap.set(item.spu, item.spuName || item.spu);
      }
    }

    // 重新写入汇总数据（attendanceCount）
    for (const [key, data] of unitDataMap) {
      const [dateStr, unit] = key.split('|');
      const attendanceCount = data.employees.size;

      // 写入单元级汇总
      await this.upsertUnitSummary(dateStr, unit, null, null, 0, attendanceCount);

      // 写入 SPU 级汇总
      for (const [spu, spuEmployees] of data.spuEmployeeMap) {
        const spuName = spuNameMap.get(spu) || spu;
        await this.upsertUnitSummary(dateStr, unit, spu, spuName, 0, spuEmployees.size);
      }
    }

    this.logger.log(`出勤数据重新汇总完成: ${unitDataMap.size} 条记录`);
  }

  /**
   * 全量重建 unit_summary 表
   * 基于当前 raw_report、raw_attendance、bom_mapping、ambiguity_split_result 重新生成汇总数据
   * 用于清理历史脏数据或修复数据不一致问题
   */
  async rebuildUnitSummary(): Promise<{
    success: boolean;
    message: string;
    reportSummaryCount: number;
    attendanceSummaryCount: number;
    ambiguitySummaryCount: number;
  }> {
    this.logger.log('开始全量重建 unit_summary 表');

    try {
      // 1. 清空 unit_summary 表
      await this.db.delete(unitSummary);
      this.logger.log('已清空 unit_summary 表');

      // 2. 重新汇总所有报工数据（只统计 mappingStatus = success 且非歧义拆分的记录）
      // 注意：ambiguityId 不为空的记录表示来自歧义拆分，这些记录已从 ambiguity_split_result 汇总，避免重复计数
      const reportRecords = await this.db
        .select({
          reportTime: rawReport.reportTime,
          stationCode: rawReport.stationCode,
          processName: rawReport.processName,
          qualifiedQuantity: rawReport.qualifiedQuantity,
          productCode: rawReport.productCode,
          mappingStatus: rawReport.mappingStatus,
          importBatchId: rawReport.importBatchId,
        })
        .from(rawReport)
        .where(
          and(
            eq(rawReport.mappingStatus, 'success'),
            sql`${rawReport.ambiguityId} IS NULL`
          )
        );

      // 批量查询 productCode -> spu 映射
      const productCodes = [...new Set(reportRecords.map(r => r.productCode).filter(Boolean))];
      const productSpuMap = new Map<string, { spu: string; spuName: string }>();
      if (productCodes.length > 0) {
        const mappings = await this.db
          .select({ productCode: bomMapping.productCode, spu: bomMapping.spu, spuName: bomMapping.spuName })
          .from(bomMapping)
          .where(inArray(bomMapping.productCode, productCodes));
        for (const item of mappings) {
          if (!item.productCode) continue;
          if (!productSpuMap.has(item.productCode)) {
            productSpuMap.set(item.productCode, { spu: item.spu, spuName: item.spuName || item.spu });
          }
        }
      }

      // 汇总报工数据
      const reportDataMap = new Map<
        string,
        { reportQuantity: number; spuQuantityMap: Map<string, { spu: string; spuName: string; qty: number }> }
      >();

      for (const record of reportRecords) {
        if (!record.reportTime) continue;
        const dateStr = this.formatDateFromDate(record.reportTime);
        const unit = this.mapStationToUnit(record.stationCode, record.processName);
        if (!unit) continue;

        const key = `${dateStr}|${unit}`;
        const qty = record.qualifiedQuantity ?? 0;
        const mapped = record.productCode ? productSpuMap.get(record.productCode) : null;

        const existing = reportDataMap.get(key);
        if (existing) {
          existing.reportQuantity += qty;
          if (mapped) {
            const current = existing.spuQuantityMap.get(mapped.spu);
            if (current) {
              current.qty += qty;
            } else {
              existing.spuQuantityMap.set(mapped.spu, { spu: mapped.spu, spuName: mapped.spuName, qty });
            }
          }
        } else {
          const spuQuantityMap = new Map<string, { spu: string; spuName: string; qty: number }>();
          if (mapped) spuQuantityMap.set(mapped.spu, { spu: mapped.spu, spuName: mapped.spuName, qty });
          reportDataMap.set(key, { reportQuantity: qty, spuQuantityMap });
        }
      }

      // 写入报工汇总
      let reportSummaryCount = 0;
      for (const [key, data] of reportDataMap) {
        const [dateStr, unit] = key.split('|');
        await this.upsertUnitSummary(dateStr, unit, null, null, data.reportQuantity, 0);
        reportSummaryCount++;
        for (const item of data.spuQuantityMap.values()) {
          await this.upsertUnitSummary(dateStr, unit, item.spu, item.spuName, item.qty, 0);
          reportSummaryCount++;
        }
      }
      this.logger.log(`报工汇总完成: ${reportSummaryCount} 条记录`);

      // 3. 汇总已完成的歧义拆分数据
      const completedAmbiguity = await this.db
        .select({
          businessDate: ambiguitySplitResult.businessDate,
          productionUnit: ambiguitySplitResult.productionUnit,
          splitDetails: ambiguitySplitResult.splitDetails,
        })
        .from(ambiguitySplitResult)
        .where(eq(ambiguitySplitResult.status, 'completed'));

      let ambiguitySummaryCount = 0;
      for (const ambiguity of completedAmbiguity) {
        if (!ambiguity.businessDate || !ambiguity.productionUnit || !ambiguity.splitDetails) continue;

        const details = ambiguity.splitDetails as Array<{ spu: string; quantity: number }>;
        const totalQuantity = details.reduce((sum, d) => sum + (d.quantity || 0), 0);

        // 查询 SPU 名称
        const spus = [...new Set(details.map(d => d.spu))];
        const spuNameMap = new Map<string, string>();
        if (spus.length > 0) {
          const spuRows = await this.db
            .select({ spu: bomMapping.spu, spuName: bomMapping.spuName })
            .from(bomMapping)
            .where(inArray(bomMapping.spu, spus));
          for (const item of spuRows) {
            if (item.spu) spuNameMap.set(item.spu, item.spuName || item.spu);
          }
        }

        // 更新 SPU 明细
        for (const detail of details) {
          const spuName = spuNameMap.get(detail.spu) || detail.spu;
          await this.upsertUnitSummary(
            ambiguity.businessDate,
            ambiguity.productionUnit,
            detail.spu,
            spuName,
            detail.quantity,
            0
          );
          ambiguitySummaryCount++;
        }

        // 更新单元汇总
        await this.upsertUnitSummary(
          ambiguity.businessDate,
          ambiguity.productionUnit,
          null,
          null,
          totalQuantity,
          0
        );
      }
      this.logger.log(`歧义拆分汇总完成: ${ambiguitySummaryCount} 条记录`);

      // 4. 重新汇总所有出勤数据
      const attendanceRecords = await this.db
        .select({
          businessDate: rawAttendance.businessDate,
          normalizedUnit: rawAttendance.normalizedUnit,
          actualAttendSpu: rawAttendance.actualAttendSpu,
          isCounted: rawAttendance.isCounted,
          employeeNo: rawAttendance.employeeNo,
        })
        .from(rawAttendance);

      const attendanceDataMap = new Map<
        string,
        { employees: Set<string>; spuEmployeeMap: Map<string, Set<string>> }
      >();

      for (const record of attendanceRecords) {
        if (!record.isCounted || !record.businessDate) continue;
        const unit = this.mapAttendanceUnitToUnit(record.normalizedUnit);
        if (!unit) continue;

        const key = `${record.businessDate}|${unit}`;
        const existing = attendanceDataMap.get(key);

        if (existing) {
          if (record.employeeNo) existing.employees.add(record.employeeNo);
          if (record.actualAttendSpu && record.employeeNo) {
            const spuEmployees = existing.spuEmployeeMap.get(record.actualAttendSpu);
            if (spuEmployees) {
              spuEmployees.add(record.employeeNo);
            } else {
              existing.spuEmployeeMap.set(record.actualAttendSpu, new Set([record.employeeNo]));
            }
          }
        } else {
          const spuEmployeeMap = new Map<string, Set<string>>();
          if (record.actualAttendSpu && record.employeeNo) {
            spuEmployeeMap.set(record.actualAttendSpu, new Set([record.employeeNo]));
          }
          attendanceDataMap.set(key, {
            employees: record.employeeNo ? new Set([record.employeeNo]) : new Set(),
            spuEmployeeMap,
          });
        }
      }

      // 查询 SPU 名称
      const allSpus = new Set<string>();
      for (const data of attendanceDataMap.values()) {
        for (const spu of data.spuEmployeeMap.keys()) {
          allSpus.add(spu);
        }
      }
      const spuNameMap = new Map<string, string>();
      if (allSpus.size > 0) {
        const spuNames = await this.db
          .select({ spu: bomMapping.spu, spuName: bomMapping.spuName })
          .from(bomMapping)
          .where(inArray(bomMapping.spu, [...allSpus]));
        for (const item of spuNames) {
          if (item.spu) spuNameMap.set(item.spu, item.spuName || item.spu);
        }
      }

      // 写入出勤汇总
      let attendanceSummaryCount = 0;
      for (const [key, data] of attendanceDataMap) {
        const [dateStr, unit] = key.split('|');
        const attendanceCount = data.employees.size;
        await this.upsertUnitSummary(dateStr, unit, null, null, 0, attendanceCount);
        attendanceSummaryCount++;
        for (const [spu, spuEmployees] of data.spuEmployeeMap) {
          const spuName = spuNameMap.get(spu) || spu;
          await this.upsertUnitSummary(dateStr, unit, spu, spuName, 0, spuEmployees.size);
          attendanceSummaryCount++;
        }
      }
      this.logger.log(`出勤汇总完成: ${attendanceSummaryCount} 条记录`);

      this.logger.log('全量重建 unit_summary 完成');

      return {
        success: true,
        message: '全量重建完成',
        reportSummaryCount,
        attendanceSummaryCount,
        ambiguitySummaryCount,
      };
    } catch (err) {
      this.logger.error(`全量重建失败: ${err instanceof Error ? err.stack : String(err)}`);
      throw err;
    }
  }
}
