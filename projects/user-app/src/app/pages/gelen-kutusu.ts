import { ChangeDetectionStrategy, Component, effect, inject, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { Api, GonderiOzet, Oturum, Sayfa, hataMesaji } from '@uf/shared';
import { GonderiKart } from '../components/gonderi-kart';

const SAYFA_BOYU = 20;

@Component({
  selector: 'app-gelen-kutusu',
  imports: [GonderiKart],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sayfa">
      <div>
        <p class="rol">{{ oturum.aktifRol()?.ad }} · {{ oturum.aktifRol()?.kapsamAdi }}</p>
        <div class="sayfa-baslik"><h1>Gelen kutusu</h1></div>
      </div>
      <div class="sekmeler" role="tablist">
        <button type="button" role="tab" [attr.aria-selected]="sekme() === 'bekleyen'" [class.aktif]="sekme() === 'bekleyen'" (click)="sekmeSec('bekleyen')">Bekleyen · {{ bekleyen() }}</button>
        <button type="button" role="tab" [attr.aria-selected]="sekme() === 'tamamlanan'" [class.aktif]="sekme() === 'tamamlanan'" (click)="sekmeSec('tamamlanan')">Tamamlanan</button>
      </div>
      @if (hata()) {
        <p class="hata">{{ hata() }}</p>
      }
      @for (g of gonderiler(); track g.kod) {
        <app-gonderi-kart [gonderi]="g" />
      } @empty {
        @if (yuklendi()) {
          <div class="card bos">{{ sekme() === 'bekleyen' ? 'Bekleyen ileti yok.' : 'Henüz işlem yapılmış ileti yok.' }}</div>
        }
      }
      @if (gonderiler().length < toplam()) {
        <button type="button" class="btn btn-sade" (click)="getir(gonderiler().length)">Daha fazla göster</button>
      }
    </div>
  `,
  styles: `
    .rol { font-size: 14px; font-weight: 650; color: #4f46a5; margin-bottom: 4px; }
    .sekmeler { display: flex; gap: 24px; border-bottom: 1px solid var(--uf-border); }
    .sekmeler button { background: none; border: none; padding: 8px 0 11px; font-size: 15px; color: var(--uf-muted); border-bottom: 2.5px solid transparent; margin-bottom: -1px; }
    .sekmeler button.aktif { color: var(--uf-primary); font-weight: 700; border-bottom-color: var(--uf-primary); }
  `,
})
export class GelenKutusu {
  private readonly api = inject(Api);
  protected readonly oturum = inject(Oturum);
  protected readonly sekme = signal<'bekleyen' | 'tamamlanan'>('bekleyen');
  protected readonly gonderiler = signal<GonderiOzet[]>([]);
  protected readonly toplam = signal(0);
  protected readonly bekleyen = signal(0);
  protected readonly yuklendi = signal(false);
  protected readonly hata = signal<string | null>(null);

  constructor() {
    const router = inject(Router);
    effect(() => {
      // Rol değişince yeniden yükle; yetkili olmayan rolde ana sayfaya dön
      const rol = this.oturum.aktifRol();
      untracked(() => {
        if (!this.oturum.yetkili()) {
          router.navigateByUrl('/ana-sayfa');
          return;
        }
        if (rol) this.getir(0);
      });
    });
  }

  protected sekmeSec(s: 'bekleyen' | 'tamamlanan') {
    this.sekme.set(s);
    this.getir(0);
  }

  protected async getir(offset: number) {
    try {
      const s = await this.api.get<Sayfa<GonderiOzet> & { bekleyen: number }>('/gelen-kutusu', { sekme: this.sekme(), offset, limit: SAYFA_BOYU });
      this.gonderiler.update((l) => (offset ? [...l, ...s.kayitlar] : s.kayitlar));
      this.toplam.set(s.toplam);
      this.bekleyen.set(s.bekleyen);
      this.hata.set(null);
    } catch (e) {
      this.hata.set(hataMesaji(e));
    } finally {
      this.yuklendi.set(true);
    }
  }
}
