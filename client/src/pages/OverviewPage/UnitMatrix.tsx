import { useMemo } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Eye } from 'lucide-react';
import type { OverviewUnit, UnitSpuItem } from '@shared/api.interface';

interface UnitMatrixProps {
  units: OverviewUnit[];
  onUnitClick: (unitId: string) => void;
}

const getStatusColor = (status: string) => {
  switch (status) {
    case 'normal':
      return 'bg-status-ok text-white';
    case 'abnormal':
      return 'bg-status-warn text-white';
    case 'pending':
      return 'bg-status-neutral text-white';
    default:
      return 'bg-status-neutral text-white';
  }
};

const getStatusLabel = (status: string) => {
  switch (status) {
    case 'normal':
      return '正常';
    case 'abnormal':
      return '异常';
    case 'pending':
      return '待开工';
    default:
      return '待开工';
  }
};

// 排序并取前3条SPU
const getTopSpuList = (spuList: UnitSpuItem[]): UnitSpuItem[] => {
  return [...spuList]
    .sort((a, b) => {
      // 先按报工数量倒序
      if (b.reportQuantity !== a.reportQuantity) {
        return b.reportQuantity - a.reportQuantity;
      }
      // 其次按出勤人数倒序
      return b.attendanceCount - a.attendanceCount;
    })
    .slice(0, 3);
};

interface UnitCardProps {
  unit: OverviewUnit;
  onUnitClick: (unitId: string) => void;
}

const UnitCard = ({ unit, onUnitClick }: UnitCardProps) => {
  const topSpuList = useMemo(() => getTopSpuList(unit.spuList), [unit.spuList]);
  const hasData = unit.spuList.length > 0;

  return (
    <Card className="border border-border overflow-hidden hover:shadow-sm transition-shadow">
      <CardHeader className="p-3 pb-2 flex flex-row items-center justify-between">
        <CardTitle className="text-sm font-semibold">
          {unit.unitName}
        </CardTitle>
        <Badge
          variant="default"
          className={getStatusColor(unit.status)}
        >
          {getStatusLabel(unit.status)}
        </Badge>
      </CardHeader>
      <CardContent className="p-3 pt-0">
        <Table>
          <TableHeader>
            <TableRow className="border-b-0">
              <TableHead className="text-xs py-1 px-2 h-7">报工SPU</TableHead>
              <TableHead className="text-xs text-right py-1 px-2 h-7">该SPU出勤人数</TableHead>
              <TableHead className="text-xs text-right py-1 px-2 h-7">报工数量</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {hasData ? (
              topSpuList.map((spu, index) => (
                <TableRow key={index} className="border-b-0">
                  <TableCell className="text-xs py-1 px-2">
                    {spu.spuName}
                  </TableCell>
                  <TableCell className="text-xs text-right py-1 px-2">
                    {spu.attendanceCount}
                  </TableCell>
                  <TableCell className="text-xs text-right py-1 px-2">
                    {spu.reportQuantity}
                  </TableCell>
                  <TableCell className="text-xs text-right py-1 px-2">
                    {spu.attendanceCount}
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow className="border-b-0">
                <TableCell className="text-xs py-1 px-2 text-muted-foreground">—</TableCell>
                <TableCell className="text-xs text-right py-1 px-2 text-muted-foreground">—</TableCell>
                <TableCell className="text-xs text-right py-1 px-2 text-muted-foreground">—</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        {unit.statusReason && (
          <div className="text-xs text-status-warn mt-1">
            {unit.statusReason}
          </div>
        )}
        <Button
          variant="outline"
          size="sm"
          className="w-full mt-2 h-7 text-xs"
          onClick={() => onUnitClick(unit.unitId)}
        >
          <Eye className="mr-1 h-3 w-3" />
          查看详情
        </Button>
      </CardContent>
    </Card>
  );
};

export const UnitMatrix = ({ units, onUnitClick }: UnitMatrixProps) => {
  return (
    <Card className="border border-border">
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-semibold">生产单元矩阵</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-6">
          {units.map((unit) => (
            <UnitCard key={unit.unitId} unit={unit} onUnitClick={onUnitClick} />
          ))}
        </div>
      </CardContent>
    </Card>
  );
};
