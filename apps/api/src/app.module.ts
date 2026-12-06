import { Module } from '@nestjs/common';
import { ComunModule } from './common/comun.module';
import { AuthModule } from './modules/auth/auth.module';
import { CircuitosModule } from './modules/circuitos/circuitos.module';
import { ComplejosModule } from './modules/complejos/complejos.module';
import { InscripcionesModule } from './modules/inscripciones/inscripciones.module';
import { ParejasModule } from './modules/parejas/parejas.module';
import { SistemaModule } from './modules/sistema/sistema.module';
import { TorneosModule } from './modules/torneos/torneos.module';

@Module({
  imports: [
    ComunModule,
    AuthModule,
    CircuitosModule,
    ComplejosModule,
    TorneosModule,
    InscripcionesModule,
    ParejasModule,
    SistemaModule,
  ],
})
export class AppModule {}
