import { Module } from '@nestjs/common';
import { ComunModule } from './common/comun.module';
import { AdminModule } from './modules/admin/admin.module';
import { AuthModule } from './modules/auth/auth.module';
import { CircuitosModule } from './modules/circuitos/circuitos.module';
import { ComplejosModule } from './modules/complejos/complejos.module';
import { DemoModule } from './modules/demo/demo.module';
import { FixtureModule } from './modules/fixture/fixture.module';
import { InscripcionesModule } from './modules/inscripciones/inscripciones.module';
import { JugadoresModule } from './modules/jugadores/jugadores.module';
import { PublicoModule } from './modules/publico/publico.module';
import { RankingModule } from './modules/ranking/ranking.module';
import { ParejasModule } from './modules/parejas/parejas.module';
import { SistemaModule } from './modules/sistema/sistema.module';
import { TorneosModule } from './modules/torneos/torneos.module';

@Module({
  imports: [
    ComunModule,
    AuthModule,
    AdminModule,
    CircuitosModule,
    ComplejosModule,
    JugadoresModule,
    TorneosModule,
    InscripcionesModule,
    ParejasModule,
    FixtureModule,
    RankingModule,
    PublicoModule,
    DemoModule,
    SistemaModule,
  ],
})
export class AppModule {}
