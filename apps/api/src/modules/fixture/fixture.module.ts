import { Module } from '@nestjs/common';
import { CircuitosModule } from '../circuitos/circuitos.module';
import { ComplejosModule } from '../complejos/complejos.module';
import { TorneosModule } from '../torneos/torneos.module';
import { FixtureController } from './fixture.controller';
import { FixtureRepositorio } from './fixture.repositorio';
import { FixtureService } from './fixture.service';

@Module({
  imports: [TorneosModule, CircuitosModule, ComplejosModule],
  controllers: [FixtureController],
  providers: [FixtureService, FixtureRepositorio],
  exports: [FixtureService],
})
export class FixtureModule {}
