import { Module } from '@nestjs/common';
import { TorneosModule } from '../torneos/torneos.module';
import { AdminController } from './admin.controller';
import { AdminRepositorio } from './admin.repositorio';
import { AdminService } from './admin.service';

@Module({
  imports: [TorneosModule],
  controllers: [AdminController],
  providers: [AdminService, AdminRepositorio],
})
export class AdminModule {}
