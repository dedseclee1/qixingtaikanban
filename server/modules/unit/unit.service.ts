import { Injectable, Inject, Logger, NotFoundException } from '@nestjs/common';
import { and, eq, gte, lte, asc, desc, sql, isNull } from 'drizzle-orm';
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
  UnitSummary,
  UnitSpuDetail,
  UnitException,
  UnitTrendItem,
} from '@shared/api.interface';

@Injectable()
export class UnitService {
  private readonly logger = new Logger(UnitService.name);

  constructor(
    @Inject(DRIZZLE_DATABASE)
    private readonly db: PostgresJsDatabase
  ) {}

  private formatDate(date: Date): string {
    return date.toISOString().split('T')[0];
  }

  validateUnit(unitId: string): void {
    if (!PRODUCTION_UNITS.includes(unitId as ProductionUnitName)) {
      throw new NotFoundException(`生产单元 ${unitId} 不存在`);
    }
  }

  async getUnitSummary(
    unitId: string,
    startDate: Date,
    endDate: Date,
    isSingleDay: boolean
  ): Promise<UnitSummary> {
    this.validateUnit(unitId);

    const startDateStr = this.formatDate(startDate);
    const endDateStr = this.formatDate(endDate);

    const summaries = await this.db
      .select({
        reportQuantity: unitSummary.reportQuantity,
        attendanceCount: unitSummary.attendanceCount,
        status: unitSummary.status,
        businessDate: unitSummary.businessDate,
      })
      .from(unitSummary)
      .where(
        and(
          eq(unitSummary.productionUnit, unitId),
          gte(unitSummary.businessDate, startDateStr),
          lte(unitSummary.businessDate, endDateStr),
          isNull(unitSummary.spu)
        )
      )
      .orderBy(desc(unitSummary.businessDate));

    let totalReportQuantity = 0;
    let totalAttendance = 0;
    let currentStatus: UnitStatus = 'pending';

    for (const summary of summaries) {
      totalReportQuantity += summary.reportQuantity ?? 0;
      totalAttendance += summary.attendanceCount ?? 0;
    }

    if (summaries.length > 0) {
      // 按日期倒序查询后，第一个元素是最新日期的状态
      const latestSummary = summaries[0];
      currentStatus = (latestSummary.status as UnitStatus) || 'pending';
    }

    return {
      unitName: unitId as ProductionUnitName,
      currentStatus,
      refreshTime: new Date().toISOString(),
      dateRange: [startDateStr, endDateStr],
      totalReportQuantity,
      totalAttendance,
      isSingleDay,
    };
  }

  async getUnitSpuDetails(
    unitId: string,
    startDate: Date,
    endDate: Date
  ): Promise<UnitSpuDetail[]> {
    this.validateUnit(unitId);

    const startDateStr = this.formatDate(startDate);
    const endDateStr = this.formatDate(endDate);

    const spuSummaries = await this.db
      .select({
        spu: unitSummary.spu,
        spuName: unitSummary.spuName,
        reportQuantity: unitSummary.reportQuantity,
        attendanceCount: unitSummary.attendanceCount,
      })
      .from(unitSummary)
      .where(
        and(
          eq(unitSummary.productionUnit, unitId),
          gte(unitSummary.businessDate, startDateStr),
          lte(unitSummary.businessDate, endDateStr),
          sql`${unitSummary.spu} IS NOT NULL`
        )
      );

    const spuMap: Record<
      string,
      { name: string; report: number; attendance: number }
    > = {};

    for (const item of spuSummaries) {
      const spu = item.spu;
      if (!spu) continue;

      if (!spuMap[spu]) {
        spuMap[spu] = {
          name: item.spuName || spu,
          report: 0,
          attendance: 0,
        };
      }
      spuMap[spu].report += item.reportQuantity ?? 0;
      spuMap[spu].attendance += item.attendanceCount ?? 0;
    }

    return Object.entries(spuMap).map(([spu, data]) => ({
      spuName: data.name,
      reportQuantity: data.report,
      attendanceCount: data.attendance,
    }));
  }

  async getUnitExceptions(
    unitId: string,
    startDate: Date,
    endDate: Date
  ): Promise<UnitException[]> {
    this.validateUnit(unitId);

    const startDateStr = this.formatDate(startDate);
    const endDateStr = this.formatDate(endDate);

    const exceptions = await this.db
      .select({
        exceptionType: exceptionRecord.exceptionType,
        severity: exceptionRecord.severity,
        description: exceptionRecord.description,
        businessDate: exceptionRecord.businessDate,
      })
      .from(exceptionRecord)
      .where(
        and(
          eq(exceptionRecord.productionUnit, unitId),
          gte(exceptionRecord.businessDate, startDateStr),
          lte(exceptionRecord.businessDate, endDateStr)
        )
      )
      .orderBy(asc(exceptionRecord.createdAt));

    return exceptions.map((ex) => ({
      exceptionType: ex.exceptionType,
      severity: ex.severity as 'low' | 'medium' | 'high',
      description: ex.description || '',
      businessDate: ex.businessDate || '',
    }));
  }

  async getUnitTrend(
    unitId: string,
    startDate: Date,
    endDate: Date
  ): Promise<UnitTrendItem[]> {
    this.validateUnit(unitId);

    const startDateStr = this.formatDate(startDate);
    const endDateStr = this.formatDate(endDate);

    const summaries = await this.db
      .select({
        businessDate: unitSummary.businessDate,
        reportQuantity: unitSummary.reportQuantity,
        attendanceCount: unitSummary.attendanceCount,
        status: unitSummary.status,
      })
      .from(unitSummary)
      .where(
        and(
          eq(unitSummary.productionUnit, unitId),
          gte(unitSummary.businessDate, startDateStr),
          lte(unitSummary.businessDate, endDateStr),
          isNull(unitSummary.spu)
        )
      )
      .orderBy(asc(unitSummary.businessDate));

    return summaries.map((s) => ({
      businessDate: s.businessDate,
      reportQuantity: s.reportQuantity ?? 0,
      attendanceCount: s.attendanceCount ?? 0,
      status: (s.status as UnitStatus) || 'pending',
    }));
  }
}
