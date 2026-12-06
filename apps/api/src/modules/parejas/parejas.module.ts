import { Module } from '@nestjs/common';
import { TorneosModule } from '../torneos/torneos.module';
import { ParejasController } from './parejas.controller';
import { ParejasRepositorio } from './parejas.repositorio';
import { ParejasService } from './parejas.service';

@Module({
  imports: [TorneosModule],
  controllers: [ParejasController],
  providers: [ParejasService, ParejasRepositorio],
})
export class ParejasModule {}
