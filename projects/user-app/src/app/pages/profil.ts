import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Oturum, UfIcon } from '@uf/shared';

@Component({
  selector: 'app-profil',
  imports: [UfIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sayfa">
      @if (oturum.kullanici(); as k) {
        <div class="kimlik">
          <span class="avatar buyuk">{{ basHarf() }}</span>
          <div>
            <h1>{{ k.unvan ? k.unvan + ' ' : '' }}{{ k.ad }} {{ k.soyad }}</h1>
            <p class="muted">{{ k.email }}</p>
          </div>
        </div>

        @if (oturum.roller().length > 1) {
          <section class="alan">
            <h2 class="etiket-baslik" id="rol-baslik">Aktif rol</h2>
            <div class="roller" role="radiogroup" aria-labelledby="rol-baslik">
              @for (r of oturum.roller(); track r.atamaId) {
                <button
                  type="button"
                  role="radio"
                  class="rol"
                  [class.secili]="r.atamaId === oturum.aktifRol()?.atamaId"
                  [attr.aria-checked]="r.atamaId === oturum.aktifRol()?.atamaId"
                  (click)="rolSec(r.atamaId)"
                >
                  <span class="rol-ad">{{ r.ad }}</span>
                  <span class="meta">{{ r.kapsamAdi }}</span>
                </button>
              }
            </div>
          </section>
        }

        <div class="card liste-kart bilgiler">
          @if (k.sinifAdi) {
            <div class="satir"><span>Sınıf</span><span class="muted">{{ k.sinifAdi }}</span></div>
          }
          @if (k.programAdi) {
            <div class="satir"><span>Program</span><span class="muted">{{ k.programAdi }}{{ k.ikinciOgretim ? ' (İÖ)' : '' }}</span></div>
          }
          @if (k.bolumAdi) {
            <div class="satir"><span>Bölüm</span><span class="muted">{{ k.bolumAdi }}</span></div>
          }
          @if (k.birimAdi) {
            <div class="satir"><span>Birim</span><span class="muted">{{ k.birimAdi }}</span></div>
          }
          @if (k.ogrenciNo) {
            <div class="satir"><span>Öğrenci no</span><span class="muted">{{ k.ogrenciNo }}</span></div>
          }
        </div>

        <button type="button" class="btn btn-sade cikis" (click)="cikis()"><uf-icon name="logout" [size]="19" />Çıkış yap</button>
      }
    </div>
  `,
  styles: `
    .kimlik { display: flex; align-items: center; gap: 16px; }
    .avatar.buyuk { width: 64px; height: 64px; font-size: 21px; }
    h1 { font-size: 22px; font-weight: 750; }
    .etiket-baslik { font-size: 14.5px; font-weight: 650; }
    .roller { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 10px; }
    .rol { text-align: left; border: 1.5px solid var(--uf-border); background: #fff; border-radius: 12px; padding: 12px 14px; display: flex; flex-direction: column; gap: 2px; }
    .rol.secili { border: 2px solid var(--uf-primary); background: var(--uf-primary-soft); }
    .rol-ad { font-weight: 650; }
    .satir { display: flex; justify-content: space-between; gap: 16px; min-height: 52px; align-items: center; padding: 0 16px; }
    .cikis { color: var(--uf-red); align-self: flex-start; }
  `,
})
export class ProfilSayfasi {
  protected readonly oturum = inject(Oturum);
  private readonly router = inject(Router);

  protected readonly basHarf = computed(() => {
    const k = this.oturum.kullanici();
    return k ? (k.ad.charAt(0) + k.soyad.charAt(0)).toLocaleUpperCase('tr') : '';
  });

  protected rolSec(atamaId: number) {
    this.oturum.rolSec(atamaId);
  }

  protected cikis() {
    this.oturum.cikis();
    this.router.navigateByUrl('/giris');
  }
}
