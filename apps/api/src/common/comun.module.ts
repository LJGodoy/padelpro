import { Global, Module } from '@nestjs/common';
import { LimiteIntentos } from './limite-intentos';
import { PrismaService } from './prisma.service';

// Global: lo usan todos los módulos. El secreto de las huellas es JWT_ACCESS_SECRET (ya está en sdd.md seccion 3).
@Global()
@Module({
  providers: [
    PrismaService,
    {
      provide: LimiteIntentos,
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) =>
        new LimiteIntentos(prisma, process.env.JWT_ACCESS_SECRET ?? ''),
    },
  ],
  exports: [PrismaService, LimiteIntentos],
})
export class ComunModule {}
