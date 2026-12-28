import { SetMetadata, createParamDecorator, ExecutionContext } from '@nestjs/common';

/** Giriş gerektirmeyen uç noktalar için */
export const ACIK = 'acik';
export const Acik = () => SetMetadata(ACIK, true);

export interface OturumBilgisi {
  id: string;
  email: string;
}

/** İstek sahibinin kimliği (JWT'den) */
export const Kullanici = createParamDecorator((_: unknown, ctx: ExecutionContext): OturumBilgisi => {
  return ctx.switchToHttp().getRequest().kullanici;
});

/** X-Aktif-Rol başlığı: kullanıcının seçtiği rol atamasının id'si */
export const AktifRolId = createParamDecorator((_: unknown, ctx: ExecutionContext): number | null => {
  const deger = ctx.switchToHttp().getRequest().headers['x-aktif-rol'];
  const n = Number(deger);
  return Number.isInteger(n) && n > 0 ? n : null;
});
