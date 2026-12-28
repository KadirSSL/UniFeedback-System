import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { ACIK } from './kararlar';

/** Her isteği varsayılan olarak korur; @Acik() ile işaretlenenler hariç. */
@Injectable()
export class JwtGuard implements CanActivate {
  constructor(private readonly jwt: JwtService, private readonly reflector: Reflector) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const acik = this.reflector.getAllAndOverride<boolean>(ACIK, [ctx.getHandler(), ctx.getClass()]);
    if (acik) return true;
    const req = ctx.switchToHttp().getRequest();
    const [tur, token] = String(req.headers.authorization ?? '').split(' ');
    if (tur !== 'Bearer' || !token) throw new UnauthorizedException('Oturum açmanız gerekiyor.');
    try {
      const yuk = await this.jwt.verifyAsync<{ sub: string; email: string }>(token);
      req.kullanici = { id: yuk.sub, email: yuk.email };
      return true;
    } catch {
      throw new UnauthorizedException('Oturumunuzun süresi doldu, tekrar giriş yapın.');
    }
  }
}
