/* eslint-disable */
/** auto generated, do not edit */
import { pgTable, index, pgPolicy, uuid, varchar, integer, doublePrecision, boolean, jsonb, date, uniqueIndex, text, customType } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"

export const userProfile = customType<{
  data: string;
  driverData: string;
}>({
  dataType() {
    return 'user_profile';
  },
  toDriver(value: string) {
    return sql`ROW(${value})::user_profile`;
  },
  fromDriver(value: string) {
    const [userId] = value.slice(1, -1).split(',');
    return userId.trim();
  },
});

export type FileAttachment = {
  bucket_id: string;
  file_path: string;
};

export const fileAttachment = customType<{
  data: FileAttachment;
  driverData: string;
}>({
  dataType() {
    return 'file_attachment';
  },
  toDriver(value: FileAttachment) {
    return sql`ROW(${value.bucket_id},${value.file_path})::file_attachment`;
  },
  fromDriver(value: string): FileAttachment {
    const [bucketId, filePath] = value.slice(1, -1).split(',');
    return { bucket_id: bucketId.trim(), file_path: filePath.trim() };
  },
});

/** Escape single quotes in SQL string literals */
function escapeLiteral(str: string): string {
  return `'${str.replace(/'/g, "''")}'`;
}

export const userProfileArray = customType<{
  data: string[];
  driverData: string;
}>({
  dataType() {
    return 'user_profile[]';
  },
  toDriver(value: string[]) {
    if (!value || value.length === 0) {
      return sql`'{}'::user_profile[]`;
    }
    const elements = value.map(id => `ROW(${escapeLiteral(id)})::user_profile`).join(',');
    return sql.raw(`ARRAY[${elements}]::user_profile[]`);
  },
  fromDriver(value: string): string[] {
    if (!value || value === '{}') return [];
    const inner = value.slice(1, -1);
    const matches = inner.match(/\([^)]*\)/g) || [];
    return matches.map(m => m.slice(1, -1).split(',')[0].trim());
  },
});

export const fileAttachmentArray = customType<{
  data: FileAttachment[];
  driverData: string;
}>({
  dataType() {
    return 'file_attachment[]';
  },
  toDriver(value: FileAttachment[]) {
    if (!value || value.length === 0) {
      return sql`'{}'::file_attachment[]`;
    }
    const elements = value.map(f =>
      `ROW(${escapeLiteral(f.bucket_id)},${escapeLiteral(f.file_path)})::file_attachment`
    ).join(',');
    return sql.raw(`ARRAY[${elements}]::file_attachment[]`);
  },
  fromDriver(value: string): FileAttachment[] {
    if (!value || value === '{}') return [];
    const inner = value.slice(1, -1);
    const matches = inner.match(/\([^)]*\)/g) || [];
    return matches.map(m => {
      const [bucketId, filePath] = m.slice(1, -1).split(',');
      return { bucket_id: bucketId.trim(), file_path: filePath.trim() };
    });
  },
});

export const customTimestamptz = customType<{
  data: Date;
  driverData: string;
  config: { precision?: number};
}>({
  dataType(config) {
    const precision = typeof config?.precision !== 'undefined'
      ? ` (${config.precision})`
      : '';
    return `timestamptz${precision}`;
  },
  toDriver(value: Date | string | number){
    if(value == null) return value as any;
    if (typeof value === 'number') {
      return new Date(value).toISOString();
    }
    if(typeof value === 'string') {
      return value;
    }
    if (value instanceof Date) {
      return value.toISOString();
    }
    throw new Error('Invalid timestamp value');
  },
  fromDriver(value: string | Date): Date {
    if(value instanceof Date) return value;
    return new Date(value);
  },
});

export const rawBom = pgTable("raw_bom", {
  id: uuid().defaultRandom().notNull(),
  spu: varchar({ length: 255 }),
  sku: varchar({ length: 255 }),
  bomLevel: integer("bom_level"),
  subMaterialCode: varchar("sub_material_code", { length: 255 }),
  materialName: varchar("material_name", { length: 255 }),
  specModel: varchar("spec_model", { length: 255 }),
  bomVersion: varchar("bom_version", { length: 255 }),
  dataStatus: varchar("data_status", { length: 255 }),
  unit: varchar({ length: 255 }),
  dosage: doublePrecision(),
  subType: varchar("sub_type", { length: 255 }),
  isSkip: boolean("is_skip").default(false),
  importBatchId: varchar("import_batch_id", { length: 255 }),
  /**
   * BOM扩展字段
   *
   * @type { standard_dosage: number; actual_quantity: number; auxiliary_attr: string; dosage_type: string; fixed_loss: number; variable_loss_rate: number; replacement_strategy: string; replacement_method: string; replacement_main: string; effective_date: string; expiry_date: string; remark: string; has_by_product: boolean; min_order_quantity: number; standard_sub_dosage: number; actual_sub_dosage: number; dosage_denominator: number }
   */
  extraData: jsonb("extra_data"),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz('_created_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
  // System field: Creator (auto-filled, do not modify)
  createdBy: userProfile("_created_by"),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz('_updated_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
  // System field: Updater (auto-filled, do not modify)
  updatedBy: userProfile("_updated_by"),
}, (table) => [
  index("idx_raw_bom_import_batch").using("btree", table.importBatchId.asc().nullsLast().op("text_ops")),
  index("idx_raw_bom_spu").using("btree", table.spu.asc().nullsLast().op("text_ops")),
  pgPolicy("service_role_bypass_policy", { as: "permissive", for: "all", to: ["service_role_workspace_aadj2zcvucinw"], using: sql`true` }),
  pgPolicy("修改全部数据", { as: "permissive", for: "all", to: ["authenticated_workspace_aadj2zcvucinw"] }),
  pgPolicy("查看全部数据", { as: "permissive", for: "select", to: ["anon_workspace_aadj2zcvucinw", "authenticated_workspace_aadj2zcvucinw"] }),
  pgPolicy("修改本人数据", { as: "permissive", for: "all", to: ["authenticated_workspace_aadj2zcvucinw"] }),
]);

export const rawReport = pgTable("raw_report", {
  id: uuid().defaultRandom().notNull(),
  reportNo: varchar("report_no", { length: 255 }),
  reportTime: customTimestamptz('report_time'),
  productCode: varchar("product_code", { length: 255 }),
  productName: varchar("product_name", { length: 255 }),
  processName: varchar("process_name", { length: 255 }),
  stationCode: varchar("station_code", { length: 255 }),
  qualifiedQuantity: integer("qualified_quantity").default(0),
  employeeNo: varchar("employee_no", { length: 255 }),
  employeeName: varchar("employee_name", { length: 255 }),
  productionUnit: varchar("production_unit", { length: 255 }),
  mappingStatus: varchar("mapping_status", { length: 255 }),
  ambiguityId: varchar("ambiguity_id", { length: 255 }),
  importBatchId: varchar("import_batch_id", { length: 255 }),
  /**
   * 报工扩展字段
   *
   * @type { production_order_no: string; dispatch_order_no: string; process_no: string; station_name: string; unqualified_quantity: number; spec_model: string; turnover_box_no: string; turnover_box_record_no: string }
   */
  extraData: jsonb("extra_data"),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz('_created_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
  // System field: Creator (auto-filled, do not modify)
  createdBy: userProfile("_created_by"),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz('_updated_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
  // System field: Updater (auto-filled, do not modify)
  updatedBy: userProfile("_updated_by"),
}, (table) => [
  index("idx_raw_report_import_batch").using("btree", table.importBatchId.asc().nullsLast().op("text_ops")),
  index("idx_raw_report_mapping_status").using("btree", table.mappingStatus.asc().nullsLast().op("text_ops")),
  index("idx_raw_report_production_unit").using("btree", table.productionUnit.asc().nullsLast().op("text_ops")),
  pgPolicy("service_role_bypass_policy", { as: "permissive", for: "all", to: ["service_role_workspace_aadj2zcvucinw"], using: sql`true` }),
  pgPolicy("修改全部数据", { as: "permissive", for: "all", to: ["authenticated_workspace_aadj2zcvucinw"] }),
  pgPolicy("查看全部数据", { as: "permissive", for: "select", to: ["anon_workspace_aadj2zcvucinw", "authenticated_workspace_aadj2zcvucinw"] }),
  pgPolicy("修改本人数据", { as: "permissive", for: "all", to: ["authenticated_workspace_aadj2zcvucinw"] }),
]);

export const rawAttendance = pgTable("raw_attendance", {
  id: uuid().defaultRandom().notNull(),
  businessDate: date("business_date"),
  shift: varchar({ length: 255 }),
  employeeNo: varchar("employee_no", { length: 255 }),
  employeeName: varchar("employee_name", { length: 255 }),
  belongUnit: varchar("belong_unit", { length: 255 }),
  actualAttendUnit: varchar("actual_attend_unit", { length: 255 }),
  actualAttendSpu: varchar("actual_attend_spu", { length: 255 }),
  isCounted: boolean("is_counted").default(false),
  onDutyTime: customTimestamptz('on_duty_time'),
  offDutyTime: customTimestamptz('off_duty_time'),
  normalizedUnit: varchar("normalized_unit", { length: 255 }),
  attendanceStatus: varchar("attendance_status", { length: 255 }),
  importBatchId: varchar("import_batch_id", { length: 255 }),
  /**
   * 出勤扩展字段
   *
   * @type { team: string; remark: string }
   */
  extraData: jsonb("extra_data"),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz('_created_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
  // System field: Creator (auto-filled, do not modify)
  createdBy: userProfile("_created_by"),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz('_updated_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
  // System field: Updater (auto-filled, do not modify)
  updatedBy: userProfile("_updated_by"),
}, (table) => [
  index("idx_raw_attendance_business_date").using("btree", table.businessDate.asc().nullsLast().op("date_ops")),
  index("idx_raw_attendance_import_batch").using("btree", table.importBatchId.asc().nullsLast().op("text_ops")),
  index("idx_raw_attendance_normalized_unit").using("btree", table.normalizedUnit.asc().nullsLast().op("text_ops")),
  pgPolicy("service_role_bypass_policy", { as: "permissive", for: "all", to: ["service_role_workspace_aadj2zcvucinw"], using: sql`true` }),
  pgPolicy("修改全部数据", { as: "permissive", for: "all", to: ["authenticated_workspace_aadj2zcvucinw"] }),
  pgPolicy("查看全部数据", { as: "permissive", for: "select", to: ["anon_workspace_aadj2zcvucinw", "authenticated_workspace_aadj2zcvucinw"] }),
  pgPolicy("修改本人数据", { as: "permissive", for: "all", to: ["authenticated_workspace_aadj2zcvucinw"] }),
]);

export const bomMapping = pgTable("bom_mapping", {
  id: uuid().defaultRandom().notNull(),
  productCode: varchar("product_code", { length: 255 }).notNull(),
  spu: varchar({ length: 255 }).notNull(),
  spuName: varchar("spu_name", { length: 255 }),
  isUnique: boolean("is_unique").default(true),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz('_created_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
  // System field: Creator (auto-filled, do not modify)
  createdBy: userProfile("_created_by"),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz('_updated_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
  // System field: Updater (auto-filled, do not modify)
  updatedBy: userProfile("_updated_by"),
}, (table) => [
  index("idx_bom_mapping_product_code").using("btree", table.productCode.asc().nullsLast().op("text_ops")),
  uniqueIndex("idx_bom_mapping_product_spu").using("btree", table.productCode.asc().nullsLast().op("text_ops"), table.spu.asc().nullsLast().op("text_ops")),
  pgPolicy("service_role_bypass_policy", { as: "permissive", for: "all", to: ["service_role_workspace_aadj2zcvucinw"], using: sql`true` }),
  pgPolicy("修改全部数据", { as: "permissive", for: "all", to: ["authenticated_workspace_aadj2zcvucinw"] }),
  pgPolicy("查看全部数据", { as: "permissive", for: "select", to: ["anon_workspace_aadj2zcvucinw", "authenticated_workspace_aadj2zcvucinw"] }),
  pgPolicy("修改本人数据", { as: "permissive", for: "all", to: ["authenticated_workspace_aadj2zcvucinw"] }),
]);

export const unitSummary = pgTable("unit_summary", {
  id: uuid().defaultRandom().notNull(),
  businessDate: date("business_date").notNull(),
  productionUnit: varchar("production_unit", { length: 255 }).notNull(),
  spu: varchar({ length: 255 }),
  spuName: varchar("spu_name", { length: 255 }),
  reportQuantity: integer("report_quantity").default(0),
  attendanceCount: integer("attendance_count").default(0),
  status: varchar({ length: 255 }),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz('_created_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
  // System field: Creator (auto-filled, do not modify)
  createdBy: userProfile("_created_by"),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz('_updated_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
  // System field: Updater (auto-filled, do not modify)
  updatedBy: userProfile("_updated_by"),
}, (table) => [
  index("idx_unit_summary_date").using("btree", table.businessDate.asc().nullsLast().op("date_ops")),
  index("idx_unit_summary_unit_date").using("btree", table.productionUnit.asc().nullsLast().op("date_ops"), table.businessDate.asc().nullsLast().op("date_ops")),
  pgPolicy("service_role_bypass_policy", { as: "permissive", for: "all", to: ["service_role_workspace_aadj2zcvucinw"], using: sql`true` }),
  pgPolicy("修改全部数据", { as: "permissive", for: "all", to: ["authenticated_workspace_aadj2zcvucinw"] }),
  pgPolicy("查看全部数据", { as: "permissive", for: "select", to: ["anon_workspace_aadj2zcvucinw", "authenticated_workspace_aadj2zcvucinw"] }),
  pgPolicy("修改本人数据", { as: "permissive", for: "all", to: ["authenticated_workspace_aadj2zcvucinw"] }),
]);

export const exceptionRecord = pgTable("exception_record", {
  id: uuid().defaultRandom().notNull(),
  exceptionType: varchar("exception_type", { length: 255 }).notNull(),
  severity: varchar({ length: 255 }).notNull(),
  sourceTable: varchar("source_table", { length: 255 }),
  sourceId: varchar("source_id", { length: 255 }),
  description: text(),
  productionUnit: varchar("production_unit", { length: 255 }),
  businessDate: date("business_date"),
  status: varchar({ length: 255 }).default('pending'),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz('_created_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
  // System field: Creator (auto-filled, do not modify)
  createdBy: userProfile("_created_by"),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz('_updated_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
  // System field: Updater (auto-filled, do not modify)
  updatedBy: userProfile("_updated_by"),
}, (table) => [
  index("idx_exception_type").using("btree", table.exceptionType.asc().nullsLast().op("text_ops")),
  index("idx_exception_unit").using("btree", table.productionUnit.asc().nullsLast().op("text_ops")),
  pgPolicy("service_role_bypass_policy", { as: "permissive", for: "all", to: ["service_role_workspace_aadj2zcvucinw"], using: sql`true` }),
  pgPolicy("修改全部数据", { as: "permissive", for: "all", to: ["authenticated_workspace_aadj2zcvucinw"] }),
  pgPolicy("查看全部数据", { as: "permissive", for: "select", to: ["anon_workspace_aadj2zcvucinw", "authenticated_workspace_aadj2zcvucinw"] }),
  pgPolicy("修改本人数据", { as: "permissive", for: "all", to: ["authenticated_workspace_aadj2zcvucinw"] }),
]);

export const importRecord = pgTable("import_record", {
  id: uuid().defaultRandom().notNull(),
  fileName: varchar("file_name", { length: 255 }).notNull(),
  importType: varchar("import_type", { length: 255 }).notNull(),
  coverMode: varchar("cover_mode", { length: 255 }).default('full'),
  status: varchar({ length: 255 }).default('uploading'),
  totalCount: integer("total_count").default(0),
  successCount: integer("success_count").default(0),
  failedCount: integer("failed_count").default(0),
  skippedCount: integer("skipped_count").default(0),
  ambiguityCount: integer("ambiguity_count").default(0),
  pendingSplitQuantity: integer("pending_split_quantity").default(0),
  completedSplitQuantity: integer("completed_split_quantity").default(0),
  failedReason: text("failed_reason"),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz('_created_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
  // System field: Creator (auto-filled, do not modify)
  createdBy: userProfile("_created_by"),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz('_updated_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
  // System field: Updater (auto-filled, do not modify)
  updatedBy: userProfile("_updated_by"),
}, (table) => [
  index("idx_import_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
  index("idx_import_type").using("btree", table.importType.asc().nullsLast().op("text_ops")),
  pgPolicy("service_role_bypass_policy", { as: "permissive", for: "all", to: ["service_role_workspace_aadj2zcvucinw"], using: sql`true` }),
  pgPolicy("修改全部数据", { as: "permissive", for: "all", to: ["authenticated_workspace_aadj2zcvucinw"] }),
  pgPolicy("查看全部数据", { as: "permissive", for: "select", to: ["anon_workspace_aadj2zcvucinw", "authenticated_workspace_aadj2zcvucinw"] }),
  pgPolicy("修改本人数据", { as: "permissive", for: "all", to: ["authenticated_workspace_aadj2zcvucinw"] }),
]);

export const ambiguitySplitResult = pgTable("ambiguity_split_result", {
  id: uuid().defaultRandom().notNull(),
  productCode: varchar("product_code", { length: 255 }).notNull(),
  productName: varchar("product_name", { length: 255 }),
  businessDate: date("business_date"),
  productionUnit: varchar("production_unit", { length: 255 }),
  importBatchId: varchar("import_batch_id", { length: 255 }),
  totalQuantity: integer("total_quantity").default(0).notNull(),
  /**
   * @type Array<{ spu: string; spu_name: string }> @description 候选SPU列表
   */
  candidateSpus: jsonb("candidate_spus").notNull(),
  /**
   * @type Array<{ spu: string; quantity: number }> @description 拆分明细
   */
  splitDetails: jsonb("split_details"),
  status: varchar({ length: 255 }).default('pending'),
  confirmedBy: userProfile("confirmed_by"),
  confirmedAt: customTimestamptz('confirmed_at'),
  remark: text(),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz('_created_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
  // System field: Creator (auto-filled, do not modify)
  createdBy: userProfile("_created_by"),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz('_updated_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
  // System field: Updater (auto-filled, do not modify)
  updatedBy: userProfile("_updated_by"),
}, (table) => [
  index("idx_ambiguity_product_code").using("btree", table.productCode.asc().nullsLast().op("text_ops")),
  index("idx_ambiguity_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
  pgPolicy("service_role_bypass_policy", { as: "permissive", for: "all", to: ["service_role_workspace_aadj2zcvucinw"], using: sql`true` }),
  pgPolicy("修改全部数据", { as: "permissive", for: "all", to: ["authenticated_workspace_aadj2zcvucinw"] }),
  pgPolicy("查看全部数据", { as: "permissive", for: "select", to: ["anon_workspace_aadj2zcvucinw", "authenticated_workspace_aadj2zcvucinw"] }),
  pgPolicy("修改本人数据", { as: "permissive", for: "all", to: ["authenticated_workspace_aadj2zcvucinw"] }),
]);

// table aliases
export const ambiguitySplitResultTable = ambiguitySplitResult;
export const bomMappingTable = bomMapping;
export const exceptionRecordTable = exceptionRecord;
export const importRecordTable = importRecord;
export const rawAttendanceTable = rawAttendance;
export const rawBomTable = rawBom;
export const rawReportTable = rawReport;
export const unitSummaryTable = unitSummary;
