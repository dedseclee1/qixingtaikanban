import { useState, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { toast } from 'sonner';
import {
  downloadTemplate,
  validateUpload,
  confirmImport,
  getImportRecords,
} from '@client/src/api';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardDescription,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription } from '@/components/ui/empty';
import { Spinner } from '@/components/ui/spinner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Download,
  Upload,
  FileSpreadsheet,
  AlertCircle,
  CheckCircle,
  AlertTriangle,
  RefreshCw,
  ChevronRight,
} from 'lucide-react';
import { logger } from '@lark-apaas/client-toolkit/logger';
import type {
  ImportRecordItem,
  UploadValidateResponse,
  UploadConfirmResponse,
} from '@shared/api.interface';

const IMPORT_TYPES = [
  { key: 'bom', label: 'BOM数据', description: '导入产品BOM结构数据' },
  { key: 'report', label: '报工数据', description: '导入生产报工记录' },
  { key: 'attendance', label: '出勤数据', description: '导入每日单元出勤人数' },
] as const;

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
  // 中文表头映射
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
  // 中文表头映射（与系统下载模板一致的主表头）
  '业务日期': 'business_date',
  '出勤人数': 'attendance_count',
  '员工人数': 'attendance_count',
  '实际加工单元': 'actual_attend_unit',
  // 向后兼容旧模板和历史模板（别名映射）
  '实际出勤单元': 'actual_attend_unit',
  '班次': 'shift',
  '员工工号': 'employee_no',
  '员工姓名': 'employee_name',
  '归属单元': 'belong_unit',
  '实际出勤SPU': 'actual_attend_spu',
  '计入出勤': 'is_counted',
  '上班打卡时间': 'on_duty_time',
  '下班打卡时间': 'off_duty_time',
  '出勤状态': 'attendance_status',
  '班组': 'team',
  '备注': 'remark',
  '所属单元': 'belong_unit',           // 别名：归属单元/所属单元
  '是否计入': 'is_counted',            // 别名：计入出勤/是否计入
  '是否计入出勤': 'is_counted',        // 别名：计入出勤/是否计入出勤
  '上班时间': 'on_duty_time',          // 别名：上班打卡时间/上班时间
  '下班时间': 'off_duty_time',         // 别名：下班打卡时间/下班时间
  // 英文表头映射（兼容旧模板）
  'business_date': 'business_date',
  'attendance_count': 'attendance_count',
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

const HEADER_MAPS: Record<string, Record<string, string>> = {
  bom: BOM_HEADER_MAP,
  report: REPORT_HEADER_MAP,
  attendance: ATTENDANCE_HEADER_MAP,
};

const getStatusBadge = (status: string) => {
  switch (status) {
    case 'success':
      return <Badge className="bg-status-ok">成功</Badge>;
    case 'failed':
      return <Badge className="bg-status-error">失败</Badge>;
    case 'uploading':
      return <Badge variant="outline">上传中</Badge>;
    case 'validating':
      return <Badge variant="outline">校验中</Badge>;
    default:
      return <Badge variant="secondary">未知</Badge>;
  }
};

const DataManagementPage = () => {
  const navigate = useNavigate();
  const [records, setRecords] = useState<ImportRecordItem[]>([]);
  const [recordsLoading, setRecordsLoading] = useState(true);
  const [uploadType, setUploadType] = useState<'bom' | 'report' | 'attendance'>('bom');
  const [coverMode, setCoverMode] = useState<'full' | 'date' | 'append'>('full');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [parsedRows, setParsedRows] = useState<Record<string, unknown>[]>([]);
  const [validating, setValidating] = useState(false);
  const [validationResult, setValidationResult] = useState<UploadValidateResponse | null>(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<UploadConfirmResponse | null>(null);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [showResultDialog, setShowResultDialog] = useState(false);

  const fetchRecords = useCallback(async () => {
    setRecordsLoading(true);
    try {
      const res = await getImportRecords(1, 50);
      setRecords(res.items);
    } catch (err) {
      logger.error('获取导入记录失败', err);
    } finally {
      setRecordsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  useEffect(() => {
    if (uploadType === 'bom' && coverMode !== 'full') {
      setCoverMode('full');
    }
  }, [uploadType, coverMode]);

  const effectiveCoverMode = uploadType === 'bom' ? 'full' : coverMode;

  const handleDownloadTemplate = async (type: 'bom' | 'report' | 'attendance') => {
    try {
      await downloadTemplate(type);
    } catch (err) {
      logger.error('下载模板失败', err);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setParsedRows([]);
      setValidationResult(null);
      parseExcel(file);
    }
  };

  // 出勤导入必填字段
  const ATTENDANCE_REQUIRED_FIELDS = ['business_date', 'attendance_count', 'actual_attend_unit'];

  const parseExcel = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const json = XLSX.utils.sheet_to_json<string[]>(worksheet, { header: 1 });
        const headers = json[0];
        logger.debug('Excel表头', { headers, sheetName });
        const headerMap = HEADER_MAPS[uploadType];

        // 检查实际映射到的内部字段
        const mappedFields = new Set<string>();
        headers.forEach((header) => {
          const fieldName = headerMap?.[header];
          if (fieldName) {
            mappedFields.add(fieldName);
          }
        });
        logger.debug('实际映射到的字段', { mappedFields: Array.from(mappedFields) });

        // 出勤导入必填字段校验
        if (uploadType === 'attendance') {
          const missingFields = ATTENDANCE_REQUIRED_FIELDS.filter(f => !mappedFields.has(f));
          if (missingFields.length > 0) {
            const fieldNameMap: Record<string, string> = {
              business_date: '业务日期',
              attendance_count: '出勤人数',
              actual_attend_unit: '实际加工单元',
            };
            toast.error(`表头识别失败：缺少必填字段 "${missingFields.map(f => fieldNameMap[f]).join('", "')}"，请使用系统下载的模板或检查表头名称`, {
              duration: 5000,
            });
            setSelectedFile(null);
            setParsedRows([]);
            return;
          }
        }

        const rows = json.slice(1).map((row, idx) => {
          const obj: Record<string, unknown> = {};
          headers.forEach((header, index) => {
            const fieldName = headerMap?.[header] ?? header;
            obj[fieldName] = row[index];
          });
          if (idx < 3) {
            logger.debug(`第${idx + 1}行数据`, obj);
          }
          return obj;
        });
        logger.debug('解析完成', { totalRows: rows.length });
        setParsedRows(rows);
      } catch (err) {
        logger.error('解析Excel失败', err);
        toast.error('解析Excel失败，请检查文件格式');
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleValidate = async () => {
    if (!selectedFile || parsedRows.length === 0) return;

    setValidating(true);
    try {
      const result = await validateUpload({
        fileName: selectedFile.name,
        type: uploadType,
        coverMode: effectiveCoverMode,
        totalRows: parsedRows.length,
      });
      setValidationResult(result);
      if (result.status === 'success') {
        setShowConfirmDialog(true);
      }
    } catch (err) {
      logger.error('校验失败', err);
    } finally {
      setValidating(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!validationResult) return;

    setImporting(true);
    try {
      logger.debug('开始导入', {
        importRecordId: validationResult.importRecordId,
        type: uploadType,
        rowCount: parsedRows.length,
      });

      // 大数据分批发送，每批1000条
      const BATCH_SIZE = 1000;
      const totalRows = parsedRows.length;
      let totalSuccess = 0;
      let totalFailed = 0;
      let lastAmbiguityCount = 0;

      // 累计统计对象，跨批次传递
      const cumulativeStats = {
        totalCount: 0,
        successCount: 0,
        failedCount: 0,
        ambiguityCount: 0,
      };

      for (let i = 0; i < totalRows; i += BATCH_SIZE) {
        const batch = parsedRows.slice(i, i + BATCH_SIZE);
        const isLastBatch = i + BATCH_SIZE >= totalRows;
        const batchIndex = Math.floor(i / BATCH_SIZE);

        logger.debug(`发送第${batchIndex + 1}批数据`, {
          batchSize: batch.length,
          start: i,
          end: Math.min(i + BATCH_SIZE, totalRows),
        });

        // 更新累计统计（当前批次数据量）
        cumulativeStats.totalCount += batch.length;

        const result = await confirmImport({
          importRecordId: validationResult.importRecordId,
          type: uploadType,
          rows: batch,
          isLastBatch,
          batchIndex,
          cumulativeStats: batchIndex > 0 ? cumulativeStats : undefined,
        });

        // 后端返回的是累计值，更新本地累计
        cumulativeStats.successCount = result.successCount || 0;
        cumulativeStats.failedCount = result.failedCount || 0;
        cumulativeStats.ambiguityCount = result.ambiguityCount || 0;

        totalSuccess = result.successCount || 0;
        totalFailed = result.failedCount || 0;
        lastAmbiguityCount = result.ambiguityCount || 0;

        // 显示进度
        if (totalRows > BATCH_SIZE) {
          toast.info(`导入进度: ${Math.min(i + BATCH_SIZE, totalRows)}/${totalRows}`);
        }
      }

      logger.debug('导入完成', { totalSuccess, totalFailed, ambiguityCount: lastAmbiguityCount });
      setImportResult({
        success: totalFailed === 0,
        importRecordId: validationResult.importRecordId,
        status: 'success',
        totalCount: totalRows,
        successCount: totalSuccess,
        failedCount: totalFailed,
        skippedCount: 0,
        ambiguityCount: lastAmbiguityCount,
      });
      setShowConfirmDialog(false);
      setShowResultDialog(true);
      fetchRecords();
      toast.success(`成功导入 ${totalSuccess} 条数据`);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : '导入失败，请稍后重试';
      logger.error('导入失败', {
        error: errorMsg,
        importRecordId: validationResult?.importRecordId,
        rowCount: parsedRows.length,
      });
      toast.error(`导入失败: ${errorMsg}`);
    } finally {
      setImporting(false);
    }
  };

  const handleGoToAmbiguity = () => {
    navigate('/ambiguity-split');
  };

  return (
    <div className="flex flex-col gap-4 max-w-[1600px]">
      <Card className="border border-border">
        <CardHeader>
          <CardTitle className="text-base font-semibold">模板下载</CardTitle>
          <CardDescription>下载标准导入模板，按模板格式准备数据</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {IMPORT_TYPES.map((type) => (
            <div
              key={type.key}
              className="flex items-center justify-between p-4 border border-border rounded-sm"
            >
              <div className="flex items-center gap-3">
                <FileSpreadsheet className="h-8 w-8 text-primary" />
                <div>
                  <div className="font-medium">{type.label}</div>
                  <div className="text-xs text-muted-foreground">
                    {type.description}
                  </div>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleDownloadTemplate(type.key)}
              >
                <Download className="mr-1 h-4 w-4" />
                下载
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="border border-border">
        <CardHeader>
          <CardTitle className="text-base font-semibold">数据导入</CardTitle>
          <CardDescription>上传Excel文件导入数据</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-4">
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">导入类型</span>
              <Select
                value={uploadType}
                onValueChange={(v) => {
                  setUploadType(v as typeof uploadType);
                  if (v === 'bom') {
                    setCoverMode('full');
                  }
                  setSelectedFile(null);
                  setParsedRows([]);
                  setValidationResult(null);
                }}
              >
                <SelectTrigger className="w-[160px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {IMPORT_TYPES.map((type) => (
                    <SelectItem key={type.key} value={type.key}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">覆盖模式</span>
              <Select
                value={effectiveCoverMode}
                onValueChange={(v) => {
                  if (uploadType !== 'bom') {
                    setCoverMode(v as typeof coverMode);
                  }
                }}
                disabled={uploadType === 'bom'}
              >
                <SelectTrigger className="w-[160px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="full">全量覆盖</SelectItem>
                  {uploadType !== 'bom' && (
                    <>
                      <SelectItem value="date">按日期覆盖</SelectItem>
                      <SelectItem value="append">增量导入</SelectItem>
                    </>
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="border-2 border-dashed border-border rounded-sm p-8 text-center">
            <input
              type="file"
              accept=".xlsx,.xls"
              onChange={handleFileSelect}
              className="hidden"
              id="file-upload"
            />
            <label htmlFor="file-upload" className="cursor-pointer">
              <div className="flex flex-col items-center gap-2">
                <Upload className="h-8 w-8 text-muted-foreground" />
                <span className="text-sm font-medium">
                  {selectedFile ? selectedFile.name : '点击选择或拖拽Excel文件至此'}
                </span>
                <span className="text-xs text-muted-foreground">
                  支持 .xlsx, .xls 格式文件
                </span>
              </div>
            </label>
          </div>

          {selectedFile && (
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">
                共 {parsedRows.length} 行数据
              </span>
              <Button onClick={handleValidate} disabled={validating}>
                {validating ? <Spinner className="mr-2 h-4 w-4" /> : null}
                开始导入
              </Button>
            </div>
          )}

          {validationResult && validationResult.status === 'failed' && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>校验失败</AlertTitle>
              <AlertDescription>{validationResult.failedReason}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      <Card className="border border-border">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base font-semibold">导入记录</CardTitle>
            <CardDescription>查看历史导入记录和结果</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={fetchRecords}>
            <RefreshCw className="mr-1 h-4 w-4" />
            刷新
          </Button>
        </CardHeader>
        <CardContent>
          {recordsLoading ? (
            <div className="flex justify-center py-8">
              <Spinner className="h-6 w-6" />
            </div>
          ) : records.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <FileSpreadsheet className="size-6" />
                </EmptyMedia>
                <EmptyTitle>暂无导入记录</EmptyTitle>
                <EmptyDescription>导入数据后将在此显示记录</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>文件名</TableHead>
                    <TableHead>类型</TableHead>
                    <TableHead>时间</TableHead>
                    <TableHead>状态</TableHead>
                    <TableHead className="text-right">总记录</TableHead>
                    <TableHead className="text-right">成功</TableHead>
                    <TableHead className="text-right">失败</TableHead>
                    <TableHead className="text-right">歧义</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {records.map((record) => (
                    <TableRow key={record.id}>
                      <TableCell className="max-w-[200px] truncate">
                        {record.fileName}
                      </TableCell>
                      <TableCell>
                        {record.importType === 'bom'
                          ? 'BOM'
                          : record.importType === 'report'
                          ? '报工'
                          : '出勤'}
                      </TableCell>
                      <TableCell className="text-xs">
                        {new Date(record.importTime).toLocaleString()}
                      </TableCell>
                      <TableCell>{getStatusBadge(record.status)}</TableCell>
                      <TableCell className="text-right">{record.totalCount}</TableCell>
                      <TableCell className="text-right">{record.successCount}</TableCell>
                      <TableCell className="text-right">{record.failedCount}</TableCell>
                      <TableCell className="text-right">
                        {record.ambiguityCount > 0 ? (
                          <Badge
                            variant="outline"
                            className="border-status-warn text-status-warn cursor-pointer"
                            onClick={handleGoToAmbiguity}
                          >
                            {record.ambiguityCount}
                          </Badge>
                        ) : (
                          0
                        )}
                      </TableCell>
                      <TableCell>
                        {record.ambiguityCount > 0 && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={handleGoToAmbiguity}
                          >
                            处理
                            <ChevronRight className="ml-1 h-3 w-3" />
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>确认导入</DialogTitle>
            <DialogDescription>
              即将导入 {parsedRows.length} 条数据，导入后不可撤销，是否继续？
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowConfirmDialog(false)}>
              取消
            </Button>
            <Button onClick={handleConfirmImport} disabled={importing}>
              {importing && <Spinner className="mr-2 h-4 w-4" />}
              确认导入
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showResultDialog} onOpenChange={setShowResultDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {importResult?.success ? (
                <>
                  <CheckCircle className="h-5 w-5 text-status-ok" />
                  导入成功
                </>
              ) : (
                <>
                  <AlertTriangle className="h-5 w-5 text-status-warn" />
                  导入完成
                </>
              )}
            </DialogTitle>
            <DialogDescription>
              <div className="space-y-2 mt-2">
                <div>总记录数: {importResult?.totalCount}</div>
                <div>成功: {importResult?.successCount}</div>
                <div>失败: {importResult?.failedCount}</div>
                {importResult?.ambiguityCount && importResult.ambiguityCount > 0 && (
                  <div className="flex items-center gap-2">
                    <span>映射歧义: {importResult.ambiguityCount}</span>
                    <Button variant="outline" size="sm" onClick={handleGoToAmbiguity}>
                      前往处理
                    </Button>
                  </div>
                )}
              </div>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={() => setShowResultDialog(false)}>关闭</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default DataManagementPage;
