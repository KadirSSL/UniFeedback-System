import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, Bildirim, goreliZaman, hataMesaji } from '@uf/shared';

@Component({
  selector: 'app-bildirimler',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sayfa">
      <div class="sayfa-baslik">
        <h1>Bildirimler</h1>
        @if (okunmamis() > 0) {
          <button type="button" class="btn-link" (click)="tumunuOku()">Tümünü okundu işaretle</button>
        }
      </div>
      @if (hata()) {
        <p class="hata">{{ hata() }}</p>
      }
      @for (grup of gruplar(); track grup.ad) {
        <h2 class="grup-ad">{{ grup.ad }}</h2>
        <div class="card liste-kart">
          @for (b of grup.liste; track b.id) {
            @if (b.gonderiKod) {
              <a class="satir" [class.yeni]="!b.okundu" [routerLink]="['/gonderi', b.gonderiKod]">
                <span class="nokta" [class.gorunur]="!b.okundu"></span>
                <span><span class="metin">{{ b.metin }}</span><span class="meta">{{ goreli(b.tarih) }}</span></span>
              </a>
            } @else {
              <div class="satir" [class.yeni]="!b.okundu">
                <span class="nokta" [class.gorunur]="!b.okundu"></span>
                <span><span class="metin">{{ b.metin }}</span><span class="meta">{{ goreli(b.tarih) }}</span></span>
              </div>
            }
          }
        </div>
      } @empty {
        @if (yuklendi()) {
          <div class="card bos">Bildiriminiz yok.</div>
        }
      }
    </div>
  `,
  styles: `
    .grup-ad { margin: 8px 0 -4px; font-size: 13px; font-weight: 700; color: var(--uf-muted); letter-spacing: .4px; text-transform: uppercase; }
    .satir { display: flex; gap: 12px; padding: 14px 16px; color: var(--uf-text); }
    .satir.yeni { background: #f7fafe; }
    .satir.yeni .metin { font-weight: 600; }
    .nokta { width: 9px; height: 9px; border-radius: 50%; margin-top: 7px; flex-shrink: 0; }
    .nokta.gorunur { background: var(--uf-primary); }
    .metin { display: block; line-height: 1.45; }
    .meta { display: block; margin-top: 3px; }
  `,
})
export class Bildirimler {
  private readonly api = inject(Api);
  protected readonly goreli = goreliZaman;
  protected readonly liste = signal<Bildirim[]>([]);
  protected readonly okunmamis = signal(0);
  protected readonly yuklendi = signal(false);
  protected readonly hata = signal<string | null>(null);

  protected readonly gruplar = computed(() => {
    const bugun = new Date();
    bugun.setHours(0, 0, 0, 0);
    const hafta = bugun.getTime() - 6 * 86400_000;
    const g = [
      { ad: 'Bugün', liste: [] as Bildirim[] },
      { ad: 'Bu hafta', liste: [] as Bildirim[] },
      { ad: 'Daha önce', liste: [] as Bildirim[] },
    ];
    for (const b of this.liste()) {
      const t = new Date(b.tarih).getTime();
      (t >= bugun.getTime() ? g[0] : t >= hafta ? g[1] : g[2]).liste.push(b);
    }
    return g.filter((x) => x.liste.length);
  });

  constructor() {
    this.yukle();
  }

  private async yukle() {
    try {
      const b = await this.api.get<{ okunmamis: number; kayitlar: Bildirim[] }>('/bildirimler');
      this.liste.set(b.kayitlar);
      this.okunmamis.set(b.okunmamis);
    } catch (e) {
      this.hata.set(hataMesaji(e));
    } finally {
      this.yuklendi.set(true);
    }
  }

  protected async tumunuOku() {
    await this.api.post('/bildirimler/okundu');
    await this.yukle();
  }
}
