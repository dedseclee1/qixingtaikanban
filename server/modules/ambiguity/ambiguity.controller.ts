import {
  Controller,
  Get,
  Post,
  Query,
  Body,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { NeedLogin } from '@lark-apaas/fullstack-nestjs-core';
import { AmbiguityService } from './ambiguity.service';
import type {
  AmbiguityListResponse,
  AmbiguitySplitResponse,
  SplitStatus,
} from '@shared/api.interface';

@Controller('api/ambiguity')
export class AmbiguityController {
  constructor(private readonly ambiguityService: AmbiguityService) {}

  @Get('list')
  async getAmbiguityList(
    @Query('status') status: SplitStatus = 'pending',
    @Query('page') pageStr: string = '1',
    @Query('pageSize') pageSizeStr: string = '20'
  ): Promise<AmbiguityListResponse> {
    const page = parseInt(pageStr, 10) || 1;
    const pageSize = Math.min(parseInt(pageSizeStr, 10) || 20, 100);
    return this.ambiguityService.getAmbiguityList(status, page, pageSize);
  }

  @Post('split')
  @NeedLogin()
  async submitSplit(
    @Body()
    body: {
      ambiguityId: string;
      splitDetails: Array<{ spu: string; quantity: number }>;
      remark?: string;
    },
    @Req() req: Request
  ): Promise<AmbiguitySplitResponse> {
    return this.ambiguityService.submitSplit(
      body.ambiguityId,
      body.splitDetails,
      body.remark,
      req
    );
  }
}
