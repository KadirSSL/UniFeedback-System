import { ChangeDetectionStrategy, Component, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, GonderiOzet, GrupDetay, Oturum, Sayfa, UfIcon, hataMesaji } from '@uf/shared';
import { GonderiKart } from '../components/gonderi-kart';

const SAYFA_BOYU = 20;

@Component({
  selector: 'app-grup-akisi',
  imports: [GonderiKart, RouterLink, UfIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sayfa">
      <a class="geri" routerLink="/gruplar"><uf-icon name="back" [size]="18" />Gruplar</a>
      @if (grup(); as g) {
        <div class="sayfa-baslik">
          <div>
            <h1>{{ g.ad }}</h1>
            <p class="alt">{{ g.uyeSayisi }} üye{{ g.kaliteElcisi ? ' · Kalite elçisi: ' + g.kaliteElcisi : '' }}</p>
          </div>
          @if (g.uye && !oturum.yetkili()) {
            <a class="btn btn-primary btn-kucuk" routerLink="/yeni-gonderi" [queryParams]="{ grupId: g.id }"><uf-icon name="plus" [size]="17" [stroke]="2.4" />Bu gruba yaz</a>
          }
        </div>
        @if (g.etiketler.length) {
          <div class="etiketler" role="group" aria-label="Etikete göre filtrele">
            <button type="button" class="filtre" [class.secili]="!etiket()" [attr.aria-pressed]="!etiket()" (click)="filtrele(null)">Tümü</button>
            @for (e of g.etiketler; track e.ad) {
              <button type="button" class="filtre" [class.secili]="etiket() === e.ad" [attr.aria-pressed]="etiket() === e.ad" (click)="filtrele(e.ad)">#{{ e.ad }}</button>
            }
          </div>
        }
      }
      @if (hata()) {
        <p class="hata">{{ hata() }}</p>
      }
      @for (x of gonderiler(); track x.kod) {
        <app-gonderi-kart [gonderi]="x" />
      } @empty {
        @if (yuklendi()) {
          <div class="card bos">Bu grupta henüz gönderi yok.</div>
        }
      }
      @if (gonderiler().length < toplam()) {
        <button type="button" class="btn btn-sade" (click)="getir(gonderiler().length)">Daha fazla göster</button>
      }
    </div>
  `,
  styles: `
    .filtre { height: 36px; padding: 0 14px; border-radius: 18px; border: 1.5px solid var(--uf-primary); background: #fff; color: var(--uf-primary); font-size: 14px; font-weight: 650; }
    .filtre.secili { background: var(--uf-primary); color: #fff; }
  `,
})
export class GrupAkisi {
  readonly id = input.required<string>();
  private readonly api = inject(Api);
  protected readonly oturum = inject(Oturum);
  protected readonly grup = signal<GrupDetay | null>(null);
  protected readonly gonderiler = signal<GonderiOzet[]>([]);
  protected readonly toplam = signal(0);
  protected readonly etiket = signal<string | null>(null);
  protected readonly yuklendi = signal(false);
  protected readonly hata = signal<string | null>(null);

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(async () => {
        this.etiket.set(null);
        try {
          this.grup.set(await this.api.get<GrupDetay>(`/gruplar/${id}`));
          await this.getir(0);
        } catch (e) {
          this.hata.set(hataMesaji(e));
        }
      });
    });
  }

  protected filtrele(e: string | null) {
    this.etiket.set(e);
    this.getir(0);
  }

  protected async getir(offset: number) {
    try {
      const s = await this.api.get<Sayfa<GonderiOzet>>('/gonderiler', { grupId: this.id(), etiket: this.etiket(), offset, limit: SAYFA_BOYU });
      this.gonderiler.update((l) => (offset ? [...l, ...s.kayitlar] : s.kayitlar));
      this.toplam.set(s.toplam);
    } catch (e) {
      this.hata.set(hataMesaji(e));
    } finally {
      this.yuklendi.set(true);
    }
  }
}
