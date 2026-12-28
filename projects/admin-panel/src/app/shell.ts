import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Oturum, UfIcon } from '@uf/shared';

@Component({
  selector: 'adm-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, UfIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <aside>
      <div class="logo"><span class="logo-kutu">UF</span>Yönetim</div>
      <nav aria-label="Yönetim menüsü">
        @if (oturum.yetkiVar('rol_ata', 'kalite_elcisi_ata')) {
          <a routerLink="/atamalar" routerLinkActive="aktif">Atamalar</a>
        }
        @if (oturum.yetkiVar('grup_yonet')) {
          <a routerLink="/gruplar" routerLinkActive="aktif">Gruplar ve sınıflar</a>
        }
        @if (oturum.yetkiVar('kullanici_ekle')) {
          <a routerLink="/kullanicilar" routerLinkActive="aktif">Kullanıcılar</a>
        }
      </nav>
      <div class="alt">
        <p class="kim">{{ oturum.kullanici()?.ad }} {{ oturum.kullanici()?.soyad }}</p>
        <button type="button" class="btn-link cikis" (click)="cikis()"><uf-icon name="logout" [size]="17" />Çıkış yap</button>
      </div>
    </aside>
    <main><router-outlet /></main>
  `,
  styles: `
    :host { display: flex; flex-wrap: wrap; min-height: 100vh; }
    aside { flex: 1 1 220px; max-width: 260px; background: #fff; border-right: 1px solid var(--uf-border); padding: 24px 16px; display: flex; flex-direction: column; gap: 4px; }
    .logo { display: flex; align-items: center; gap: 10px; padding: 0 6px 22px; font-weight: 700; font-size: 16px; }
    .logo-kutu { width: 34px; height: 34px; border-radius: 9px; background: var(--uf-primary); color: #fff; font-weight: 800; font-size: 13px; display: inline-flex; align-items: center; justify-content: center; }
    nav { display: flex; flex-direction: column; gap: 4px; }
    nav a { display: flex; align-items: center; min-height: 44px; padding: 0 14px; border-radius: 10px; color: var(--uf-text); font-weight: 500; }
    nav a:hover { background: var(--uf-bg); }
    nav a.aktif { background: var(--uf-primary-soft); color: var(--uf-primary); font-weight: 650; }
    .alt { margin-top: auto; padding: 0 6px; }
    .kim { font-size: 14px; color: var(--uf-muted); }
    .cikis { display: inline-flex; align-items: center; gap: 6px; color: var(--uf-red); }
    main { flex: 999 1 560px; min-width: 0; }
    @media (max-width: 800px) { aside { max-width: none; flex-basis: 100%; border-right: none; border-bottom: 1px solid var(--uf-border); } .alt { margin-top: 12px; } }
  `,
})
export class Shell {
  protected readonly oturum = inject(Oturum);
  private readonly router = inject(Router);

  protected cikis() {
    this.oturum.cikis();
    this.router.navigateByUrl('/giris');
  }
}
