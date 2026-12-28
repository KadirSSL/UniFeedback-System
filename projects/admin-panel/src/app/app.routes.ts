import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { Oturum } from '@uf/shared';

/** Yönetim yetkilerinden en az biri gerekir */
const yonetici: CanActivateFn = () => {
  const o = inject(Oturum);
  return o.profil() && o.yetkiVar('rol_ata', 'kalite_elcisi_ata', 'grup_yonet', 'kullanici_ekle') ? true : inject(Router).parseUrl('/giris');
};

export const routes: Routes = [
  { path: 'giris', title: 'Yönetim · Giriş', loadComponent: () => import('./pages/giris').then((m) => m.Giris) },
  {
    path: '',
    canActivate: [yonetici],
    loadComponent: () => import('./shell').then((m) => m.Shell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'atamalar' },
      { path: 'atamalar', title: 'Yönetim · Atamalar', loadComponent: () => import('./pages/atamalar').then((m) => m.Atamalar) },
      { path: 'gruplar', title: 'Yönetim · Gruplar ve sınıflar', loadComponent: () => import('./pages/gruplar').then((m) => m.Gruplar) },
      { path: 'kullanicilar', title: 'Yönetim · Kullanıcılar', loadComponent: () => import('./pages/kullanicilar').then((m) => m.Kullanicilar) },
    ],
  },
  { path: '**', redirectTo: '' },
];
