import { Module } from '@nestjs/common';
import { ComunModule } from './common/comun.module';
import { SistemaModule } from './modules/sistema/sistema.module';

@Module({ imports: [ComunModule, SistemaModule] })
export class AppModule {}
