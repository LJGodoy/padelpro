import { Module } from '@nestjs/common';
import { RankingController } from './ranking.controller';
import { RankingRepositorio } from './ranking.repositorio';
import { RankingService } from './ranking.service';

@Module({
  controllers: [RankingController],
  providers: [RankingService, RankingRepositorio],
  exports: [RankingService],
})
export class RankingModule {}
