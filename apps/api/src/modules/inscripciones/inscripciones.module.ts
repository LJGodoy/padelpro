import { Module } from '@nestjs/common';
import { TorneosModule } from '../torneos/torneos.module';
import { InscripcionesController } from './inscripciones.controller';
import { InscripcionesRepositorio } from './inscripciones.repositorio';
import { InscripcionesService } from './inscripciones.service';

@Module({
  imports: [TorneosModule],
  controllers: [InscripcionesController],
  providers: [InscripcionesService, InscripcionesRepositorio],
})
export class InscripcionesModule {}
