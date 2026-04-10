import { Controller, Get, Param, Query } from '@nestjs/common';
import { UnitService } from './unit.service';
import type {
  UnitSummary,
  UnitSpuDetail,
  UnitException,
  UnitTrendItem,
} from '@shared/api.interface';

@Controller('api/unit')
export class UnitController {
  constructor(private readonly unitService: UnitService) {}

  @Get(':unitId/summary')
  async getUnitSummary(
    @Param('unitId') unitId: string,
    @Query('startDate') startDateStr?: string,
    @Query('endDate') endDateStr?: string
  ): Promise<UnitSummary> {
    const endDate = endDateStr ? new Date(endDateStr) : new Date();
    const startDate = startDateStr
      ? new Date(startDateStr)
      : new Date(endDate);

    if (!startDateStr) {
      startDate.setHours(0, 0, 0, 0);
    }
    endDate.setHours(23, 59, 59, 999);

    const isSingleDay =
      startDate.toDateString() === endDate.toDateString();

    return this.unitService.getUnitSummary(
      unitId,
      startDate,
      endDate,
      isSingleDay
    );
  }

  @Get(':unitId/spu')
  async getUnitSpuDetails(
    @Param('unitId') unitId: string,
    @Query('startDate') startDateStr?: string,
    @Query('endDate') endDateStr?: string
  ): Promise<UnitSpuDetail[]> {
    const endDate = endDateStr ? new Date(endDateStr) : new Date();
    const startDate = startDateStr
      ? new Date(startDateStr)
      : new Date(endDate);

    if (!startDateStr) {
      startDate.setHours(0, 0, 0, 0);
    }
    endDate.setHours(23, 59, 59, 999);

    return this.unitService.getUnitSpuDetails(unitId, startDate, endDate);
  }

  @Get(':unitId/exceptions')
  async getUnitExceptions(
    @Param('unitId') unitId: string,
    @Query('startDate') startDateStr?: string,
    @Query('endDate') endDateStr?: string
  ): Promise<UnitException[]> {
    const endDate = endDateStr ? new Date(endDateStr) : new Date();
    const startDate = startDateStr
      ? new Date(startDateStr)
      : new Date(endDate);

    if (!startDateStr) {
      startDate.setHours(0, 0, 0, 0);
    }
    endDate.setHours(23, 59, 59, 999);

    return this.unitService.getUnitExceptions(unitId, startDate, endDate);
  }

  @Get(':unitId/trend')
  async getUnitTrend(
    @Param('unitId') unitId: string,
    @Query('startDate') startDateStr?: string,
    @Query('endDate') endDateStr?: string
  ): Promise<UnitTrendItem[]> {
    const endDate = endDateStr ? new Date(endDateStr) : new Date();
    const startDate = startDateStr
      ? new Date(startDateStr)
      : new Date(endDate);

    if (!startDateStr) {
      startDate.setHours(0, 0, 0, 0);
    }
    endDate.setHours(23, 59, 59, 999);

    return this.unitService.getUnitTrend(unitId, startDate, endDate);
  }
}
