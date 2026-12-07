import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { GuardiaSesion } from './guardia-sesion';

@Module({
  controllers: [AuthController],
  providers: [AuthService, { provide: APP_GUARD, useClass: GuardiaSesion }],
  exports: [AuthService],
})
export class AuthModule {}
