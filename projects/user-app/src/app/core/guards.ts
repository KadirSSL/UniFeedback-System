import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Oturum } from '@uf/shared';

export const girisGerekli: CanActivateFn = () => {
  const o = inject(Oturum);
  return o.profil() ? true : inject(Router).parseUrl('/giris');
};

export const misafir: CanActivateFn = () => {
  const o = inject(Oturum);
  return o.profil() ? inject(Router).parseUrl('/') : true;
};

/** Ana adres: yetkili rolde gelen kutusu, diğerlerinde ana sayfa */
export const anaYonlendirme: CanActivateFn = () => {
  const o = inject(Oturum);
  return inject(Router).parseUrl(o.yetkili() ? '/gelen-kutusu' : '/ana-sayfa');
};
