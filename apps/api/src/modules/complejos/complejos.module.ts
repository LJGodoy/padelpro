import { Module } from '@nestjs/common';
import { ComplejosController } from './complejos.controller';
import { ComplejosRepositorio } from './complejos.repositorio';
import { ComplejosService } from './complejos.service';

@Module({
  controllers: [ComplejosController],
  providers: [ComplejosService, ComplejosRepositorio],
  exports: [ComplejosService],
})
export class ComplejosModule {}
