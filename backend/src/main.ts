import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  app.enableCors({
    origin: [process.env.FRONTEND_URL ?? 'http://localhost:4200', process.env.ADMIN_URL ?? 'http://localhost:4300'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Aktif-Rol'],
  });
  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
  console.log(`UniFeedback API http://localhost:${port}/api adresinde çalışıyor`);
}
bootstrap();
