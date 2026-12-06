import { Module } from '@nestjs/common';
import { JugadoresController } from './jugadores.controller';
import { JugadoresRepositorio } from './jugadores.repositorio';
import { JugadoresService } from './jugadores.service';

@Module({
  controllers: [JugadoresController],
  providers: [JugadoresService, JugadoresRepositorio],
  exports: [JugadoresService],
})
export class JugadoresModule {}
