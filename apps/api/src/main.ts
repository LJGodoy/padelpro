import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configurarApp } from './common/configurar-app';

async function iniciar(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  configurarApp(app);
  await app.listen(process.env.PORT ?? 3000);
}

void iniciar();
