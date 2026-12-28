import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, UfIcon, hataMesaji } from '@uf/shared';

interface Atama {
  rolKod: string;
  rolAdi: string;
  birimId: number | null;
  bolumId: number | null;
  kapsam: string;
  atamaId: number | null;
  kisiId: string | null;
  kisi: string | null;
}

@Component({
  selector: 'adm-atamalar',
  imports: [FormsModule, UfIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sayfa sayfa-genis">
      <div class="sayfa-baslik"><h1>Atamalar</h1></div>
      @if (bos() > 0) {
        <div class="uyari"><uf-icon name="info" [size]="20" /><span><strong>{{ bos() }} görev boş.</strong> Boş kademedeki gönderiler bir üst kademeye iletilir.</span></div>
      }
      <div class="arac-cubugu">
        <label class="gizli-etiket" for="ara">Ara</label>
        <input id="ara" class="input" placeholder="Görev, bölüm veya kişi ara" [ngModel]="ara()" (ngModelChange)="ara.set($event); yukle()" />
        <label class="secim"><input type="checkbox" [checked]="sadeceBos()" (change)="sadeceBos.set(!sadeceBos()); yukle()" />Yalnızca boş görevler</label>
      </div>
      @if (hata()) {
        <p class="hata">{{ hata() }}</p>
      }
      <div class="tablo-kutu">
        <table class="tablo">
          <thead>
            <tr><th scope="col" style="width: 24%">Görev</th><th scope="col" style="width: 34%">Kapsam</th><th scope="col" style="width: 28%">Kişi</th><th scope="col" style="width: 14%"><span class="gizli-etiket">İşlem</span></th></tr>
          </thead>
          <tbody>
            @for (a of kayitlar(); track $index) {
              <tr>
                <td>{{ a.rolAdi }}</td>
                <td class="muted">{{ a.kapsam }}</td>
                <td>
                  @if (a.kisi) { {{ a.kisi }} } @else { <span class="bos-gorev">Atanmadı</span> }
                </td>
                <td class="sag">
                  <button type="button" class="btn btn-kucuk" [class.btn-primary]="!a.kisi" [class.btn-outline]="!!a.kisi" (click)="ac(a)">{{ a.kisi ? 'Değiştir' : 'Ata' }}</button>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>

    @if (secili(); as s) {
      <div class="perde" (click)="kapat()">
        <div class="card pencere" role="dialog" aria-modal="true" aria-labelledby="pencere-baslik" (click)="$event.stopPropagation()">
          <div>
            <h2 id="pencere-baslik">{{ s.rolAdi }}</h2>
            <p class="muted">{{ s.kapsam }}</p>
          </div>
          <div class="alan">
            <label for="aday">Kişi</label>
            <select id="aday" class="select" [ngModel]="aday()" (ngModelChange)="aday.set($event)">
              <option value="">Seçin</option>
              @for (k of adaylar(); track k.id) {
                <option [value]="k.id">{{ k.ad }}{{ k.ogrenciNo ? ' · ' + k.ogrenciNo : '' }}</option>
              }
            </select>
            @if (!adaylar().length) {
              <p class="meta">Bu görev için uygun kişi bulunamadı.</p>
            }
          </div>
          @if (pencereHata()) {
            <p class="hata">{{ pencereHata() }}</p>
          }
          <div class="butonlar">
            @if (s.atamaId) {
              <button type="button" class="btn btn-sade gorevden" (click)="gorevdenAl(s)">Görevden al</button>
            }
            <button type="button" class="btn btn-sade" (click)="kapat()">Vazgeç</button>
            <button type="button" class="btn btn-primary" [disabled]="!aday()" (click)="kaydet(s)">Kaydet</button>
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    .secim { display: flex; align-items: center; gap: 8px; font-size: 15px; }
    .secim input { width: 18px; height: 18px; accent-color: var(--uf-primary); }
    .gorevden { color: var(--uf-red); margin-right: auto; }
  `,
})
export class Atamalar {
  private readonly api = inject(Api);
  protected readonly kayitlar = signal<Atama[]>([]);
  protected readonly bos = signal(0);
  protected readonly ara = signal('');
  protected readonly sadeceBos = signal(false);
  protected readonly hata = signal<string | null>(null);
  protected readonly secili = signal<Atama | null>(null);
  protected readonly adaylar = signal<{ id: string; ad: string; ogrenciNo: string | null }[]>([]);
  protected readonly aday = signal('');
  protected readonly pencereHata = signal<string | null>(null);

  constructor() {
    this.yukle();
  }

  private zamanlayici?: ReturnType<typeof setTimeout>;

  protected yukle() {
    clearTimeout(this.zamanlayici);
    this.zamanlayici = setTimeout(async () => {
      try {
        const r = await this.api.get<{ bos: number; kayitlar: Atama[] }>('/admin/atamalar', { q: this.ara(), bos: this.sadeceBos() ? 1 : undefined });
        this.kayitlar.set(r.kayitlar);
        this.bos.set(r.bos);
      } catch (e) {
        this.hata.set(hataMesaji(e));
      }
    }, 150);
  }

  protected async ac(a: Atama) {
    this.secili.set(a);
    this.aday.set(a.kisiId ?? '');
    this.pencereHata.set(null);
    this.adaylar.set(await this.api.get('/admin/adaylar', { rolKod: a.rolKod, birimId: a.birimId, bolumId: a.bolumId }));
  }

  protected kapat() {
    this.secili.set(null);
  }

  protected async kaydet(a: Atama) {
    try {
      await this.api.put('/admin/atamalar', { rolKod: a.rolKod, birimId: a.birimId, bolumId: a.bolumId, kullaniciId: this.aday() });
      this.kapat();
      this.yukle();
    } catch (e) {
      this.pencereHata.set(hataMesaji(e));
    }
  }

  protected async gorevdenAl(a: Atama) {
    if (!confirm(`${a.kisi} bu görevden alınsın mı?`)) return;
    try {
      await this.api.delete(`/admin/atamalar/${a.atamaId}`);
      this.kapat();
      this.yukle();
    } catch (e) {
      this.pencereHata.set(hataMesaji(e));
    }
  }
}
