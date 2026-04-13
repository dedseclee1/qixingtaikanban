import { useState, useEffect } from 'react';
import { format, subDays } from 'date-fns';
import { CalendarIcon, RotateCcw, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { cn } from '@/lib/utils';

interface OverviewFilterProps {
  startDate: string;
  endDate: string;
  onDateChange: (start: string, end: string) => void;
  onRefresh: () => void;
}

export const OverviewFilter = ({
  startDate,
  endDate,
  onDateChange,
  onRefresh,
}: OverviewFilterProps) => {
  const [localStartDate, setLocalStartDate] = useState<Date | undefined>(
    startDate ? new Date(startDate) : undefined
  );
  const [localEndDate, setLocalEndDate] = useState<Date | undefined>(
    endDate ? new Date(endDate) : undefined
  );
  const [startOpen, setStartOpen] = useState(false);
  const [endOpen, setEndOpen] = useState(false);

  useEffect(() => {
    if (!startDate) {
      const today = new Date();
      setLocalStartDate(today);
      setLocalEndDate(today);
      onDateChange(format(today, 'yyyy-MM-dd'), format(today, 'yyyy-MM-dd'));
    }
  }, []);

  useEffect(() => {
    if (startDate) {
      setLocalStartDate(new Date(startDate));
    }
  }, [startDate]);

  useEffect(() => {
    if (endDate) {
      setLocalEndDate(new Date(endDate));
    }
  }, [endDate]);

  const handleStartDateChange = (date: Date | undefined) => {
    if (date) {
      setLocalStartDate(date);
      setStartOpen(false);
      onDateChange(format(date, 'yyyy-MM-dd'), endDate || format(date, 'yyyy-MM-dd'));
    }
  };

  const handleEndDateChange = (date: Date | undefined) => {
    if (date) {
      setLocalEndDate(date);
      setEndOpen(false);
      onDateChange(startDate || format(date, 'yyyy-MM-dd'), format(date, 'yyyy-MM-dd'));
    }
  };

  const handleToday = () => {
    const today = new Date();
    setLocalStartDate(today);
    setLocalEndDate(today);
    onDateChange(format(today, 'yyyy-MM-dd'), format(today, 'yyyy-MM-dd'));
  };

  const handleLast7Days = () => {
    const end = new Date();
    const start = subDays(end, 6);
    setLocalStartDate(start);
    setLocalEndDate(end);
    onDateChange(format(start, 'yyyy-MM-dd'), format(end, 'yyyy-MM-dd'));
  };

  const handleReset = () => {
    const today = new Date();
    setLocalStartDate(today);
    setLocalEndDate(today);
    onDateChange(format(today, 'yyyy-MM-dd'), format(today, 'yyyy-MM-dd'));
  };

  return (
    <div className="flex flex-wrap items-center gap-3 p-4 bg-card border border-border rounded-sm">
      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">开始日期</span>
        <Popover open={startOpen} onOpenChange={setStartOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              className={cn(
                'w-[140px] justify-start text-left font-normal',
                !localStartDate && 'text-muted-foreground'
              )}
            >
              <CalendarIcon className="mr-2 h-4 w-4" />
              {localStartDate ? format(localStartDate, 'yyyy-MM-dd') : '选择日期'}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="single"
              selected={localStartDate}
              onSelect={handleStartDateChange}
            />
          </PopoverContent>
        </Popover>
      </div>

      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">结束日期</span>
        <Popover open={endOpen} onOpenChange={setEndOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              className={cn(
                'w-[140px] justify-start text-left font-normal',
                !localEndDate && 'text-muted-foreground'
              )}
            >
              <CalendarIcon className="mr-2 h-4 w-4" />
              {localEndDate ? format(localEndDate, 'yyyy-MM-dd') : '选择日期'}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="single"
              selected={localEndDate}
              onSelect={handleEndDateChange}
            />
          </PopoverContent>
        </Popover>
      </div>

      <div className="flex items-center gap-2 ml-auto">
        <Button variant="outline" size="sm" onClick={handleToday}>
          今天
        </Button>
        <Button variant="outline" size="sm" onClick={handleLast7Days}>
          最近7天
        </Button>
        <Button variant="outline" size="sm" onClick={onRefresh}>
          <RefreshCw className="mr-1 h-4 w-4" />
          刷新
        </Button>
        <Button variant="ghost" size="sm" onClick={handleReset}>
          <RotateCcw className="mr-1 h-4 w-4" />
          重置
        </Button>
      </div>
    </div>
  );
};
