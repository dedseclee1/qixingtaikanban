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

      for (const detail of splitDetails) {
        const spuName = spuNameMap.get(detail.spu) || detail.spu;

        await this.db
          .insert(unitSummary)
          .values({
            businessDate,
            productionUnit,
            spu: detail.spu,
            spuName,
            reportQuantity: detail.quantity,
            attendanceCount: 0,
            status: 'normal',
          })
          .onConflictDoUpdate({
            target: [
              unitSummary.businessDate,
              unitSummary.productionUnit,
              unitSummary.spu,
            ],
            set: {
              reportQuantity: sql`${unitSummary.reportQuantity} + ${detail.quantity}`,
            },
          });
      }

      await this.db
        .update(unitSummary)
        .set({
          status: 'normal',
        })
        .where(
          and(
            eq(unitSummary.productionUnit, productionUnit),
            eq(unitSummary.businessDate, businessDate),
            isNull(unitSummary.spu)
          )
        );
    }

    await this.db
      .update(rawReport)
      .set({
        mappingStatus: 'success',
      })
      .where(eq(rawReport.ambiguityId, ambiguityId));

    return {
      success: true,
      ambiguityId,
      status: 'completed',
    };
  }
}
