import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminController } from './admin/admin.controller';
import { AdminService } from './admin/admin.service';
import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { MicrosoftService } from './auth/microsoft.service';
import { GenelController } from './genel/genel.controller';
import { GonderilerController } from './gonderiler/gonderiler.controller';
import { GonderilerService } from './gonderiler/gonderiler.service';
import { GruplarController } from './gruplar/gruplar.controller';
import { GruplarService } from './gruplar/gruplar.service';
import { JwtGuard } from './ortak/jwt.guard';
import { YetkiService } from './ortak/yetki.service';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      useFactory: () => ({
        type: 'postgres',
        url: process.env.DATABASE_URL,
        synchronize: false, // tablolar database/schema.sql ile kurulur
      }),
    }),
    JwtModule.registerAsync({
      global: true,
      useFactory: () => ({
        secret: process.env.JWT_GIZLI ?? 'gelistirme-anahtari',
        signOptions: { expiresIn: (process.env.JWT_SURE ?? '8h') as any },
      }),
    }),
  ],
  controllers: [AuthController, GonderilerController, GruplarController, GenelController, AdminController],
  providers: [
    AuthService,
    MicrosoftService,
    YetkiService,
    GonderilerService,
    GruplarService,
    AdminService,
    { provide: APP_GUARD, useClass: JwtGuard },
  ],
})
export class AppModule {}
