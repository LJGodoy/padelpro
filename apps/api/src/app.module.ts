import { Module } from '@nestjs/common';
import { ComunModule } from './common/comun.module';
import { AuthModule } from './modules/auth/auth.module';
import { SistemaModule } from './modules/sistema/sistema.module';

@Module({ imports: [ComunModule, AuthModule, SistemaModule] })
export class AppModule {}
