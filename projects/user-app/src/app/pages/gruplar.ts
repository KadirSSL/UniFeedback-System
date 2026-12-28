import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, Grup, UfIcon, hataMesaji } from '@uf/shared';

const TUR_ADI: Record<string, string> = {
  sinif: 'Sınıf', program: 'Program', bolum: 'Bölüm', birim: 'Birim', universite: 'Üniversite', topluluk: 'Topluluk',
};

@Component({
  selector: 'app-gruplar',
  imports: [RouterLink, UfIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sayfa">
      <div class="sayfa-baslik"><h1>Gruplar</h1></div>
      @if (hata()) {
        <p class="hata">{{ hata() }}</p>
      }
      <div class="card liste-kart">
        @for (g of uye(); track g.id) {
          <a class="satir" [routerLink]="['/gruplar', g.id]">
            <span class="ikon" [attr.data-tur]="g.tur"><uf-icon name="users" [size]="19" /></span>
            <span class="bilgi">
              <span class="ad">{{ g.ad }}</span>
              <span class="meta">{{ turAdi(g.tur) }} · {{ g.uyeSayisi }} üye</span>
            </span>
            @if (g.yeniGonderi > 0) {
              <span class="yeni" [attr.aria-label]="g.yeniGonderi + ' yeni gönderi'">{{ g.yeniGonderi }}</span>
            }
            <uf-icon name="chev" [size]="18" class="ok" />
          </a>
        } @empty {
          <p class="yukleniyor">Yükleniyor…</p>
        }
      </div>

      @if (topluluklar().length) {
        <h2 class="bolum-baslik">Topluluklar</h2>
        <div class="card liste-kart">
          @for (g of topluluklar(); track g.id) {
            <div class="satir">
              <span class="ikon" data-tur="topluluk"><uf-icon name="users" [size]="19" /></span>
              <span class="bilgi">
                <span class="ad">{{ g.ad }}</span>
                <span class="meta">{{ g.uyeSayisi }} üye</span>
              </span>
              <button type="button" class="btn btn-outline btn-kucuk" (click)="katil(g)">Katıl</button>
            </div>
          }
        </div>
      }
    </div>
  `,
  styles: `
    .satir { display: flex; align-items: center; gap: 14px; min-height: 66px; padding: 10px 16px; color: var(--uf-text); }
    a.satir:hover { background: #fafbfc; }
    .ikon { width: 40px; height: 40px; border-radius: 11px; background: #e9ebef; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .ikon[data-tur='sinif'] { background: #cfe8f5; }
    .ikon[data-tur='program'] { background: #e3f1d9; }
    .ikon[data-tur='bolum'] { background: #fbefc2; }
    .ikon[data-tur='universite'] { background: #f8d9d9; }
    .ikon[data-tur='topluluk'] { background: #e7e3f8; }
    .bilgi { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    .ad { font-size: 15.5px; font-weight: 650; }
    .yeni { min-width: 24px; height: 24px; border-radius: 12px; background: var(--uf-primary); color: #fff; font-size: 12.5px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center; padding: 0 7px; }
    .ok { color: var(--uf-faint); }
  `,
})
export class Gruplar {
  private readonly api = inject(Api);
  protected readonly uye = signal<Grup[]>([]);
  protected readonly topluluklar = signal<Grup[]>([]);
  protected readonly hata = signal<string | null>(null);

  constructor() {
    this.yukle();
  }

  private async yukle() {
    try {
      const g = await this.api.get<{ uye: Grup[]; topluluklar: Grup[] }>('/gruplar');
      this.uye.set(g.uye);
      this.topluluklar.set(g.topluluklar);
    } catch (e) {
      this.hata.set(hataMesaji(e));
    }
  }

  protected turAdi(t: string) {
    return TUR_ADI[t] ?? t;
  }

  protected async katil(g: Grup) {
    try {
      await this.api.post(`/gruplar/${g.id}/uyelik`);
      await this.yukle();
    } catch (e) {
      this.hata.set(hataMesaji(e));
    }
  }
}
