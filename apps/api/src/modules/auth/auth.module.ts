import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { CorreoModule } from '../correo/correo.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { GuardiaSesion } from './guardia-sesion';

@Module({
  imports: [CorreoModule],
  controllers: [AuthController],
  providers: [AuthService, { provide: APP_GUARD, useClass: GuardiaSesion }],
})
export class AuthModule {}
