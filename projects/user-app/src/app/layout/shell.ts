import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Api, Oturum, UfIcon } from '@uf/shared';
import { filter } from 'rxjs';

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, UfIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="ust">
      <div class="ust-ic">
        <a class="logo" [routerLink]="oturum.yetkili() ? '/gelen-kutusu' : '/ana-sayfa'">
          <span class="logo-kutu">UF</span>UniFeedback
        </a>
        <nav aria-label="Ana menü">
          @if (oturum.yetkili()) {
            <a routerLink="/gelen-kutusu" routerLinkActive="aktif"><uf-icon name="inbox" [size]="19" />Gelen kutusu</a>
          } @else {
            <a routerLink="/ana-sayfa" routerLinkActive="aktif"><uf-icon name="home" [size]="19" />Ana sayfa</a>
          }
          <a routerLink="/gruplar" routerLinkActive="aktif"><uf-icon name="users" [size]="19" />Gruplar</a>
          <a routerLink="/bildirimler" routerLinkActive="aktif">
            <uf-icon name="bell" [size]="19" />Bildirimler
            @if (okunmamis() > 0) {
              <span class="rozet" [attr.aria-label]="okunmamis() + ' okunmamış'">{{ okunmamis() }}</span>
            }
          </a>
          <a routerLink="/profil" routerLinkActive="aktif"><uf-icon name="user" [size]="19" />Profil</a>
        </nav>
        @if (paylasabilir()) {
          <a class="btn btn-primary yeni" routerLink="/yeni-gonderi"><uf-icon name="plus" [size]="18" [stroke]="2.4" />Yeni gönderi</a>
        }
      </div>
    </header>
    <main>
      <router-outlet />
    </main>
  `,
  styles: `
    :host { display: flex; flex-direction: column; min-height: 100vh; }
    .ust { background: #fff; border-bottom: 1px solid var(--uf-border); position: sticky; top: 0; z-index: 20; }
    .ust-ic { max-width: 1120px; margin: 0 auto; padding: 0 24px; display: flex; align-items: center; gap: 28px; flex-wrap: wrap; }
    .logo { display: flex; align-items: center; gap: 10px; height: 64px; color: var(--uf-text); font-weight: 750; font-size: 17px; }
    .logo-kutu { width: 34px; height: 34px; border-radius: 9px; background: var(--uf-primary); color: #fff; font-weight: 800; font-size: 13px; display: inline-flex; align-items: center; justify-content: center; }
    nav { display: flex; gap: 24px; flex: 1; flex-wrap: wrap; }
    nav a { display: flex; align-items: center; gap: 8px; height: 64px; padding: 0 4px; color: var(--uf-muted); font-weight: 500; border-bottom: 2.5px solid transparent; }
    nav a:hover { color: var(--uf-text); }
    nav a.aktif { color: var(--uf-primary); font-weight: 650; border-bottom-color: var(--uf-primary); }
    .rozet { min-width: 18px; height: 18px; border-radius: 9px; background: #dc2626; color: #fff; font-size: 11px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center; padding: 0 5px; }
    .yeni { height: 42px; }
    main { flex: 1; }
    @media (max-width: 720px) {
      .ust-ic { gap: 0 16px; padding: 0 16px; }
      nav { gap: 14px; order: 3; flex-basis: 100%; }
      nav a { height: 48px; font-size: 14px; }
      .logo { height: 56px; flex: 1; }
    }
    @media (max-width: 480px) {
      nav { justify-content: space-between; gap: 4px; }
      nav uf-icon { display: none; }
      .yeni { height: 40px; padding: 0 14px; }
    }
  `,
})
export class Shell {
  protected readonly oturum = inject(Oturum);
  private readonly api = inject(Api);
  protected readonly okunmamis = signal(0);

  /** Yetkili rollerde gönderi paylaşma butonu gösterilmez */
  protected readonly paylasabilir = computed(() => !this.oturum.yetkili());

  constructor() {
    this.sayac();
    inject(Router)
      .events.pipe(filter((e) => e instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe(() => this.sayac());
  }

  private async sayac() {
    try {
      const b = await this.api.get<{ okunmamis: number }>('/bildirimler');
      this.okunmamis.set(b.okunmamis);
    } catch {
      /* sessizce geç */
    }
  }
}
