import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AlertTriangle, ChevronRight } from 'lucide-react';
import type { OverviewException } from '@shared/api.interface';

interface ExceptionListProps {
  exceptions: OverviewException[];
  onUnitClick: (unitId: string) => void;
}

export const ExceptionList = ({ exceptions, onUnitClick }: ExceptionListProps) => {
  return (
    <Card className="border border-border h-full">
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-semibold flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-status-warn" />
          重点关注
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4 pt-0">
        {exceptions.length === 0 ? (
          <div className="text-sm text-muted-foreground py-8 text-center">
            暂无异常记录
          </div>
        ) : (
          <div className="space-y-3">
            {exceptions.slice(0, 5).map((exception, index) => (
              <Alert
                key={index}
                variant="warning"
                className="border-status-warn/50 bg-status-warn/5"
              >
                <AlertTitle className="flex items-center justify-between text-sm">
                  <span>{exception.unitName}</span>
                  <Badge variant="outline" className="text-xs">
                    {exception.businessDate.slice(0, 10)}
                  </Badge>
                </AlertTitle>
                <AlertDescription className="text-xs mt-1">
                  {exception.exceptionReason}
                </AlertDescription>
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full mt-2 text-xs"
                  onClick={() => onUnitClick(exception.unitId)}
                >
                  查看详情
                  <ChevronRight className="ml-1 h-3 w-3" />
                </Button>
              </Alert>
            ))}
            {exceptions.length > 5 && (
              <div className="text-center text-xs text-muted-foreground pt-2">
                还有 {exceptions.length - 5} 条异常记录...
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
};
