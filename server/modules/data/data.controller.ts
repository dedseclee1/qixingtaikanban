import {
  Controller,
  Get,
  Post,
  Query,
  Param,
  Body,
  Res,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { NeedLogin } from '@lark-apaas/fullstack-nestjs-core';
import { DataService } from './data.service';
import type {
  ImportType,
  CoverMode,
  UploadValidateResponse,
  UploadConfirmResponse,
  ImportRecordListResponse,
} from '@shared/api.interface';

@Controller('api/data')
export class DataController {
  private readonly logger = new Logger(DataController.name);

  constructor(private readonly dataService: DataService) {}

  @Get('template/:type')
  async downloadTemplate(
    @Param('type') type: ImportType,
    @Res() res: Response
  ) {
    const buffer = this.dataService.generateTemplate(type);
    const filenameMap: Record<ImportType, string> = {
      bom: 'BOM导入模板.xlsx',
      report: '报工导入模板.xlsx',
      attendance: '出勤导入模板.xlsx',
    };

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${encodeURIComponent(filenameMap[type])}"`
    );
    res.send(buffer);
  }

  @Post('upload/validate')
  @NeedLogin()
  async validateUpload(
    @Body()
    body: {
      fileName: string;
      type: ImportType;
      coverMode: CoverMode;
      totalRows: number;
    }
  ): Promise<UploadValidateResponse> {
    return this.dataService.validateUpload(
      body.fileName,
      body.type,
      body.coverMode,
      body.totalRows
    );
  }

  @Post('upload/confirm')
  @NeedLogin()
  async confirmImport(
    @Body()
    body: {
      importRecordId: string;
      type: ImportType;
      rows: Record<string, unknown>[];
      isLastBatch?: boolean;
      batchIndex?: number;
      cumulativeStats?: { totalCount: number; successCount: number; failedCount: number; ambiguityCount: number };
    }
  ): Promise<UploadConfirmResponse> {
    return this.dataService.confirmImport(
      body.importRecordId,
      body.type,
      body.rows,
      body.isLastBatch,
      body.batchIndex,
      body.cumulativeStats
    );
  }

  @Get('import-records')
  async getImportRecords(
    @Query('page') pageStr: string = '1',
    @Query('pageSize') pageSizeStr: string = '20'
  ): Promise<ImportRecordListResponse> {
    const page = parseInt(pageStr, 10) || 1;
    const pageSize = Math.min(parseInt(pageSizeStr, 10) || 20, 100);
    return this.dataService.getImportRecords(page, pageSize);
  }

  @Post('summarize')
  @NeedLogin()
  async summarizeData(
    @Body() body: { type: ImportType; importBatchId?: string }
  ): Promise<{ success: boolean; message: string }> {
    try {
      await this.dataService.summarizeData(body.type, body.importBatchId || '');
      return { success: true, message: '数据汇总已触发' };
    } catch (err) {
      return { success: false, message: String(err) };
    }
  }

  @Post('rebuild-summary')
  @NeedLogin()
  async rebuildUnitSummary(): Promise<{
    success: boolean;
    message: string;
    reportSummaryCount: number;
    attendanceSummaryCount: number;
    ambiguitySummaryCount: number;
  }> {
    return this.dataService.rebuildUnitSummary();
  }
}
