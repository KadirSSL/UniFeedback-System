import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, hataMesaji } from '@uf/shared';

interface GrupSatiri { id: number; tur: string; ad: string; akademikYil: string | null; uyeSayisi: number; bolum: string | null }
interface Yapi {
  programlar: { id: number; ad: string; derece: string; ikinciOgretim: boolean; bolumId: number }[];
}

const TUR_ADI: Record<string, string> = { sinif: 'Sınıf', program: 'Program', bolum: 'Bölüm', birim: 'Birim', universite: 'Üniversite', topluluk: 'Topluluk' };

@Component({
  selector: 'adm-gruplar',
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sayfa sayfa-genis">
      <div class="sayfa-baslik"><h1>Gruplar ve sınıflar</h1></div>

      <form class="card form" (ngSubmit)="ekle()">
        <h2 class="bolum-baslik">Yeni sınıf</h2>
        <div class="izgara">
          <div class="alan">
            <label for="p">Program</label>
            <select id="p" name="p" class="select" [(ngModel)]="programId">
              <option [ngValue]="0">Seçin</option>
              @for (p of programlar(); track p.id) {
                <option [ngValue]="p.id">{{ p.ad }}{{ p.ikinciOgretim ? ' (İÖ)' : '' }}</option>
              }
            </select>
          </div>
          <div class="alan">
            <label for="d">Sınıf düzeyi</label>
            <select id="d" name="d" class="select" [(ngModel)]="duzey">
              @for (n of [1, 2, 3, 4, 5, 6]; track n) {
                <option [ngValue]="n">{{ n }}. sınıf</option>
              }
            </select>
          </div>
          <div class="alan">
            <label for="s">Şube</label>
            <input id="s" name="s" class="input" maxlength="2" [(ngModel)]="sube" />
          </div>
          <div class="alan">
            <label for="y">Akademik yıl</label>
            <input id="y" name="y" class="input" maxlength="9" [(ngModel)]="yil" />
          </div>
        </div>
        @if (formMesaj()) {
          <p [class.hata]="formHata()" class="mesaj">{{ formMesaj() }}</p>
        }
        <button class="btn btn-primary" type="submit" [disabled]="!programId">Sınıfı ekle</button>
      </form>

      <div class="arac-cubugu">
        <label for="tur" class="gizli-etiket">Tür</label>
        <select id="tur" class="select tur-sec" [ngModel]="tur()" (ngModelChange)="tur.set($event)">
          <option value="">Tüm gruplar</option>
          @for (t of turler; track t[0]) {
            <option [value]="t[0]">{{ t[1] }}</option>
          }
        </select>
      </div>
      @if (hata()) {
        <p class="hata">{{ hata() }}</p>
      }
      <div class="tablo-kutu">
        <table class="tablo">
          <thead><tr><th scope="col" style="width: 46%">Grup</th><th scope="col" style="width: 18%">Tür</th><th scope="col" style="width: 18%">Bölüm</th><th scope="col" style="width: 18%">Üye</th></tr></thead>
          <tbody>
            @for (g of filtreli(); track g.id) {
              <tr><td>{{ g.ad }}</td><td class="muted">{{ turAdi(g.tur) }}</td><td class="muted">{{ g.bolum ?? '—' }}</td><td>{{ g.uyeSayisi }}</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
  styles: `
    .form { padding: 20px; display: flex; flex-direction: column; gap: 16px; align-items: flex-start; }
    .form .bolum-baslik { margin: 0; }
    .izgara { width: 100%; display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 14px; }
    .mesaj { font-size: 14px; color: var(--uf-green); }
    .tur-sec { max-width: 240px; height: 44px; }
  `,
})
export class Gruplar {
  private readonly api = inject(Api);
  protected readonly gruplar = signal<GrupSatiri[]>([]);
  protected readonly programlar = signal<Yapi['programlar']>([]);
  protected readonly tur = signal('');
  protected readonly hata = signal<string | null>(null);
  protected readonly formMesaj = signal<string | null>(null);
  protected readonly formHata = signal(false);
  protected readonly turler = Object.entries(TUR_ADI);
  protected programId = 0;
  protected duzey = 1;
  protected sube = 'A';
  protected yil = '2026-2027';

  protected readonly filtreli = computed(() => this.gruplar().filter((g) => !this.tur() || g.tur === this.tur()));

  constructor() {
    this.yukle();
    this.api.get<Yapi>('/admin/yapi').then((y) => this.programlar.set(y.programlar), (e) => this.hata.set(hataMesaji(e)));
  }

  private async yukle() {
    try {
      this.gruplar.set(await this.api.get<GrupSatiri[]>('/admin/gruplar'));
    } catch (e) {
      this.hata.set(hataMesaji(e));
    }
  }

  protected turAdi(t: string) {
    return TUR_ADI[t] ?? t;
  }

  protected async ekle() {
    this.formMesaj.set(null);
    try {
      const r = await this.api.post<{ ad: string }>('/admin/gruplar', { programId: this.programId, duzey: this.duzey, sube: this.sube, akademikYil: this.yil });
      this.formHata.set(false);
      this.formMesaj.set(`${r.ad} eklendi.`);
      this.yukle();
    } catch (e) {
      this.formHata.set(true);
      this.formMesaj.set(hataMesaji(e));
    }
  }
}
