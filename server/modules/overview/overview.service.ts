import { Injectable, Inject, Logger } from '@nestjs/common';
import { and, eq, isNull, gte, lte, desc, sql } from 'drizzle-orm';
import {
  DRIZZLE_DATABASE,
  type PostgresJsDatabase,
} from '@lark-apaas/fullstack-nestjs-core';
import {
  unitSummary,
  exceptionRecord,
} from '@server/database/schema';
import {
  PRODUCTION_UNITS,
  type ProductionUnitName,
  type UnitStatus,
} from '@server/common/constants/production-units';
import type {
  OverviewStats,
  OverviewUnit,
  OverviewException,
  UnitSpuItem,
} from '@shared/api.interface';

@Injectable()
export class OverviewService {
  private readonly logger = new Logger(OverviewService.name);

  constructor(
    @Inject(DRIZZLE_DATABASE)
    private readonly db: PostgresJsDatabase
  ) {}

  private formatDate(date: Date): string {
    return date.toISOString().split('T')[0];
  }

  async getStats(
    startDate: Date,
    endDate: Date,
    isSingleDay: boolean
  ): Promise<OverviewStats> {
    const startDateStr = this.formatDate(startDate);
    const endDateStr = this.formatDate(endDate);

    // 按 productionUnit 聚合所有日期的数据
    const unitDailySummariesRaw = await this.db
      .select({
        productionUnit: unitSummary.productionUnit,
        reportQuantity: unitSummary.reportQuantity,
        attendanceCount: unitSummary.attendanceCount,
        status: unitSummary.status,
        businessDate: unitSummary.businessDate,
      })
      .from(unitSummary)
      .where(
        and(
          gte(unitSummary.businessDate, startDateStr),
          lte(unitSummary.businessDate, endDateStr),
          isNull(unitSummary.spu)
        )
      );

    // 按 productionUnit 聚合
    const unitAggregationMap = new Map<string, { reportQuantity: number; attendanceCount: number; latestStatus: string; latestDate: string }>();
    for (const item of unitDailySummariesRaw) {
      if (!item.productionUnit) continue;
      const existing = unitAggregationMap.get(item.productionUnit);
      const itemDate = item.businessDate || '';
      if (existing) {
        existing.reportQuantity += item.reportQuantity ?? 0;
        existing.attendanceCount += item.attendanceCount ?? 0;
        // 保留最新日期的状态
        if (itemDate > existing.latestDate) {
          existing.latestStatus = item.status || 'pending';
          existing.latestDate = itemDate;
        }
      } else {
        unitAggregationMap.set(item.productionUnit, {
          reportQuantity: item.reportQuantity ?? 0,
          attendanceCount: item.attendanceCount ?? 0,
          latestStatus: item.status || 'pending',
          latestDate: itemDate,
        });
      }
    }

    // 转换为与原始代码兼容的格式
    const unitDailySummaries = Array.from(unitAggregationMap.entries()).map(([productionUnit, data]) => ({
      productionUnit,
      reportQuantity: data.reportQuantity,
      attendanceCount: data.attendanceCount,
      status: data.latestStatus,
    }));

    const unitSpuSummaries = await this.db
      .select({
        spu: unitSummary.spu,
        reportQuantity: unitSummary.reportQuantity,
        attendanceCount: unitSummary.attendanceCount,
      })
      .from(unitSummary)
      .where(
        and(
          gte(unitSummary.businessDate, startDateStr),
          lte(unitSummary.businessDate, endDateStr),
          sql`${unitSummary.spu} IS NOT NULL`
        )
      );

    const uniqueSpus = new Set(unitSpuSummaries.map((s) => s.spu));

    let totalReportQuantity = 0;
    let totalAttendance = 0;
    let runningUnits = 0;
    let abnormalUnits = 0;
    let normalCount = 0;
    let pendingCount = 0;

    for (const unit of PRODUCTION_UNITS) {
      const unitDaily = unitDailySummaries.find(
        (s) => s.productionUnit === unit
      );

      if (unitDaily) {
        totalReportQuantity += unitDaily.reportQuantity ?? 0;
        totalAttendance += unitDaily.attendanceCount ?? 0;

        if ((unitDaily.reportQuantity ?? 0) > 0) {
          runningUnits++;
        }

        const status = unitDaily.status as UnitStatus;
        if (status === 'normal') {
          normalCount++;
        } else if (status === 'abnormal') {
          abnormalUnits++;
        } else if (status === 'pending') {
          pendingCount++;
        }
      } else {
        pendingCount++;
      }
    }

    return {
      totalReportQuantity,
      totalAttendance,
      runningUnits,
      pendingUnits: pendingCount,
      participatedSpuCount: uniqueSpus.size,
      abnormalUnits,
      statusStats: {
        normal: normalCount,
        abnormal: abnormalUnits,
        pending: pendingCount,
      },
      dataSourceMode: 'Excel导入',
      refreshTime: new Date().toISOString(),
      isSingleDay,
    };
  }

  async getUnits(
    startDate: Date,
    endDate: Date
  ): Promise<OverviewUnit[]> {
    const startDateStr = this.formatDate(startDate);
    const endDateStr = this.formatDate(endDate);

    // 查询所有单元级汇总（不含SPU维度），并按 productionUnit 聚合
    const unitSummariesRaw = await this.db
      .select({
        productionUnit: unitSummary.productionUnit,
        reportQuantity: unitSummary.reportQuantity,
        attendanceCount: unitSummary.attendanceCount,
        status: unitSummary.status,
        businessDate: unitSummary.businessDate,
      })
      .from(unitSummary)
      .where(
        and(
          gte(unitSummary.businessDate, startDateStr),
          lte(unitSummary.businessDate, endDateStr),
          isNull(unitSummary.spu)
        )
      );

    // 按 productionUnit 聚合所有日期的数据
    const unitAggregationMap = new Map<string, { reportQuantity: number; attendanceCount: number; latestStatus: UnitStatus; latestDate: string }>();
    for (const item of unitSummariesRaw) {
      if (!item.productionUnit) continue;
      const existing = unitAggregationMap.get(item.productionUnit);
      const itemDate = item.businessDate || '';
      if (existing) {
        existing.reportQuantity += item.reportQuantity ?? 0;
        existing.attendanceCount += item.attendanceCount ?? 0;
        // 保留最新日期的状态
        if (itemDate > existing.latestDate) {
          existing.latestStatus = (item.status as UnitStatus) || 'pending';
          existing.latestDate = itemDate;
        }
      } else {
        unitAggregationMap.set(item.productionUnit, {
          reportQuantity: item.reportQuantity ?? 0,
          attendanceCount: item.attendanceCount ?? 0,
          latestStatus: (item.status as UnitStatus) || 'pending',
          latestDate: itemDate,
        });
      }
    }

    // 转换为兼容格式
    const unitSummaries = Array.from(unitAggregationMap.entries()).map(([productionUnit, data]) => ({
      productionUnit,
      reportQuantity: data.reportQuantity,
      attendanceCount: data.attendanceCount,
      status: data.latestStatus,
    }));

    const unitSpuSummaries = await this.db
      .select({
        productionUnit: unitSummary.productionUnit,
        spu: unitSummary.spu,
        spuName: unitSummary.spuName,
        reportQuantity: unitSummary.reportQuantity,
        attendanceCount: unitSummary.attendanceCount,
      })
      .from(unitSummary)
      .where(
        and(
          gte(unitSummary.businessDate, startDateStr),
          lte(unitSummary.businessDate, endDateStr),
          sql`${unitSummary.spu} IS NOT NULL`
        )
      );

    // 按 (productionUnit, spu) 聚合 SPU 数据
    const spuAggregationMap = new Map<string, { spuName: string; reportQuantity: number; attendanceCount: number }>();
    for (const item of unitSpuSummaries) {
      if (!item.productionUnit || !item.spu) continue;
      const key = `${item.productionUnit}|${item.spu}`;
      const existing = spuAggregationMap.get(key);
      if (existing) {
        existing.reportQuantity += item.reportQuantity ?? 0;
        existing.attendanceCount += item.attendanceCount ?? 0;
      } else {
        spuAggregationMap.set(key, {
          spuName: item.spuName || item.spu,
          reportQuantity: item.reportQuantity ?? 0,
          attendanceCount: item.attendanceCount ?? 0,
        });
      }
    }

    // 按生产单元分组
    const unitsByProductionUnit: Record<string, UnitSpuItem[]> = {};
    for (const [key, data] of spuAggregationMap) {
      const [unit] = key.split('|');
      if (!unitsByProductionUnit[unit]) {
        unitsByProductionUnit[unit] = [];
      }
      unitsByProductionUnit[unit].push(data);
    }

    const result: OverviewUnit[] = [];
    for (const unit of PRODUCTION_UNITS) {
      const summary = unitSummaries.find((s) => s.productionUnit === unit);
      const spuList = unitsByProductionUnit[unit] || [];

      let status: UnitStatus = 'pending';
      let statusReason: string | undefined;

      if (summary) {
        status = (summary.status as UnitStatus) || 'pending';
        if (status === 'abnormal') {
          statusReason = '有出勤无报工产出';
        }
      }

      result.push({
        unitId: unit,
        unitName: unit as ProductionUnitName,
        status,
        attendanceCount: summary?.attendanceCount ?? 0,
        spuList,
        statusReason,
      });
    }

    return result;
  }

  async getExceptions(
    startDate: Date,
    endDate: Date
  ): Promise<OverviewException[]> {
    const startDateStr = this.formatDate(startDate);
    const endDateStr = this.formatDate(endDate);

    const exceptions = await this.db
      .select({
        productionUnit: exceptionRecord.productionUnit,
        description: exceptionRecord.description,
        businessDate: exceptionRecord.businessDate,
      })
      .from(exceptionRecord)
      .where(
        and(
          gte(exceptionRecord.businessDate, startDateStr),
          lte(exceptionRecord.businessDate, endDateStr),
          eq(exceptionRecord.status, 'pending')
        )
      )
      .orderBy(desc(exceptionRecord.createdAt));

    return exceptions.map((ex) => ({
      unitId: ex.productionUnit || 'unknown',
      unitName: ex.productionUnit || '未知单元',
      exceptionReason: ex.description || '未知异常',
      businessDate: ex.businessDate || '',
    }));
  }
}
