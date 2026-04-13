import { Injectable, Inject, Logger, BadRequestException } from '@nestjs/common';
import { and, eq, desc, sql, isNull, inArray } from 'drizzle-orm';
import {
  DRIZZLE_DATABASE,
  type PostgresJsDatabase,
} from '@lark-apaas/fullstack-nestjs-core';
import {
  ambiguitySplitResult,
  unitSummary,
  rawReport,
  bomMapping,
  importRecord,
} from '@server/database/schema';
import type { Request } from 'express';
import type {
  AmbiguityListResponse,
  AmbiguityItem,
  AmbiguitySplitRequest,
  AmbiguitySplitResponse,
  SplitStatus,
} from '@shared/api.interface';

interface CandidateSpu {
  spu: string;
  spuName: string;
}

interface SplitDetail {
  spu: string;
  quantity: number;
}

@Injectable()
export class AmbiguityService {
  private readonly logger = new Logger(AmbiguityService.name);

  constructor(
    @Inject(DRIZZLE_DATABASE)
    private readonly db: PostgresJsDatabase
  ) {}

  private calculateSummaryStatus(reportQuantity: number, attendanceCount: number): 'normal' | 'abnormal' | 'pending' {
    if (reportQuantity > 0) {
      return 'normal';
    }
    if (attendanceCount > 0) {
      return 'abnormal';
    }
    return 'pending';
  }

  async getAmbiguityList(
    status: SplitStatus,
    page: number,
    pageSize: number
  ): Promise<AmbiguityListResponse> {
    const offset = (page - 1) * pageSize;

    const items = await this.db
      .select({
        id: ambiguitySplitResult.id,
        productCode: ambiguitySplitResult.productCode,
        productName: ambiguitySplitResult.productName,
        businessDate: ambiguitySplitResult.businessDate,
        productionUnit: ambiguitySplitResult.productionUnit,
        totalQuantity: ambiguitySplitResult.totalQuantity,
        candidateSpus: ambiguitySplitResult.candidateSpus,
        status: ambiguitySplitResult.status,
        importBatchId: ambiguitySplitResult.importBatchId,
      })
      .from(ambiguitySplitResult)
      .where(eq(ambiguitySplitResult.status, status))
      .orderBy(desc(ambiguitySplitResult.createdAt))
      .limit(pageSize)
      .offset(offset);

    const countResult = await this.db
      .select({ count: sql<number>`count(*)` })
      .from(ambiguitySplitResult)
      .where(eq(ambiguitySplitResult.status, status));

    return {
      items: items.map((item) => ({
        id: item.id,
        productCode: item.productCode,
        productName: item.productName || '',
        businessDate: item.businessDate || '',
        productionUnit: item.productionUnit || '',
        totalQuantity: item.totalQuantity,
        candidateSpus: (item.candidateSpus as CandidateSpu[]) || [],
        status: item.status as SplitStatus,
        importBatchId: item.importBatchId || '',
      })),
      total: countResult[0].count,
    };
  }

  async submitSplit(
    ambiguityId: string,
    splitDetails: SplitDetail[],
    remark: string | undefined,
    req: Request
  ): Promise<AmbiguitySplitResponse> {
    const ambiguity = await this.db
      .select()
      .from(ambiguitySplitResult)
      .where(eq(ambiguitySplitResult.id, ambiguityId))
      .limit(1);

    if (ambiguity.length === 0) {
      throw new BadRequestException('歧义任务不存在');
    }

    if (ambiguity[0].status !== 'pending') {
      throw new BadRequestException('该歧义任务已处理');
    }

    const totalQuantity = ambiguity[0].totalQuantity;
    const totalSplit = splitDetails.reduce((sum, d) => sum + d.quantity, 0);

    if (totalSplit !== totalQuantity) {
      throw new BadRequestException(
        `分配数量总和(${totalSplit})必须等于待分配总量(${totalQuantity})`
      );
    }

    const userId: string = req.userContext?.userId || '';

    await this.db
      .update(ambiguitySplitResult)
      .set({
        splitDetails: splitDetails as unknown as unknown[],
        status: 'completed',
        confirmedBy: userId,
        confirmedAt: new Date(),
        remark: remark || null,
      })
      .where(eq(ambiguitySplitResult.id, ambiguityId));

    const businessDate = ambiguity[0].businessDate;
    const productionUnit = ambiguity[0].productionUnit;

    if (businessDate && productionUnit) {
      // 批量查询所有 spu 对应的真实 spuName
      const spus = [...new Set(splitDetails.map(d => d.spu))];
      const spuNameMap = new Map<string, string>();
      if (spus.length > 0) {
        const spuRows = await this.db
          .select({ spu: bomMapping.spu, spuName: bomMapping.spuName })
          .from(bomMapping)
          .where(inArray(bomMapping.spu, spus));
        for (const item of spuRows) {
          if (item.spu) spuNameMap.set(item.spu, item.spuName || item.spu);
        }
      }

      // 计算拆分总量，用于更新单元总报工
      const totalSplitQuantity = splitDetails.reduce((sum, d) => sum + d.quantity, 0);

      for (const detail of splitDetails) {
        const spuName = spuNameMap.get(detail.spu) || detail.spu;

        // 显式查找后更新/插入，避免 onConflictDoUpdate 依赖唯一约束
        const existing = await this.db
          .select({
            id: unitSummary.id,
            reportQuantity: unitSummary.reportQuantity,
            attendanceCount: unitSummary.attendanceCount,
          })
          .from(unitSummary)
          .where(
            and(
              eq(unitSummary.businessDate, businessDate),
              eq(unitSummary.productionUnit, productionUnit),
              eq(unitSummary.spu, detail.spu)
            )
          )
          .limit(1);

        if (existing.length > 0) {
          const nextReportQuantity = (existing[0].reportQuantity ?? 0) + detail.quantity;
          const nextAttendanceCount = existing[0].attendanceCount ?? 0;
          await this.db
            .update(unitSummary)
            .set({
              reportQuantity: nextReportQuantity,
              status: this.calculateSummaryStatus(nextReportQuantity, nextAttendanceCount),
            })
            .where(eq(unitSummary.id, existing[0].id));
        } else {
          await this.db.insert(unitSummary).values({
            businessDate,
            productionUnit,
            spu: detail.spu,
            spuName,
            reportQuantity: detail.quantity,
            attendanceCount: 0,
            status: 'normal',
          });
        }
      }

      // 更新单元总报工（spu 为 null 的行），累加拆分数量
      const existingUnitSummary = await this.db
        .select({ id: unitSummary.id, reportQuantity: unitSummary.reportQuantity })
        .from(unitSummary)
        .where(
          and(
            eq(unitSummary.productionUnit, productionUnit),
            eq(unitSummary.businessDate, businessDate),
            isNull(unitSummary.spu)
          )
        )
        .limit(1);

      if (existingUnitSummary.length > 0) {
        await this.db
          .update(unitSummary)
          .set({
            reportQuantity: (existingUnitSummary[0].reportQuantity ?? 0) + totalSplitQuantity,
            status: 'normal',
          })
          .where(eq(unitSummary.id, existingUnitSummary[0].id));
      } else {
        // 如果不存在单元汇总行，则创建新行
        await this.db.insert(unitSummary).values({
          businessDate,
          productionUnit,
          spu: null,
          spuName: null,
          reportQuantity: totalSplitQuantity,
          attendanceCount: 0,
          status: 'normal',
        });
      }
    }

    await this.db
      .update(rawReport)
      .set({
        mappingStatus: 'success',
      })
      .where(eq(rawReport.ambiguityId, ambiguityId));

    // 更新 importRecord 的 pendingSplitQuantity 和 completedSplitQuantity
    const ambiguityData = await this.db
      .select({ importBatchId: ambiguitySplitResult.importBatchId, totalQuantity: ambiguitySplitResult.totalQuantity })
      .from(ambiguitySplitResult)
      .where(eq(ambiguitySplitResult.id, ambiguityId))
      .limit(1);

    if (ambiguityData[0]?.importBatchId) {
      const importRecData = await this.db
        .select({ pendingSplitQuantity: importRecord.pendingSplitQuantity, completedSplitQuantity: importRecord.completedSplitQuantity })
        .from(importRecord)
        .where(eq(importRecord.id, ambiguityData[0].importBatchId))
        .limit(1);

      if (importRecData[0]) {
        const pendingQty = Math.max(0, (importRecData[0].pendingSplitQuantity ?? 0) - (ambiguityData[0].totalQuantity ?? 0));
        const completedQty = (importRecData[0].completedSplitQuantity ?? 0) + (ambiguityData[0].totalQuantity ?? 0);

        await this.db
          .update(importRecord)
          .set({
            pendingSplitQuantity: pendingQty,
            completedSplitQuantity: completedQty,
          })
          .where(eq(importRecord.id, ambiguityData[0].importBatchId));
      }
    }

    return {
      success: true,
      ambiguityId,
      status: 'completed',
    };
  }
}
