import { Module } from '@nestjs/common';
import { FixtureModule } from '../fixture/fixture.module';
import { InscripcionesModule } from '../inscripciones/inscripciones.module';
import { JugadoresModule } from '../jugadores/jugadores.module';
import { TorneosModule } from '../torneos/torneos.module';
import { ParejasController } from './parejas.controller';
import { ParejasRepositorio } from './parejas.repositorio';
import { ParejasService } from './parejas.service';

@Module({
  imports: [TorneosModule, JugadoresModule, InscripcionesModule, FixtureModule],
  controllers: [ParejasController],
  providers: [ParejasService, ParejasRepositorio],
})
export class ParejasModule {}
