import { useState, useEffect, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  getOverviewStats,
  getOverviewUnits,
} from '@client/src/api';
import { OverviewFilter } from './OverviewFilter';
import { KpiCards } from './KpiCards';
import { UnitMatrix } from './UnitMatrix';
import { Spinner } from '@/components/ui/spinner';
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription } from '@/components/ui/empty';
import { AlertCircle } from 'lucide-react';
import {
  buildOverviewDateRouteState,
  getOverviewDateRangeFromState,
  getTodayOverviewDateRange,
} from '@/utils/overview-date-route-state';
import type {
  OverviewStats,
  OverviewUnit,
} from '@shared/api.interface';

const OverviewPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const initialDateRange =
    getOverviewDateRangeFromState(location.state) ??
    getTodayOverviewDateRange();
  const [startDate, setStartDate] = useState<string>(initialDateRange.startDate);
  const [endDate, setEndDate] = useState<string>(initialDateRange.endDate);
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [units, setUnits] = useState<OverviewUnit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [statsRes, unitsRes] = await Promise.all([
        getOverviewStats(startDate, endDate),
        getOverviewUnits(startDate, endDate),
      ]);
      setStats(statsRes);
      setUnits(unitsRes);
    } catch (err) {
      setError('数据加载失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    const routeDateRange = getOverviewDateRangeFromState(location.state);

    if (
      routeDateRange?.startDate === startDate &&
      routeDateRange?.endDate === endDate
    ) {
      return;
    }

    navigate(
      {
        pathname: location.pathname,
        search: location.search,
        hash: location.hash,
      },
      {
        replace: true,
        state: buildOverviewDateRouteState(
          { startDate, endDate },
          location.state
        ),
      }
    );
  }, [
    endDate,
    location.hash,
    location.pathname,
    location.search,
    location.state,
    navigate,
    startDate,
  ]);

  const handleDateChange = (start: string, end: string) => {
    setStartDate(start);
    setEndDate(end);
  };

  const handleUnitClick = (unitId: string) => {
    navigate(`/unit/${encodeURIComponent(unitId)}`, {
      state: buildOverviewDateRouteState(
        { startDate, endDate },
        location.state
      ),
    });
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
      <UnitMatrix units={units} onUnitClick={handleUnitClick} />
    </div>
  );
};

export default OverviewPage;
