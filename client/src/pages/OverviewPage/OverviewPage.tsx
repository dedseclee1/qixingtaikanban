import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getOverviewStats,
  getOverviewUnits,
  getOverviewExceptions,
} from '@client/src/api';
import { OverviewFilter } from './OverviewFilter';
import { KpiCards } from './KpiCards';
import { UnitMatrix } from './UnitMatrix';
import { ExceptionList } from './ExceptionList';
import { Spinner } from '@/components/ui/spinner';
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription } from '@/components/ui/empty';
import { AlertCircle } from 'lucide-react';
import type {
  OverviewStats,
  OverviewUnit,
  OverviewException,
} from '@shared/api.interface';

const OverviewPage = () => {
  const navigate = useNavigate();
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [units, setUnits] = useState<OverviewUnit[]>([]);
  const [exceptions, setExceptions] = useState<OverviewException[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [statsRes, unitsRes, exceptionsRes] = await Promise.all([
        getOverviewStats(startDate, endDate),
        getOverviewUnits(startDate, endDate),
        getOverviewExceptions(startDate, endDate),
      ]);
      setStats(statsRes);
      setUnits(unitsRes);
      setExceptions(exceptionsRes);
    } catch (err) {
      setError('数据加载失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleDateChange = (start: string, end: string) => {
    setStartDate(start);
    setEndDate(end);
  };

  const handleUnitClick = (unitId: string) => {
    navigate(`/unit/${encodeURIComponent(unitId)}`);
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

  if (!stats) {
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

  return (
    <div className="flex flex-col gap-4 max-w-[1600px]">
      <OverviewFilter
        startDate={startDate}
        endDate={endDate}
        onDateChange={handleDateChange}
        onRefresh={fetchData}
      />

      <KpiCards stats={stats} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2">
          <UnitMatrix units={units} onUnitClick={handleUnitClick} />
        </div>
        <div>
          <ExceptionList
            exceptions={exceptions}
            onUnitClick={handleUnitClick}
          />
        </div>
      </div>
    </div>
  );
};

export default OverviewPage;
