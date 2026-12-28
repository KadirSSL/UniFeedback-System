import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, hataMesaji } from '@uf/shared';

interface KullaniciSatiri { id: string; ad: string; email: string; tip: string; ogrenciNo: string | null; bolum: string; sinif: string | null; gorevler: string[] }
interface Yapi {
  bolumler: { id: number; ad: string }[];
  programlar: { id: number; ad: string; ikinciOgretim: boolean; bolumId: number }[];
  siniflar: { id: number; ad: string; programId: number }[];
}

const TIP_ADI: Record<string, string> = { ogrenci: 'Öğrenci', akademisyen: 'Akademisyen', idari_personel: 'İdari personel' };
const SAYFA_BOYU = 25;

@Component({
  selector: 'adm-kullanicilar',
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sayfa sayfa-genis">
      <div class="sayfa-baslik">
        <h1>Kullanıcılar</h1>
        <button type="button" class="btn btn-primary btn-kucuk" (click)="formAcik.set(!formAcik())">{{ formAcik() ? 'Formu kapat' : 'Yeni kullanıcı' }}</button>
      </div>

      @if (formAcik()) {
        <form class="card form" (ngSubmit)="ekle()">
          <div class="izgara">
            <div class="alan">
              <label for="tip">Tip</label>
              <select id="tip" name="tip" class="select" [ngModel]="tip()" (ngModelChange)="tip.set($event)">
                <option value="ogrenci">Öğrenci</option>
                <option value="akademisyen">Akademisyen</option>
                <option value="idari_personel">İdari personel</option>
              </select>
            </div>
            <div class="alan"><label for="ad">Ad</label><input id="ad" name="ad" class="input" [(ngModel)]="yeni.ad" /></div>
            <div class="alan"><label for="soyad">Soyad</label><input id="soyad" name="soyad" class="input" [(ngModel)]="yeni.soyad" /></div>
            <div class="alan"><label for="email">E-posta</label><input id="email" name="email" class="input" type="email" [(ngModel)]="yeni.email" /></div>
            @if (tip() === 'ogrenci') {
              <div class="alan"><label for="no">Öğrenci no</label><input id="no" name="no" class="input" [(ngModel)]="yeni.ogrenciNo" /></div>
              <div class="alan">
                <label for="program">Program</label>
                <select id="program" name="program" class="select" [ngModel]="programId()" (ngModelChange)="programId.set(+$event)">
                  <option [value]="0">Seçin</option>
                  @for (p of yapi()?.programlar ?? []; track p.id) {
                    <option [value]="p.id">{{ p.ad }}{{ p.ikinciOgretim ? ' (İÖ)' : '' }}</option>
                  }
                </select>
              </div>
              <div class="alan">
                <label for="sinif">Sınıf</label>
                <select id="sinif" name="sinif" class="select" [(ngModel)]="yeni.sinifId">
                  <option [ngValue]="0">Seçin</option>
                  @for (s of siniflar(); track s.id) {
                    <option [ngValue]="s.id">{{ s.ad }}</option>
                  }
                </select>
              </div>
            } @else {
              @if (tip() === 'akademisyen') {
                <div class="alan"><label for="unvan">Unvan</label><input id="unvan" name="unvan" class="input" [(ngModel)]="yeni.unvan" /></div>
              }
              <div class="alan">
                <label for="bolum">Bölüm</label>
                <select id="bolum" name="bolum" class="select" [(ngModel)]="yeni.bolumId">
                  <option [ngValue]="0">—</option>
                  @for (b of yapi()?.bolumler ?? []; track b.id) {
                    <option [ngValue]="b.id">{{ b.ad }}</option>
                  }
                </select>
              </div>
            }
            <div class="alan"><label for="sifre">Başlangıç şifresi</label><input id="sifre" name="sifre" class="input" type="text" autocomplete="new-password" [(ngModel)]="yeni.sifre" /></div>
          </div>
          @if (formMesaj()) {
            <p [class.hata]="formHata()" class="mesaj">{{ formMesaj() }}</p>
          }
          <button type="submit" class="btn btn-primary">Kaydet</button>
        </form>
      }

      <div class="arac-cubugu">
        <label for="ara" class="gizli-etiket">Ara</label>
        <input id="ara" class="input" placeholder="Ad, e-posta veya numara" [ngModel]="ara()" (ngModelChange)="ara.set($event); yukle(0)" />
        <label for="tf" class="gizli-etiket">Tip</label>
        <select id="tf" class="select tip-sec" [ngModel]="tipFiltre()" (ngModelChange)="tipFiltre.set($event); yukle(0)">
          <option value="">Tümü</option>
          <option value="ogrenci">Öğrenciler</option>
          <option value="akademisyen">Akademisyenler</option>
          <option value="idari_personel">İdari personel</option>
        </select>
        <span class="muted">{{ toplam() }} kişi</span>
      </div>
      @if (hata()) {
        <p class="hata">{{ hata() }}</p>
      }
      <div class="tablo-kutu">
        <table class="tablo">
          <thead><tr><th scope="col" style="width: 26%">Ad soyad</th><th scope="col" style="width: 30%">E-posta</th><th scope="col" style="width: 22%">Bölüm / sınıf</th><th scope="col" style="width: 22%">Görevler</th></tr></thead>
          <tbody>
            @for (k of kayitlar(); track k.id) {
              <tr>
                <td>{{ k.ad }}<br /><span class="meta">{{ tipAdi(k.tip) }}{{ k.ogrenciNo ? ' · ' + k.ogrenciNo : '' }}</span></td>
                <td class="muted">{{ k.email }}</td>
                <td>{{ k.bolum || '—' }}{{ k.sinif ? ' · ' + k.sinif : '' }}</td>
                <td>{{ k.gorevler.join(', ') || '—' }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      @if (kayitlar().length < toplam()) {
        <button type="button" class="btn btn-sade" (click)="yukle(kayitlar().length)">Daha fazla göster</button>
      }
    </div>
  `,
  styles: `
    .form { padding: 20px; display: flex; flex-direction: column; gap: 16px; align-items: flex-start; }
    .izgara { width: 100%; display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 14px; }
    .mesaj { font-size: 14px; color: var(--uf-green); }
    .tip-sec { max-width: 200px; height: 44px; }
  `,
})
export class Kullanicilar {
  private readonly api = inject(Api);
  protected readonly kayitlar = signal<KullaniciSatiri[]>([]);
  protected readonly toplam = signal(0);
  protected readonly ara = signal('');
  protected readonly tipFiltre = signal('');
  protected readonly hata = signal<string | null>(null);
  protected readonly formAcik = signal(false);
  protected readonly formMesaj = signal<string | null>(null);
  protected readonly formHata = signal(false);
  protected readonly yapi = signal<Yapi | null>(null);
  protected readonly tip = signal('ogrenci');
  protected readonly programId = signal(0);
  protected yeni = this.bosForm();

  protected readonly siniflar = computed(() => (this.yapi()?.siniflar ?? []).filter((s) => s.programId === this.programId()));

  constructor() {
    this.yukle(0);
    this.api.get<Yapi>('/admin/yapi').then((y) => this.yapi.set(y), () => {});
  }

  private bosForm() {
    return { ad: '', soyad: '', email: '', ogrenciNo: '', unvan: '', bolumId: 0, sinifId: 0, sifre: '' };
  }

  protected tipAdi(t: string) {
    return TIP_ADI[t] ?? t;
  }

  private zamanlayici?: ReturnType<typeof setTimeout>;

  protected yukle(offset: number) {
    clearTimeout(this.zamanlayici);
    this.zamanlayici = setTimeout(async () => {
      try {
        const r = await this.api.get<{ toplam: number; kayitlar: KullaniciSatiri[] }>('/admin/kullanicilar', { q: this.ara(), tip: this.tipFiltre(), offset, limit: SAYFA_BOYU });
        this.kayitlar.update((l) => (offset ? [...l, ...r.kayitlar] : r.kayitlar));
        this.toplam.set(r.toplam);
      } catch (e) {
        this.hata.set(hataMesaji(e));
      }
    }, 150);
  }

  protected async ekle() {
    this.formMesaj.set(null);
    try {
      await this.api.post('/admin/kullanicilar', {
        ...this.yeni,
        tip: this.tip(),
        programId: this.programId() || undefined,
        bolumId: this.yeni.bolumId || undefined,
        sinifId: this.yeni.sinifId || undefined,
      });
      this.formHata.set(false);
      this.formMesaj.set(`${this.yeni.ad} ${this.yeni.soyad} eklendi.`);
      this.yeni = this.bosForm();
      this.yukle(0);
    } catch (e) {
      this.formHata.set(true);
      this.formMesaj.set(hataMesaji(e));
    }
  }
}
