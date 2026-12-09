import { Module } from '@nestjs/common';
import { FixtureModule } from '../fixture/fixture.module';
import { RankingModule } from '../ranking/ranking.module';
import { TorneosModule } from '../torneos/torneos.module';
import { PublicoController } from './publico.controller';
import { PublicoRepositorio } from './publico.repositorio';
import { PublicoService } from './publico.service';

@Module({
  imports: [TorneosModule, FixtureModule, RankingModule],
  controllers: [PublicoController],
  providers: [PublicoService, PublicoRepositorio],
})
export class PublicoModule {}
