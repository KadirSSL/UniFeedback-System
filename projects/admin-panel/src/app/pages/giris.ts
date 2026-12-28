import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Oturum, hataMesaji } from '@uf/shared';

@Component({
  selector: 'adm-giris',
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="zemin">
      <form class="card kutu" (ngSubmit)="giris()">
        <div class="logo"><span class="logo-kutu">UF</span>UniFeedback Yönetim</div>
        <div class="alan">
          <label for="e">E-posta</label>
          <input id="e" name="e" class="input" autocomplete="username" [(ngModel)]="email" />
        </div>
        <div class="alan">
          <label for="s">Şifre</label>
          <input id="s" name="s" type="password" class="input" autocomplete="current-password" [(ngModel)]="sifre" />
        </div>
        @if (hata()) {
          <p class="hata" role="alert">{{ hata() }}</p>
        }
        <button class="btn btn-primary btn-blok" type="submit" [disabled]="bekliyor()">Giriş yap</button>
      </form>
    </main>
  `,
  styles: `
    .zemin { min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 24px; }
    .kutu { width: 100%; max-width: 400px; padding: 36px; display: flex; flex-direction: column; gap: 16px; }
    .logo { display: flex; align-items: center; gap: 10px; font-weight: 750; font-size: 18px; margin-bottom: 8px; }
    .logo-kutu { width: 38px; height: 38px; border-radius: 10px; background: var(--uf-primary); color: #fff; font-weight: 800; font-size: 14px; display: inline-flex; align-items: center; justify-content: center; }
  `,
})
export class Giris {
  private readonly oturum = inject(Oturum);
  private readonly router = inject(Router);
  protected email = '';
  protected sifre = '';
  protected readonly hata = signal<string | null>(null);
  protected readonly bekliyor = signal(false);

  async giris() {
    this.hata.set(null);
    this.bekliyor.set(true);
    try {
      await this.oturum.girisYap(this.email, this.sifre);
      if (!this.oturum.yetkiVar('rol_ata', 'kalite_elcisi_ata', 'grup_yonet', 'kullanici_ekle')) {
        this.oturum.cikis();
        this.hata.set('Bu hesabın yönetim paneline erişim yetkisi yok.');
        return;
      }
      this.router.navigateByUrl('/');
    } catch (e) {
      this.hata.set(hataMesaji(e));
    } finally {
      this.bekliyor.set(false);
    }
  }
}
