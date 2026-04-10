import { Card, CardHeader, CardContent } from '@/components/ui/card';
import {
  ClipboardList,
  Users,
  Play,
  Clock,
  Package,
  AlertTriangle,
} from 'lucide-react';
import type { OverviewStats } from '@shared/api.interface';

interface KpiCardsProps {
  stats: OverviewStats;
}

export const KpiCards = ({ stats }: KpiCardsProps) => {
  const cards = [
    {
      title: '总报工数',
      value: stats.totalReportQuantity,
      icon: ClipboardList,
      unit: '件',
    },
    {
      title: stats.isSingleDay ? '出勤人数' : '累计出勤人次',
      value: stats.totalAttendance,
      icon: Users,
      unit: '人',
    },
    {
      title: '开工单元',
      value: stats.runningUnits,
      icon: Play,
      unit: '个',
    },
    {
      title: '未开工单元',
      value: stats.pendingUnits,
      icon: Clock,
      unit: '个',
    },
    {
      title: '参与产品',
      value: stats.participatedSpuCount,
      icon: Package,
      unit: '个',
    },
    {
      title: '异常单元',
      value: stats.abnormalUnits,
      icon: AlertTriangle,
      unit: '个',
      highlight: stats.abnormalUnits > 0,
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
      {cards.map((card) => (
        <Card
          key={card.title}
          className={`border border-border ${card.highlight ? 'border-status-warn' : ''}`}
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <span className="text-xs text-muted-foreground">{card.title}</span>
            <card.icon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {card.value.toLocaleString()}
              <span className="text-xs font-normal text-muted-foreground ml-1">
                {card.unit}
              </span>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
};
