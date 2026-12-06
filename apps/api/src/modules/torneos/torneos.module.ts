import { Module } from '@nestjs/common';
import { CircuitosModule } from '../circuitos/circuitos.module';
import { ComplejosModule } from '../complejos/complejos.module';
import { TorneosController } from './torneos.controller';
import { TorneosRepositorio } from './torneos.repositorio';
import { TorneosService } from './torneos.service';

@Module({
  imports: [CircuitosModule, ComplejosModule],
  controllers: [TorneosController],
  providers: [TorneosService, TorneosRepositorio],
  exports: [TorneosService],
})
export class TorneosModule {}
