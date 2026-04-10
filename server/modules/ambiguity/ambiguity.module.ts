import { Module } from '@nestjs/common';
import { AmbiguityController } from './ambiguity.controller';
import { AmbiguityService } from './ambiguity.service';

@Module({
  controllers: [AmbiguityController],
  providers: [AmbiguityService],
})
export class AmbiguityModule {}
