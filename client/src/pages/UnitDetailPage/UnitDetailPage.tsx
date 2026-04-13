import { useState, useEffect, useCallback } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { format } from 'date-fns';
import {
  getUnitSummary,
  getUnitSpuDetails,
  getUnitExceptions,
  getUnitTrend,
} from '@client/src/api';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Spinner } from '@/components/ui/spinner';
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription } from '@/components/ui/empty';
import { AlertCircle, ArrowLeft, CalendarIcon, ClipboardList, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  getOverviewDateRangeFromState,
  getTodayOverviewDateRange,
  parseRouteDate,
} from '@/utils/overview-date-route-state';
import ReactECharts from 'echarts-for-react';
import type {
  UnitSummary,
  UnitSpuDetail,
  UnitException,
  UnitTrendItem,
} from '@shared/api.interface';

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

const UnitDetailPage = () => {
  const { unitId } = useParams<{ unitId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const decodedUnitId = unitId ? decodeURIComponent(unitId) : '';
  const overviewDateRangeFromState = getOverviewDateRangeFromState(location.state);
  const overviewDateRange =
    overviewDateRangeFromState ??
    getTodayOverviewDateRange();

  const [startDate, setStartDate] = useState<Date | undefined>(() =>
    parseRouteDate(overviewDateRange.startDate)
  );
  const [endDate, setEndDate] = useState<Date | undefined>(() =>
    parseRouteDate(overviewDateRange.endDate)
  );
  const [summary, setSummary] = useState<UnitSummary | null>(null);
  const [spuDetails, setSpuDetails] = useState<UnitSpuDetail[]>([]);
  const [exceptions, setExceptions] = useState<UnitException[]>([]);
  const [trend, setTrend] = useState<UnitTrendItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    if (!decodedUnitId) return;

    setLoading(true);
    setError(null);
    try {
      const startStr = startDate ? format(startDate, 'yyyy-MM-dd') : '';
      const endStr = endDate ? format(endDate, 'yyyy-MM-dd') : '';

      const [summaryRes, spuRes, exceptionRes, trendRes] = await Promise.all([
        getUnitSummary(decodedUnitId, startStr, endStr),
        getUnitSpuDetails(decodedUnitId, startStr, endStr),
        getUnitExceptions(decodedUnitId, startStr, endStr),
        getUnitTrend(decodedUnitId, startStr, endStr),
      ]);

      setSummary(summaryRes);
      setSpuDetails(spuRes);
      setExceptions(exceptionRes);
      setTrend(trendRes);
    } catch (err) {
      setError('数据加载失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  }, [decodedUnitId, startDate, endDate]);

  useEffect(() => {
    if (startDate && endDate) {
      fetchData();
    }
  }, [fetchData]);

  const handleStartDateChange = (date: Date | undefined) => {
    setStartDate(date);
  };

  const handleEndDateChange = (date: Date | undefined) => {
    setEndDate(date);
  };

  const handleBackToOverview = () => {
    if (overviewDateRangeFromState) {
      navigate(-1);
      return;
    }

    navigate('/');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Spinner className="size-8" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-full">
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <AlertCircle className="size-6" />
            </EmptyMedia>
            <EmptyTitle>加载失败</EmptyTitle>
            <EmptyDescription>{error}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </div>
    );
  }

  if (!summary) {
    return (
      <div className="flex items-center justify-center h-full">
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <AlertCircle className="size-6" />
            </EmptyMedia>
            <EmptyTitle>暂无数据</EmptyTitle>
            <EmptyDescription>当前时间段内没有生产数据</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </div>
    );
  }

  const chartOption = {
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'shadow',
      },
    },
    legend: {
      data: ['报工数量', '出勤人数'],
      bottom: 0,
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '15%',
      top: '10%',
      containLabel: true,
    },
    xAxis: {
      type: 'category',
      data: trend.map((t) => t.businessDate.slice(5)),
      axisTick: { alignWithLabel: true },
    },
    yAxis: [
      {
        type: 'value',
        name: '报工数量',
        position: 'left',
      },
      {
        type: 'value',
        name: '出勤人数',
        position: 'right',
      },
    ],
    series: [
      {
        name: '报工数量',
        type: 'bar',
        data: trend.map((t) => t.reportQuantity),
        itemStyle: { color: 'hsl(215 70% 30%)' },
      },
      {
        name: '出勤人数',
        type: 'line',
        yAxisIndex: 1,
        data: trend.map((t) => t.attendanceCount),
        itemStyle: { color: 'hsl(20 80% 50%)' },
      },
    ],
  };

  return (
    <div className="flex flex-col gap-4 max-w-[1600px]">
      <div className="flex flex-wrap items-center gap-3 p-4 bg-card border border-border rounded-sm">
        <Button variant="outline" onClick={handleBackToOverview}>
          <ArrowLeft className="mr-1 h-4 w-4" />
          返回总览
        </Button>

        <div className="flex items-center gap-2">
          <h1 className="text-xl font-bold">{summary.unitName}</h1>
          <Badge className={getStatusColor(summary.currentStatus)}>
            {getStatusLabel(summary.currentStatus)}
          </Badge>
        </div>

        <div className="flex items-center gap-2 ml-auto">
          <span className="text-sm text-muted-foreground">开始日期</span>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className={cn(
                  'w-[140px] justify-start text-left font-normal',
                  !startDate && 'text-muted-foreground'
                )}
              >
                <CalendarIcon className="mr-2 h-4 w-4" />
                {startDate ? format(startDate, 'yyyy-MM-dd') : '选择日期'}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={startDate}
                onSelect={handleStartDateChange}
                initialFocus
              />
            </PopoverContent>
          </Popover>

          <span className="text-sm text-muted-foreground">结束日期</span>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className={cn(
                  'w-[140px] justify-start text-left font-normal',
                  !endDate && 'text-muted-foreground'
                )}
              >
                <CalendarIcon className="mr-2 h-4 w-4" />
                {endDate ? format(endDate, 'yyyy-MM-dd') : '选择日期'}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={endDate}
                onSelect={handleEndDateChange}
                initialFocus
              />
            </PopoverContent>
          </Popover>

          <span className="text-xs text-muted-foreground">
            更新时间: {new Date(summary.refreshTime).toLocaleString()}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="border border-border">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">报工总量</CardTitle>
            <ClipboardList className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {summary.totalReportQuantity.toLocaleString()}
              <span className="text-xs font-normal text-muted-foreground ml-1">件</span>
            </div>
          </CardContent>
        </Card>

        <Card className="border border-border">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              {summary.isSingleDay ? '出勤人数' : '累计出勤人次'}
            </CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {summary.totalAttendance.toLocaleString()}
              <span className="text-xs font-normal text-muted-foreground ml-1">
                {summary.isSingleDay ? '人' : '人次'}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="border border-border">
          <CardHeader>
            <CardTitle className="text-base font-semibold">SPU明细</CardTitle>
          </CardHeader>
          <CardContent>
            {spuDetails.length === 0 ? (
              <div className="text-sm text-muted-foreground py-8 text-center">
                暂无SPU明细数据
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>SPU名称</TableHead>
                    <TableHead className="text-right">报工数量</TableHead>
                    <TableHead className="text-right">出勤人数</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {spuDetails.map((spu, index) => (
                    <TableRow key={index}>
                      <TableCell>{spu.spuName}</TableCell>
                      <TableCell className="text-right">{spu.reportQuantity}</TableCell>
                      <TableCell className="text-right">{spu.attendanceCount}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card className="border border-border">
          <CardHeader>
            <CardTitle className="text-base font-semibold">异常记录</CardTitle>
          </CardHeader>
          <CardContent>
            {exceptions.length === 0 ? (
              <div className="text-sm text-muted-foreground py-8 text-center">
                暂无异常记录
              </div>
            ) : (
              <div className="space-y-3">
                {exceptions.map((ex, index) => (
                  <div
                    key={index}
                    className="p-3 border border-border rounded-sm"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <Badge
                        variant={
                          ex.severity === 'high'
                            ? 'destructive'
                            : ex.severity === 'medium'
                            ? 'outline'
                            : 'secondary'
                        }
                      >
                        {ex.severity === 'high'
                          ? '高'
                          : ex.severity === 'medium'
                          ? '中'
                          : '低'}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {ex.businessDate.slice(0, 10)}
                      </span>
                    </div>
                    <p className="text-sm">{ex.description}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="border border-border">
        <CardHeader>
          <CardTitle className="text-base font-semibold">历史趋势</CardTitle>
        </CardHeader>
        <CardContent>
          {trend.length === 0 ? (
            <div className="text-sm text-muted-foreground py-8 text-center">
              暂无历史趋势数据
            </div>
          ) : (
            <ReactECharts option={chartOption} style={{ height: '300px' }} />
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default UnitDetailPage;
