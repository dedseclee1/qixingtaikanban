# 技术方案

## 开发元信息

- 开发模式: 全栈应用
- 涉及层级: [数据库, 服务端, 前端]

## 页面路由与导航

### 页面路由

| 路由路径 | 页面名称 |
|---------|---------|
| `/` | 生产管理总览页 |
| `/unit/:unitId` | 生产单元详情页 |
| `/data-management` | 数据管理页 |
| `/ambiguity-split` | 映射歧义拆分确认页 |

### 导航设计

- 导航机制：页面路由
- 导航项：
  - 生产总览
  - 数据管理
  - 歧义处理

## 业务组件

| 组件 | 来源 | 关联页面 | 对应功能点 |
|------|------|---------|-----------|
| Table | @lark-apaas/client-toolkit/antd-table | 所有页面 | 生产单元SPU明细、导入记录、歧义列表、异常记录 |
| UserDisplay | @client/src/components/business-ui/user-display | 映射歧义拆分确认页 | 展示拆分确认人信息 |
| DatePicker | shadcn/ui | 生产管理总览页、生产单元详情页 | 日期范围选择与快捷筛选 |

## 数据模型

### 数据库设计

#### 原始BOM表（raw_bom）
用途：存储原始上传的BOM数据，保留所有源字段，SKU仅作存储不参与业务统计。
核心字段：
- spu: varchar (SPU编码，核心业务字段)
- sku: varchar (SKU编码，仅保留)
- bom_level: integer (BOM层级)
- sub_material_code: varchar (子项物料编码)
- material_name: varchar (物料名称)
- spec_model: varchar (规格型号)
- material_attr: varchar (物料属性)
- bom_version: varchar (BOM版本)
- data_status: varchar (数据状态)
- unit: varchar (单位)
- dosage: numeric (用量)
- dosage_denominator: integer (用量分母)
- sub_type: varchar (子项类型)
- standard_dosage: numeric (标准用量)
- actual_quantity: numeric (实际数量)
- auxiliary_attr: varchar (辅助属性)
- dosage_type: varchar (用量类型)
- is_skip: boolean (是否跳层)
- fixed_loss: numeric (固定损耗)
- variable_loss_rate: numeric (变动损耗率)
- replacement_strategy: varchar (替代策略)
- replacement_method: varchar (替代方式)
- replacement_main: varchar (替代主料)
- effective_date: date (生效日期)
- expiry_date: date (失效日期)
- remark: text (备注)
- has_by_product: boolean (存在联副产品)
- min_order_quantity: numeric (最小订货量)
- standard_sub_dosage: numeric (标准子项用量)
- actual_sub_dosage: numeric (实际子项用量)
- import_batch_id: varchar (关联导入记录ID)

#### 原始报工表（raw_report）
用途：存储原始上传的MES报工数据。
核心字段：
- report_no: varchar (报工单号)
- report_time: timestamp (报工时间)
- production_order_no: varchar (生产订单号)
- dispatch_order_no: varchar (派工单号)
- product_code: varchar (产品料号)
- product_name: varchar (产品名称)
- spec_model: varchar (规格型号)
- process_no: varchar (工序编号)
- process_name: varchar (工序名称)
- station_code: varchar (工位编码)
- station_name: varchar (工位名称)
- qualified_quantity: integer (合格数量)
- unqualified_quantity: integer (不合格数量)
- report_employee_no: varchar (报工员工工号)
- employee_name: varchar (员工姓名)
- turnover_box_no: varchar (周转箱号)
- turnover_box_record_no: varchar (周转箱记录号)
- production_unit: varchar (映射后的生产单元)
- mapping_status: varchar ['success', 'ambiguity', 'failed'] (映射状态)
- ambiguity_id: varchar (关联歧义任务ID)
- import_batch_id: varchar (关联导入记录ID)

#### 原始出勤表（raw_attendance）
用途：存储原始上传的出勤数据。
核心字段：
- business_date: date (业务日期)
- shift: varchar (班次)
- employee_no: varchar (员工工号)
- employee_name: varchar (员工姓名)
- belong_unit: varchar (所属生产单元)
- actual_attend_unit: varchar (实际出勤单元)
- actual_attend_spu: varchar (实际出勤SPU)
- attendance_status: varchar (出勤状态)
- is_counted: boolean (是否计入出勤)
- on_duty_time: timestamp (上班时间)
- off_duty_time: timestamp (下班时间)
- team: varchar (班组)
- remark: text (备注)
- normalized_unit: varchar (归一后的生产单元)
- import_batch_id: varchar (关联导入记录ID)

#### BOM映射结果表（bom_mapping）
用途：存储产品料号到SPU的映射关系。
核心字段：
- product_code: varchar (产品料号)
- spu: varchar (SPU编码)
- spu_name: varchar (SPU名称)
- is_unique: boolean (是否唯一映射)

#### 单元日汇总表（unit_daily_summary）
用途：按天聚合各生产单元核心指标，用于总览和趋势展示。
核心字段：
- business_date: date (业务日期)
- production_unit: varchar (生产单元枚举值：下料、焊接、CNC、打磨、喷粉、溜丝、T1线、T2线、T3线)
- total_report_quantity: integer (总报工数量)
- total_attendance_count: integer (出勤人数)
- status: varchar ['normal', 'abnormal', 'pending'] (单元状态)

#### 单元-SPU汇总表（unit_spu_summary）
用途：按生产单元+SPU维度聚合数据，用于SPU明细展示。
核心字段：
- business_date: date (业务日期)
- production_unit: varchar (生产单元)
- spu: varchar (SPU编码)
- spu_name: varchar (SPU名称)
- report_quantity: integer (报工数量)
- attendance_count: integer (出勤人数)

#### 异常记录表（exception_record）
用途：存储导入、映射、业务处理过程中的异常信息。
核心字段：
- exception_type: varchar ['import', 'mapping', 'business'] (异常类型)
- severity: varchar ['low', 'medium', 'high'] (严重程度)
- source_table: varchar (来源表名)
- source_id: varchar (来源记录ID)
- description: text (异常说明)
- production_unit: varchar (关联生产单元)
- business_date: date (关联业务日期)
- status: varchar ['pending', 'resolved'] (处理状态)

#### 导入记录表（import_record）
用途：存储Excel导入的历史记录和统计信息。
核心字段：
- file_name: varchar (文件名)
- import_type: varchar ['bom', 'report', 'attendance'] (导入类型)
- cover_mode: varchar ['full', 'date', 'append'] (覆盖模式：全量/按日期/增量)
- status: varchar ['uploading', 'validating', 'success', 'failed'] (导入状态)
- total_count: integer (总记录数)
- success_count: integer (成功记录数)
- failed_count: integer (失败记录数)
- skipped_count: integer (跳过记录数)
- ambiguity_count: integer (映射歧义数)
- pending_split_quantity: integer (待分配总数量)
- completed_split_quantity: integer (已完成拆分数)
- failed_reason: text (失败原因摘要)

#### 数据源配置表（data_source_config）
用途：存储数据源模式配置，支持后续扩展系统直连。
核心字段：
- source_type: varchar ['excel', 'bom_system', 'mes_system', 'other'] (数据源类型)
- is_active: boolean (是否启用)
- config: json (数据源配置信息)
- description: text (说明)

#### 歧义拆分结果表（ambiguity_split_result）
用途：存储SPU映射歧义的人工拆分结果。
核心字段：
- product_code: varchar (产品料号)
- product_name: varchar (产品名称)
- business_date: date (业务日期)
- production_unit: varchar (生产单元)
- import_batch_id: varchar (来源导入批次ID)
- total_quantity: integer (待分配总数量)
- candidate_spus: json (候选SPU列表)
- split_details: json (拆分明细：[{spu: string, quantity: integer}])
- status: varchar ['pending', 'completed'] (处理状态)
- confirmed_by: user_profile (确认人)
- confirmed_at: timestamp (确认时间)
- remark: text (备注)

## 业务模型

### API 设计

#### 生产管理总览页相关

**页面路径**: /

**功能全景**：
| 功能 | 实现方式 | 说明 |
|------|----------|------|
| 获取总览KPI和统计数据 | API | GET /api/overview/stats |
| 获取生产单元列表数据 | API | GET /api/overview/units |
| 获取异常单元列表 | API | GET /api/overview/exceptions |
| 获取当前用户信息 | 平台能力 | 内置用户系统 |

**所需 API**:
```typescript
// 获取总览统计数据 [领域模型: UnitDailySummary, UnitSpuSummary] [对应页面功能: KPI展示、状态统计]
GET /api/overview/stats?startDate=xxx&endDate=xxx
Response: {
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

// 获取生产单元矩阵数据 [领域模型: UnitDailySummary, UnitSpuSummary] [对应页面功能: 生产单元矩阵展示]
GET /api/overview/units?startDate=xxx&endDate=xxx
Response: Array<{
  unitId: string;
  unitName: string;
  status: 'normal' | 'abnormal' | 'pending';
  spuList: Array<{
    spuName: string;
    attendanceCount: number;
    reportQuantity: number;
  }>;
  statusReason?: string;
}>

// 获取异常单元列表 [领域模型: ExceptionRecord] [对应页面功能: 重点关注区展示]
GET /api/overview/exceptions?startDate=xxx&endDate=xxx
Response: Array<{
  unitId: string;
  unitName: string;
  exceptionReason: string;
  businessDate: string;
}>
```

#### 生产单元详情页相关

**页面路径**: /unit/:unitId

**功能全景**：
| 功能 | 实现方式 | 说明 |
|------|----------|------|
| 获取单元详情汇总数据 | API | GET /api/unit/:unitId/summary |
| 获取单元SPU明细 | API | GET /api/unit/:unitId/spu |
| 获取单元异常记录 | API | GET /api/unit/:unitId/exceptions |
| 获取单元历史趋势 | API | GET /api/unit/:unitId/trend |

**所需 API**:
```typescript
// 获取单元汇总数据 [领域模型: UnitDailySummary] [对应页面功能: 汇总卡片区展示]
GET /api/unit/:unitId/summary?startDate=xxx&endDate=xxx
Response: {
  unitName: string;
  currentStatus: 'normal' | 'abnormal' | 'pending';
  refreshTime: string;
  dateRange: [string, string];
  totalReportQuantity: number;
  totalAttendance: number;
  isSingleDay: boolean;
}

// 获取单元SPU明细 [领域模型: UnitSpuSummary] [对应页面功能: SPU明细表展示]
GET /api/unit/:unitId/spu?startDate=xxx&endDate=xxx
Response: Array<{
  spuName: string;
  reportQuantity: number;
  attendanceCount: number;
}>

// 获取单元异常记录 [领域模型: ExceptionRecord] [对应页面功能: 异常记录区展示]
GET /api/unit/:unitId/exceptions?startDate=xxx&endDate=xxx
Response: Array<{
  exceptionType: string;
  severity: 'low' | 'medium' | 'high';
  description: string;
  businessDate: string;
}>

// 获取单元历史趋势 [领域模型: UnitDailySummary] [对应页面功能: 历史趋势区展示]
GET /api/unit/:unitId/trend?startDate=xxx&endDate=xxx
Response: Array<{
  businessDate: string;
  reportQuantity: number;
  attendanceCount: number;
  status: 'normal' | 'abnormal' | 'pending';
}>
```

#### 数据管理页相关

**页面路径**: /data-management

**功能全景**：
| 功能 | 实现方式 | 说明 |
|------|----------|------|
| 下载Excel模板 | API | GET /api/data/template/:type |
| 上传Excel文件并校验 | API | POST /api/data/upload/validate |
| 确认导入Excel数据 | API | POST /api/data/upload/confirm |
| 获取导入记录列表 | API | GET /api/data/import-records |

**所需 API**:
```typescript
// 下载导入模板 [领域模型: 无] [对应页面功能: 模板下载]
GET /api/data/template/:type
Response: 文件流（application/vnd.openxmlformats-officedocument.spreadsheetml.sheet）

// 上传文件并校验 [领域模型: ImportRecord] [对应页面功能: 导入校验反馈]
POST /api/data/upload/validate
Request Body: FormData {
  file: File;
  type: 'bom' | 'report' | 'attendance';
  coverMode?: 'full' | 'date' | 'append';
}
Response: {
  importRecordId: string;
  status: 'validating' | 'success' | 'failed';
  totalCount: number;
  failedCount: number;
  failedReason?: string;
  validationErrors?: Array<{row: number, message: string}>;
}

// 确认导入 [领域模型: ImportRecord, RawBom, RawReport, RawAttendance] [对应页面功能: 确认导入]
POST /api/data/upload/confirm
Request Body: {
  importRecordId: string;
}
Response: {
  success: boolean;
  importRecordId: string;
  status: 'success' | 'failed';
  totalCount: number;
  successCount: number;
  failedCount: number;
  skippedCount: number;
  ambiguityCount: number;
}

// 获取导入记录列表 [领域模型: ImportRecord] [对应页面功能: 导入记录区展示]
GET /api/data/import-records?page=1&pageSize=20
Response: {
  items: Array<{
    id: string;
    fileName: string;
    importType: 'bom' | 'report' | 'attendance';
    importTime: string;
    status: 'uploading' | 'validating' | 'success' | 'failed';
    totalCount: number;
    successCount: number;
    failedCount: number;
    skippedCount: number;
    ambiguityCount: number;
    pendingSplitQuantity: number;
    completedSplitQuantity: number;
    failedReason?: string;
  }>;
  total: number;
}
```

#### 映射歧义拆分确认页相关

**页面路径**: /ambiguity-split

**功能全景**：
| 功能 | 实现方式 | 说明 |
|------|----------|------|
| 获取歧义任务列表 | API | GET /api/ambiguity/list |
| 提交拆分结果 | API | POST /api/ambiguity/split |
| 获取当前用户信息 | 平台能力 | 内置用户系统 |

**所需 API**:
```typescript
// 获取歧义任务列表 [领域模型: AmbiguitySplitResult] [对应页面功能: 歧义列表区展示]
GET /api/ambiguity/list?status=pending&page=1&pageSize=20
Response: {
  items: Array<{
    id: string;
    productCode: string;
    productName: string;
    businessDate: string;
    productionUnit: string;
    totalQuantity: number;
    candidateSpus: Array<{spu: string, spuName: string}>;
    status: 'pending' | 'completed';
    importBatchId: string;
  }>;
  total: number;
}

// 提交拆分结果 [领域模型: AmbiguitySplitResult, UnitSpuSummary] [对应页面功能: 拆分确认提交]
POST /api/ambiguity/split
Request Body: {
  ambiguityId: string;
  splitDetails: Array<{spu: string, quantity: number}>;
  remark?: string;
}
Response: {
  success: boolean;
  ambiguityId: string;
  status: 'completed';
}