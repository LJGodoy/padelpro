import { Module } from '@nestjs/common';
import { CircuitosController } from './circuitos.controller';
import { CircuitosRepositorio } from './circuitos.repositorio';
import { CircuitosService } from './circuitos.service';

@Module({
  controllers: [CircuitosController],
  providers: [CircuitosService, CircuitosRepositorio],
  exports: [CircuitosService],
})
export class CircuitosModule {}
