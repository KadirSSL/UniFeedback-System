import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { API_URL, Api, Oturum, UfIcon, hataMesaji } from '@uf/shared';

@Component({
  selector: 'app-giris',
  imports: [FormsModule, UfIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="zemin">
      <form class="card kutu" (ngSubmit)="giris()">
        <div class="logo"><span class="logo-kutu">UF</span>UniFeedback</div>
        <p class="kurum">Bingöl Üniversitesi</p>

        <button type="button" class="btn btn-primary btn-blok outlook" (click)="outlook()">
          <uf-icon name="mail" [size]="20" />Outlook ile devam et
        </button>
        @if (outlookMesaji()) {
          <p class="bilgi" role="status">{{ outlookMesaji() }}</p>
        }

        <div class="ayrac"><span></span>veya<span></span></div>

        <div class="alan">
          <label for="email">E-posta</label>
          <input id="email" name="email" class="input" type="text" autocomplete="username" [(ngModel)]="email" />
        </div>
        <div class="alan">
          <label for="sifre">Şifre</label>
          <input id="sifre" name="sifre" class="input" type="password" autocomplete="current-password" [(ngModel)]="sifre" />
        </div>
        @if (hata()) {
          <p class="hata" role="alert">{{ hata() }}</p>
        }
        <button type="submit" class="btn btn-outline btn-blok" [disabled]="bekliyor()">
          {{ bekliyor() ? 'Giriş yapılıyor…' : 'Giriş yap' }}
        </button>
      </form>
    </main>
  `,
  styles: `
    .zemin { min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 32px 16px; }
    .kutu { width: 100%; max-width: 420px; padding: 40px 36px 36px; display: flex; flex-direction: column; gap: 16px; }
    .logo { display: flex; align-items: center; gap: 11px; font-size: 22px; font-weight: 800; }
    .logo-kutu { width: 44px; height: 44px; border-radius: 12px; background: var(--uf-primary); color: #fff; font-size: 16px; display: inline-flex; align-items: center; justify-content: center; }
    .kurum { margin-top: -8px; color: var(--uf-muted); font-size: 15px; }
    .outlook { height: 52px; margin-top: 12px; font-size: 16px; }
    .bilgi { font-size: 14px; color: var(--uf-muted); background: var(--uf-bg); border-radius: 10px; padding: 10px 12px; }
    .ayrac { display: flex; align-items: center; gap: 12px; color: var(--uf-muted); font-size: 13px; }
    .ayrac span { flex: 1; height: 1px; background: var(--uf-border); }
    .btn-outline { height: 50px; }
  `,
})
export class Giris implements OnInit {
  private readonly oturum = inject(Oturum);
  private readonly api = inject(Api);
  private readonly router = inject(Router);

  protected email = '';
  protected sifre = '';
  protected readonly hata = signal<string | null>(null);
  protected readonly outlookMesaji = signal<string | null>(null);
  protected readonly bekliyor = signal(false);

  async ngOnInit() {
    // Microsoft girişinden dönüşte token veya hata adres çubuğunun # kısmında gelir
    const parca = new URLSearchParams(location.hash.slice(1));
    history.replaceState(null, '', location.pathname);
    if (parca.get('hata')) this.hata.set(parca.get('hata'));
    const token = parca.get('token');
    if (token) {
      await this.oturum.tokenIleBasla(token);
      this.router.navigateByUrl('/');
    }
  }

  async giris() {
    this.hata.set(null);
    this.bekliyor.set(true);
    try {
      await this.oturum.girisYap(this.email, this.sifre);
      this.router.navigateByUrl('/');
    } catch (e) {
      this.hata.set(hataMesaji(e));
    } finally {
      this.bekliyor.set(false);
    }
  }

  async outlook() {
    this.outlookMesaji.set(null);
    try {
      const { microsoft } = await this.api.get<{ microsoft: boolean }>('/auth/yapilandirma');
      if (microsoft) {
        location.href = `${API_URL}/auth/microsoft`;
        return;
      }
      this.outlookMesaji.set('Outlook ile giriş Bilgi İşlem onayından sonra etkinleşecek. Şimdilik e-posta ve şifre ile giriş yapabilirsiniz.');
    } catch (e) {
      this.outlookMesaji.set(hataMesaji(e));
    }
  }
}
