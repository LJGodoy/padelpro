import { Module } from '@nestjs/common';
import { CircuitosModule } from '../circuitos/circuitos.module';
import { TorneosModule } from '../torneos/torneos.module';
import { FixtureController } from './fixture.controller';
import { FixtureRepositorio } from './fixture.repositorio';
import { FixtureService } from './fixture.service';

@Module({
  imports: [TorneosModule, CircuitosModule],
  controllers: [FixtureController],
  providers: [FixtureService, FixtureRepositorio],
})
export class FixtureModule {}
