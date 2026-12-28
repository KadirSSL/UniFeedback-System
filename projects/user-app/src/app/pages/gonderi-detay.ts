import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  Api,
  DonutKapsami,
  GonderiDetay,
  KAPSAM_ADLARI,
  OLAY_ADLARI,
  Oturum,
  TUR_ADLARI,
  UfDurumCubugu,
  UfIcon,
  durumMetni,
  hataMesaji,
  kisaTarihSaat,
  kisaTarih,
  goreliZaman,
  surecte,
} from '@uf/shared';

const HEDEF_ADI: Record<string, string> = {
  kalite_elcisi: 'Kalite elçisine',
  bolum_baskani: 'Bölüm başkanına',
  birim_temsilcisi: 'Birim temsilcisine',
  rektorluk: 'Rektörlüğe',
};
const HEDEF_ROL: Record<string, string> = {
  kalite_elcisi: 'Kalite Elçisi',
  bolum_baskani: 'Bölüm Başkanı',
  birim_temsilcisi: 'Birim Temsilcisi',
  rektorluk: 'Rektörlük',
};

@Component({
  selector: 'app-gonderi-detayi',
  imports: [FormsModule, UfIcon, UfDurumCubugu],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sayfa">
      <button type="button" class="geri btn-link" (click)="geri()"><uf-icon name="back" [size]="18" />Geri</button>
      @if (hata() && !g()) {
        <div class="card bos">{{ hata() }}</div>
      }
      @if (g(); as g) {
        <div>
          <p class="meta">{{ ust() }}</p>
          <h1 class="baslik">{{ g.baslik }}</h1>
          @if (g.etiketler.length) {
            <div class="etiketler ust-bosluk">
              @for (e of g.etiketler; track e) {
                <span class="etiket">#{{ e }}</span>
              }
            </div>
          }
        </div>

        <section class="card durum-kart" aria-label="Durum">
          <p class="meta">Durum</p>
          <p class="durum-buyuk" [class.bitti]="!acik()">{{ durum() }}</p>
          <uf-durum-cubugu class="durum-cubugu" [kademe]="g.kademe" [durum]="g.durum" [etiketli]="true" />
          @if (sonOlay(); as o) {
            <p class="muted">{{ o }}</p>
          }
          <button type="button" class="btn-link" (click)="gecmisAcik.set(!gecmisAcik())" [attr.aria-expanded]="gecmisAcik()">
            {{ gecmisAcik() ? 'Ayrıntıları gizle' : 'Ayrıntıları gör' }}
          </button>
          @if (gecmisAcik()) {
            <ol class="zaman">
              @for (a of g.gecmis; track $index) {
                <li>
                  <span class="nokta"></span>
                  <div>
                    <strong>{{ olayAdi(a.olay) }}</strong>@if (a.rolAdi) { <span class="muted"> · {{ a.rolAdi }}</span> }
                    @if (a.aciklama) {
                      <p class="not">“{{ a.aciklama }}”</p>
                    }
                    <p class="meta">{{ tarih(a.tarih) }}</p>
                  </div>
                </li>
              }
            </ol>
          }
        </section>

        <p class="icerik">{{ g.icerik }}</p>

        <div class="eylemler">
          <button type="button" class="btn" [class.btn-primary]="g.destekledim" [class.btn-outline]="!g.destekledim" [disabled]="g.benim" (click)="destek()">
            <uf-icon name="arrow-up" [size]="18" [stroke]="2.4" />{{ g.destekledim ? 'Destekledin' : 'Destekle' }} · {{ g.destekSayisi }}
          </button>
          <a class="btn btn-sade" href="#yorumlar" (click)="$event.preventDefault(); yorumAlani.focus()"><uf-icon name="message" [size]="18" />Yorumlar · {{ g.yorumlar.length }}</a>
        </div>

        @if (g.yanitlar.length) {
          <section class="yanitlar">
            <h2 class="bolum-baslik">Yanıtlar</h2>
            @for (y of g.yanitlar; track y.id) {
              <div class="card yanit">
                <p class="meta"><strong>{{ y.rolAdi }}</strong> · {{ y.yazanAdi }} · {{ kapsamAdi(y.kapsam) }} · {{ goreli(y.tarih) }}</p>
                <p>{{ y.metin }}</p>
              </div>
            }
          </section>
        }

        @if (g.islem; as islem) {
          <section class="islem" aria-label="İşlem">
            <div class="islem-butonlar">
              <button type="button" class="btn buyuk" [class.btn-primary]="mod() === 'yanitla'" [class.btn-outline]="mod() !== 'yanitla'" [attr.aria-pressed]="mod() === 'yanitla'" (click)="mod.set('yanitla')">Yanıtla</button>
              <button type="button" class="btn buyuk" [class.btn-primary]="mod() === 'ilet'" [class.btn-outline]="mod() !== 'ilet'" [attr.aria-pressed]="mod() === 'ilet'" [disabled]="!islem.hedef" (click)="mod.set('ilet')">İlet</button>
            </div>

            @if (mod() === 'ilet' && islem.hedef; as h) {
              <div class="card panel">
                <div>
                  <p class="meta">İletilecek kademe</p>
                  <p class="hedef">{{ hedefRol(h.rol) }}</p>
                  <p class="muted">{{ h.kisi }}</p>
                </div>
                <div class="alan">
                  <label for="not">Not</label>
                  <textarea id="not" class="textarea" rows="3" maxlength="1000" [(ngModel)]="not"></textarea>
                </div>
                <button type="button" class="btn btn-primary" [disabled]="bekliyor()" (click)="ilet()"><uf-icon name="send" [size]="18" />{{ hedefAdi(h.rol) }} ilet</button>
              </div>
            }
            @if (mod() === 'yanitla') {
              <div class="card panel">
                <div class="alan">
                  <label for="kapsam">Yanıtı kimler görsün?</label>
                  <select id="kapsam" class="select" [ngModel]="kapsam()" (ngModelChange)="kapsam.set($event)">
                    @for (k of islem.kapsamlar; track k) {
                      <option [value]="k">{{ kapsamAdi(k) }}</option>
                    }
                  </select>
                </div>
                <div class="alan">
                  <label for="yanit">Yanıt</label>
                  <textarea id="yanit" class="textarea" rows="4" maxlength="4000" [(ngModel)]="yanitMetni"></textarea>
                </div>
                <label class="onay"><input type="checkbox" [checked]="cozuldu()" (change)="cozuldu.set(!cozuldu())" />Sorun çözüldü</label>
                <button type="button" class="btn btn-primary" [disabled]="bekliyor()" (click)="yanitla()">Yanıtı gönder</button>
              </div>
            }
          </section>
        }

        <section id="yorumlar" class="yorumlar">
          <h2 class="bolum-baslik">Yorumlar</h2>
          @for (y of g.yorumlar; track y.id) {
            <div class="card yorum">
              <p class="meta">{{ y.yazarAdi ?? 'Anonim' }} · {{ goreli(y.tarih) }}</p>
              <p>{{ y.metin }}</p>
            </div>
          }
          <div class="yorum-yaz">
            <label for="yorum" class="gizli-etiket">Yorum</label>
            <textarea #yorumAlani id="yorum" class="textarea" rows="2" maxlength="1000" placeholder="Yorum yazın" [(ngModel)]="yorumMetni"></textarea>
            <div class="yorum-alt">
              @if (ogrenci()) {
                <label class="onay"><input type="checkbox" [checked]="yorumAnonim()" (change)="yorumAnonim.set(!yorumAnonim())" />Anonim</label>
              }
              <button type="button" class="btn btn-primary btn-kucuk" [disabled]="bekliyor()" (click)="yorumYap()">Gönder</button>
            </div>
          </div>
        </section>
      }
      @if (mesaj()) {
        <div class="toast" role="status">{{ mesaj() }}</div>
      }
    </div>
  `,
  styles: `
    .baslik { margin-top: 6px; font-size: 24px; font-weight: 750; line-height: 1.3; letter-spacing: -.2px; }
    .ust-bosluk { margin-top: 10px; }
    .durum-kart { padding: 16px 18px; display: flex; flex-direction: column; align-items: flex-start; gap: 4px; }
    .durum-cubugu { align-self: stretch; margin: 10px 0 6px; }
    .durum-buyuk { font-size: 19px; font-weight: 700; color: var(--uf-amber); }
    .durum-buyuk.bitti { color: var(--uf-green); }
    .zaman { list-style: none; margin: 10px 0 0; padding: 14px 0 0; border-top: 1px solid var(--uf-border); align-self: stretch; display: flex; flex-direction: column; gap: 14px; }
    .zaman li { display: flex; gap: 12px; font-size: 14.5px; }
    .nokta { width: 10px; height: 10px; border-radius: 50%; background: var(--uf-primary); margin-top: 6px; flex-shrink: 0; }
    .not { margin: 4px 0; padding: 6px 10px; background: var(--uf-bg); border-radius: 8px; color: var(--uf-muted); }
    .icerik { font-size: 16px; line-height: 1.65; white-space: pre-line; }
    .eylemler { display: flex; gap: 10px; flex-wrap: wrap; }
    .yanitlar, .yorumlar, .islem { display: flex; flex-direction: column; gap: 10px; }
    .yanit { padding: 14px 16px; border-color: #c9d6ea; background: #f7faff; }
    .yanit p:last-child, .yorum p:last-child { margin-top: 4px; }
    .yorum { padding: 12px 16px; }
    .islem-butonlar { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .buyuk { height: 54px; font-size: 16.5px; }
    .panel { padding: 16px; display: flex; flex-direction: column; gap: 14px; }
    .hedef { margin-top: 2px; font-size: 17px; font-weight: 700; }
    .onay { display: flex; align-items: center; gap: 9px; font-size: 15px; min-height: 32px; }
    .onay input { width: 18px; height: 18px; accent-color: var(--uf-primary); margin: 0; }
    .yorum-yaz { display: flex; flex-direction: column; gap: 8px; }
    .yorum-alt { display: flex; justify-content: space-between; align-items: center; }
    .yorum-alt button { margin-left: auto; }
  `,
})
export class GonderiDetayi {
  readonly kod = input.required<string>();

  private readonly api = inject(Api);
  private readonly location = inject(Location);
  private readonly oturum = inject(Oturum);

  protected readonly g = signal<GonderiDetay | null>(null);
  protected readonly hata = signal<string | null>(null);
  protected readonly mesaj = signal<string | null>(null);
  protected readonly bekliyor = signal(false);
  protected readonly gecmisAcik = signal(false);
  protected readonly mod = signal<'yanitla' | 'ilet'>('yanitla');
  protected readonly kapsam = signal<DonutKapsami>('grup');
  protected readonly cozuldu = signal(false);
  protected readonly yorumAnonim = signal(false);
  protected not = '';
  protected yanitMetni = '';
  protected yorumMetni = '';
  protected readonly goreli = goreliZaman;

  protected readonly ogrenci = computed(() => this.oturum.kullanici()?.tip === 'ogrenci');
  protected readonly acik = computed(() => (this.g() ? surecte(this.g()!.durum) : false));
  protected readonly durum = computed(() => {
    const g = this.g();
    return g ? durumMetni(g.kademe, g.durum) : '';
  });
  protected readonly ust = computed(() => {
    const g = this.g();
    if (!g) return '';
    return [TUR_ADLARI[g.tur], g.yazarAdi && !(g.benim && g.anonim) ? g.yazarAdi : 'Anonim', g.grupAdi, kisaTarih(g.olusturma)].join(' · ');
  });
  protected readonly sonOlay = computed(() => {
    const g = this.g();
    const son = g?.gecmis.filter((a) => a.olay !== 'destek_esigi').at(-1);
    if (!son) return null;
    return `${OLAY_ADLARI[son.olay] ?? son.olay}${son.rolAdi ? ' · ' + son.rolAdi : ''} · ${goreliZaman(son.tarih)}`;
  });

  constructor() {
    effect(() => {
      const kod = this.kod();
      untracked(() => this.yukle(kod, true));
    });
  }

  private async yukle(kod: string, ilk = false) {
    try {
      const g = await this.api.get<GonderiDetay>(`/gonderiler/${encodeURIComponent(kod)}`);
      this.g.set(g);
      if (ilk && g.islem) {
        this.mod.set(g.islem.hedef ? 'ilet' : 'yanitla');
        this.kapsam.set(g.islem.kapsamlar.includes('grup') ? 'grup' : g.islem.kapsamlar[0]);
        if (g.durum !== 'inceleniyor') await this.api.post(`/gonderiler/${encodeURIComponent(kod)}/incele`);
      }
    } catch (e) {
      this.hata.set(hataMesaji(e));
    }
  }

  protected geri() {
    if (history.length > 1) this.location.back();
    else location.assign('/');
  }

  protected olayAdi(o: string) {
    return OLAY_ADLARI[o] ?? o;
  }
  protected tarih(t: string) {
    return kisaTarihSaat(t);
  }
  protected kapsamAdi(k: DonutKapsami) {
    return KAPSAM_ADLARI[k];
  }
  protected hedefAdi(rol: string) {
    return HEDEF_ADI[rol] ?? 'Üst kademeye';
  }
  protected hedefRol(rol: string) {
    return HEDEF_ROL[rol] ?? rol;
  }

  private async islemYap(fn: () => Promise<unknown>, basari: string) {
    this.bekliyor.set(true);
    try {
      await fn();
      this.goster(basari);
      await this.yukle(this.kod());
    } catch (e) {
      this.goster(hataMesaji(e));
    } finally {
      this.bekliyor.set(false);
    }
  }

  protected destek() {
    const g = this.g()!;
    const yol = `/gonderiler/${encodeURIComponent(g.kod)}/destek`;
    this.islemYap(() => (g.destekledim ? this.api.delete(yol) : this.api.post(yol)), g.destekledim ? 'Desteğiniz geri alındı.' : 'Destek verildi.');
  }

  protected yorumYap() {
    if (this.yorumMetni.trim().length < 2) return;
    const metin = this.yorumMetni;
    this.islemYap(async () => {
      await this.api.post(`/gonderiler/${encodeURIComponent(this.kod())}/yorumlar`, { metin, anonim: this.yorumAnonim() });
      this.yorumMetni = '';
    }, 'Yorum eklendi.');
  }

  protected ilet() {
    this.islemYap(() => this.api.post(`/gonderiler/${encodeURIComponent(this.kod())}/ilet`, { aciklama: this.not }), 'Gönderi iletildi.');
  }

  protected yanitla() {
    if (this.yanitMetni.trim().length < 5) {
      this.goster('Yanıt en az 5 karakter olmalı.');
      return;
    }
    this.islemYap(
      () => this.api.post(`/gonderiler/${encodeURIComponent(this.kod())}/yanitlar`, { metin: this.yanitMetni, kapsam: this.kapsam(), cozuldu: this.cozuldu() }),
      'Yanıt gönderildi.',
    );
  }

  private goster(m: string) {
    this.mesaj.set(m);
    setTimeout(() => this.mesaj.set(null), 2800);
  }
}
