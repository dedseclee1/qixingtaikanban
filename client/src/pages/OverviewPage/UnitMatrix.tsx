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
import type { OverviewUnit } from '@shared/api.interface';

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

export const UnitMatrix = ({ units, onUnitClick }: UnitMatrixProps) => {
  return (
    <Card className="border border-border">
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-semibold">生产单元矩阵</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-6">
          {units.map((unit) => (
            <Card
              key={unit.unitId}
              className="border border-border overflow-hidden hover:shadow-sm transition-shadow"
            >
              <CardHeader className="p-4 pb-2 flex flex-row items-center justify-between">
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
              <CardContent className="p-4 pt-0">
                {unit.spuList.length > 0 ? (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-xs">SPU</TableHead>
                        <TableHead className="text-xs text-right">报工</TableHead>
                        <TableHead className="text-xs text-right">出勤</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {unit.spuList.slice(0, 3).map((spu, index) => (
                        <TableRow key={index}>
                          <TableCell className="text-xs py-1">
                            {spu.spuName}
                          </TableCell>
                          <TableCell className="text-xs text-right py-1">
                            {spu.reportQuantity}
                          </TableCell>
                          <TableCell className="text-xs text-right py-1">
                            {spu.attendanceCount}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <div className="text-sm text-muted-foreground py-4 text-center">
                    暂无生产数据
                  </div>
                )}
                {unit.statusReason && (
                  <div className="text-xs text-status-warn mt-2">
                    {unit.statusReason}
                  </div>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full mt-3"
                  onClick={() => onUnitClick(unit.unitId)}
                >
                  <Eye className="mr-1 h-3 w-3" />
                  查看详情
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};
