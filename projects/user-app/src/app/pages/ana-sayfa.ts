import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, Duyuru, GonderiOzet, Sayfa, UfIcon, goreliZaman, hataMesaji } from '@uf/shared';
import { GonderiKart } from '../components/gonderi-kart';

const SAYFA_BOYU = 10;

@Component({
  selector: 'app-ana-sayfa',
  imports: [GonderiKart, RouterLink, UfIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sayfa">
      @if (duyuru(); as d) {
        <section class="duyuru" aria-label="Son duyuru">
          <uf-icon name="pin" [size]="20" />
          <div>
            <p class="duyuru-ust">{{ d.rolAdi }} · {{ goreli(d.tarih) }}</p>
            <p class="duyuru-baslik">{{ d.baslik }}</p>
            <p class="duyuru-metin">{{ d.icerik }}</p>
          </div>
        </section>
      }

      <div class="sayfa-baslik"><h1>Gönderilerim</h1></div>

      @if (hata()) {
        <p class="hata">{{ hata() }}</p>
      }
      @for (g of gonderiler(); track g.kod) {
        <app-gonderi-kart [gonderi]="g" />
      } @empty {
        @if (yuklendi()) {
          <div class="card bos">
            <p>Henüz bir gönderiniz yok.</p>
            <a class="btn btn-primary" routerLink="/yeni-gonderi" style="margin-top: 14px">Yeni gönderi</a>
          </div>
        } @else {
          <p class="yukleniyor">Yükleniyor…</p>
        }
      }
      @if (gonderiler().length < toplam()) {
        <button type="button" class="btn btn-sade" (click)="dahaFazla()">Daha fazla göster</button>
      }
    </div>
  `,
  styles: `
    .duyuru { display: flex; gap: 12px; background: var(--uf-primary-soft); border-radius: var(--radius); padding: 15px 16px; color: var(--uf-primary); }
    .duyuru-ust { font-size: 13px; font-weight: 600; }
    .duyuru-baslik { margin-top: 3px; font-size: 16px; font-weight: 650; color: var(--uf-text); }
    .duyuru-metin { margin-top: 3px; font-size: 14.5px; color: var(--uf-muted); }
    .sayfa-baslik { margin-top: 8px; }
  `,
})
export class AnaSayfa {
  private readonly api = inject(Api);
  protected readonly goreli = goreliZaman;
  protected readonly duyuru = signal<Duyuru | null>(null);
  protected readonly gonderiler = signal<GonderiOzet[]>([]);
  protected readonly toplam = signal(0);
  protected readonly yuklendi = signal(false);
  protected readonly hata = signal<string | null>(null);

  constructor() {
    this.yukle(0);
    this.api.get<Duyuru[]>('/duyurular', { limit: 1 }).then((d) => this.duyuru.set(d[0] ?? null), () => {});
  }

  private async yukle(offset: number) {
    try {
      const s = await this.api.get<Sayfa<GonderiOzet>>('/gonderiler', { benim: 1, offset, limit: SAYFA_BOYU });
      this.gonderiler.update((l) => (offset ? [...l, ...s.kayitlar] : s.kayitlar));
      this.toplam.set(s.toplam);
    } catch (e) {
      this.hata.set(hataMesaji(e));
    } finally {
      this.yuklendi.set(true);
    }
  }

  protected dahaFazla() {
    this.yukle(this.gonderiler().length);
  }
}
