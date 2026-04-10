import { useState, useEffect, useCallback } from 'react';
import { getAmbiguityList, submitSplit } from '@client/src/api';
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
import { Input } from '@/components/ui/input';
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
  GitBranch,
  AlertCircle,
  Plus,
  Minus,
  CheckCircle,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { logger } from '@lark-apaas/client-toolkit/logger';
import type { AmbiguityItem, SplitDetail } from '@shared/api.interface';

interface SplitRow {
  spu: string;
  spuName: string;
  quantity: number;
}

const AmbiguitySplitPage = () => {
  const [items, setItems] = useState<AmbiguityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState<AmbiguityItem | null>(null);
  const [splitRows, setSplitRows] = useState<SplitRow[]>([]);
  const [showSplitDialog, setShowSplitDialog] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<'success' | 'error' | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const fetchItems = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAmbiguityList('pending', 1, 100);
      setItems(res.items);
    } catch (err) {
      logger.error('获取歧义任务失败', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const handleOpenSplit = (item: AmbiguityItem) => {
    setSelectedItem(item);
    setSplitRows(
      item.candidateSpus.map((spu) => ({
        spu: spu.spu,
        spuName: spu.spuName,
        quantity: 0,
      }))
    );
    setValidationError(null);
    setSubmitResult(null);
    setShowSplitDialog(true);
  };

  const handleQuantityChange = (index: number, value: string) => {
    const num = parseInt(value, 10) || 0;
    const newRows = [...splitRows];
    newRows[index] = { ...newRows[index], quantity: Math.max(0, num) };
    setSplitRows(newRows);
    validateSplit(newRows);
  };

  const handleAddRow = () => {
    if (!selectedItem) return;
    const firstCandidate = selectedItem.candidateSpus[0];
    if (!firstCandidate) return;
    setSplitRows([
      ...splitRows,
      { spu: firstCandidate.spu, spuName: firstCandidate.spuName, quantity: 0 },
    ]);
  };

  const handleRemoveRow = (index: number) => {
    const newRows = splitRows.filter((_, i) => i !== index);
    setSplitRows(newRows);
    validateSplit(newRows);
  };

  const handleSpuChange = (index: number, spu: string) => {
    if (!selectedItem) return;
    const candidate = selectedItem.candidateSpus.find((s) => s.spu === spu);
    const newRows = [...splitRows];
    newRows[index] = {
      spu,
      spuName: candidate?.spuName || spu,
      quantity: newRows[index].quantity,
    };
    setSplitRows(newRows);
    validateSplit(newRows);
  };

  const validateSplit = (rows: SplitRow[]) => {
    if (!selectedItem) return;
    const total = rows.reduce((sum, r) => sum + r.quantity, 0);
    if (total !== selectedItem.totalQuantity) {
      setValidationError(
        `分配数量总和(${total})必须等于待分配总量(${selectedItem.totalQuantity})`
      );
    } else if (rows.some((r) => r.quantity < 0)) {
      setValidationError('分配数量不能为负');
    } else {
      setValidationError(null);
    }
  };

  const handleSubmit = async () => {
    if (!selectedItem || validationError) return;

    setSubmitting(true);
    try {
      const splitDetails: SplitDetail[] = splitRows
        .filter((r) => r.quantity > 0)
        .map((r) => ({ spu: r.spu, quantity: r.quantity }));

      await submitSplit({
        ambiguityId: selectedItem.id,
        splitDetails,
      });
      setSubmitResult('success');
      fetchItems();
    } catch (err) {
      logger.error('提交拆分失败', err);
      setSubmitResult('error');
    } finally {
      setSubmitting(false);
    }
  };

  const totalSplit = splitRows.reduce((sum, r) => sum + r.quantity, 0);
  const isValid =
    selectedItem &&
    totalSplit === selectedItem.totalQuantity &&
    splitRows.every((r) => r.quantity >= 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Spinner className="size-8" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 max-w-[1600px]">
      <Card className="border border-border">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <GitBranch className="h-4 w-4 text-primary" />
              待处理歧义任务
            </CardTitle>
            <CardDescription>
              产品料号对应多个SPU时需要人工拆分确认
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={fetchItems}>
            <RefreshCw className="mr-1 h-4 w-4" />
            刷新
          </Button>
        </CardHeader>
        <CardContent>
          {items.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <CheckCircle className="size-6" />
                </EmptyMedia>
                <EmptyTitle>无待处理歧义</EmptyTitle>
                <EmptyDescription>所有映射歧义已处理完成</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>产品料号</TableHead>
                    <TableHead>产品名称</TableHead>
                    <TableHead>业务日期</TableHead>
                    <TableHead>生产单元</TableHead>
                    <TableHead className="text-right">待分配总量</TableHead>
                    <TableHead>候选SPU</TableHead>
                    <TableHead>状态</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">
                        {item.productCode}
                      </TableCell>
                      <TableCell>{item.productName}</TableCell>
                      <TableCell>{item.businessDate.slice(0, 10)}</TableCell>
                      <TableCell>{item.productionUnit}</TableCell>
                      <TableCell className="text-right font-medium">
                        {item.totalQuantity}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {item.candidateSpus.map((spu) => (
                            <Badge key={spu.spu} variant="outline">
                              {spu.spuName}
                            </Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="border-status-warn text-status-warn">
                          待拆分
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleOpenSplit(item)}
                        >
                          拆分
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={showSplitDialog} onOpenChange={setShowSplitDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>拆分确认</DialogTitle>
            <DialogDescription>
              产品料号 {selectedItem?.productCode} 对应多个SPU，请分配数量
            </DialogDescription>
          </DialogHeader>

          {selectedItem && (
            <div className="space-y-4">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">待分配总量</span>
                <span className="font-bold">{selectedItem.totalQuantity}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">已分配</span>
                <span
                  className={`font-bold ${
                    totalSplit === selectedItem.totalQuantity
                      ? 'text-status-ok'
                      : 'text-status-warn'
                  }`}
                >
                  {totalSplit}
                </span>
              </div>

              {validationError && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertTitle>校验错误</AlertTitle>
                  <AlertDescription>{validationError}</AlertDescription>
                </Alert>
              )}

              <div className="space-y-3">
                {splitRows.map((row, index) => (
                  <div key={index} className="flex items-center gap-3">
                    <div className="flex-1">
                      <select
                        value={row.spu}
                        onChange={(e) => handleSpuChange(index, e.target.value)}
                        className="w-full h-9 rounded-sm border border-border bg-background px-3 text-sm"
                      >
                        {selectedItem.candidateSpus.map((spu) => (
                          <option key={spu.spu} value={spu.spu}>
                            {spu.spuName}
                          </option>
                        ))}
                      </select>
                    </div>
                    <Input
                      type="number"
                      min={0}
                      value={row.quantity || ''}
                      onChange={(e) => handleQuantityChange(index, e.target.value)}
                      placeholder="数量"
                      className="w-24"
                    />
                    {splitRows.length > 1 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRemoveRow(index)}
                      >
                        <Minus className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>

              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={handleAddRow}
              >
                <Plus className="mr-1 h-4 w-4" />
                新增拆分行
              </Button>

              {submitResult === 'success' && (
                <Alert variant="success">
                  <CheckCircle className="h-4 w-4" />
                  <AlertTitle>拆分成功</AlertTitle>
                  <AlertDescription>数据已进入正式统计流程</AlertDescription>
                </Alert>
              )}

              {submitResult === 'error' && (
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertTitle>提交失败</AlertTitle>
                  <AlertDescription>请稍后重试</AlertDescription>
                </Alert>
              )}
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowSplitDialog(false)}
            >
              {submitResult === 'success' ? '关闭' : '取消'}
            </Button>
            {!submitResult && (
              <Button
                onClick={handleSubmit}
                disabled={!isValid || submitting}
              >
                {submitting && <Spinner className="mr-2 h-4 w-4" />}
                确认提交
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AmbiguitySplitPage;
