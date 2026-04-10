import { Controller, Get, Query, Logger } from '@nestjs/common';
import { OverviewService } from './overview.service';
import type {
  OverviewStats,
  OverviewUnit,
  OverviewException,
} from '@shared/api.interface';

@Controller('api/overview')
export class OverviewController {
  private readonly logger = new Logger(OverviewController.name);

  constructor(private readonly overviewService: OverviewService) {}

  @Get('stats')
  async getStats(
    @Query('startDate') startDateStr?: string,
    @Query('endDate') endDateStr?: string
  ): Promise<OverviewStats> {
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

    return this.overviewService.getStats(startDate, endDate, isSingleDay);
  }

  @Get('units')
  async getUnits(
    @Query('startDate') startDateStr?: string,
    @Query('endDate') endDateStr?: string
  ): Promise<OverviewUnit[]> {
    const endDate = endDateStr ? new Date(endDateStr) : new Date();
    const startDate = startDateStr
      ? new Date(startDateStr)
      : new Date(endDate);

    if (!startDateStr) {
      startDate.setHours(0, 0, 0, 0);
    }
    endDate.setHours(23, 59, 59, 999);

    return this.overviewService.getUnits(startDate, endDate);
  }

  @Get('exceptions')
  async getExceptions(
    @Query('startDate') startDateStr?: string,
    @Query('endDate') endDateStr?: string
  ): Promise<OverviewException[]> {
    const endDate = endDateStr ? new Date(endDateStr) : new Date();
    const startDate = startDateStr
      ? new Date(startDateStr)
      : new Date(endDate);

    if (!startDateStr) {
      startDate.setHours(0, 0, 0, 0);
    }
    endDate.setHours(23, 59, 59, 999);

    return this.overviewService.getExceptions(startDate, endDate);
  }
}
