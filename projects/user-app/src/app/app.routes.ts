import { Routes } from '@angular/router';
import { anaYonlendirme, girisGerekli, misafir } from './core/guards';

export const routes: Routes = [
  {
    path: 'giris',
    canActivate: [misafir],
    title: 'Giriş · UniFeedback',
    loadComponent: () => import('./pages/giris').then((m) => m.Giris),
  },
  {
    path: '',
    canActivate: [girisGerekli],
    loadComponent: () => import('./layout/shell').then((m) => m.Shell),
    children: [
      { path: '', pathMatch: 'full', canActivate: [anaYonlendirme], children: [] },
      { path: 'ana-sayfa', title: 'Ana sayfa · UniFeedback', loadComponent: () => import('./pages/ana-sayfa').then((m) => m.AnaSayfa) },
      { path: 'yeni-gonderi', title: 'Yeni gönderi · UniFeedback', loadComponent: () => import('./pages/yeni-gonderi').then((m) => m.YeniGonderi) },
      { path: 'gonderi/:kod', title: 'Gönderi · UniFeedback', loadComponent: () => import('./pages/gonderi-detay').then((m) => m.GonderiDetayi) },
      { path: 'gruplar', title: 'Gruplar · UniFeedback', loadComponent: () => import('./pages/gruplar').then((m) => m.Gruplar) },
      { path: 'gruplar/:id', title: 'Grup · UniFeedback', loadComponent: () => import('./pages/grup-akisi').then((m) => m.GrupAkisi) },
      { path: 'bildirimler', title: 'Bildirimler · UniFeedback', loadComponent: () => import('./pages/bildirimler').then((m) => m.Bildirimler) },
      { path: 'profil', title: 'Profil · UniFeedback', loadComponent: () => import('./pages/profil').then((m) => m.ProfilSayfasi) },
      { path: 'gelen-kutusu', title: 'Gelen kutusu · UniFeedback', loadComponent: () => import('./pages/gelen-kutusu').then((m) => m.GelenKutusu) },
    ],
  },
  { path: '**', redirectTo: '' },
];
