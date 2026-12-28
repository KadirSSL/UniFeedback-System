import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GonderiOzet, TUR_ADLARI, UfDurumCubugu, UfIcon, beklemeSuresi, durumMetni, goreliZaman, surecte } from '@uf/shared';

/** Liste kartı: başlık, etiketler, durum çubuğu ve durum */
@Component({
  selector: 'app-gonderi-kart',
  imports: [RouterLink, UfIcon, UfDurumCubugu],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let g = gonderi();
    <a class="card kart" [routerLink]="['/gonderi', g.kod]">
      <p class="meta">{{ ust() }}</p>
      <h3>{{ g.baslik }}</h3>
      @if (g.etiketler.length) {
        <div class="etiketler">
          @for (e of g.etiketler; track e) {
            <span class="etiket">#{{ e }}</span>
          }
        </div>
      }
      <div class="alt">
        <span class="durum-alan">
          <uf-durum-cubugu [kademe]="g.kademe" [durum]="g.durum" />
          <span class="durum" [class.bitti]="!acik()">{{ durum() }}</span>
        </span>
        <span class="sayilar">
          <span class="destek"><uf-icon name="arrow-up" [size]="15" [stroke]="2.4" />{{ g.destekSayisi }}</span>
          <span><uf-icon name="message" [size]="15" />{{ g.yorumSayisi }}</span>
        </span>
      </div>
    </a>
  `,
  styles: `
    .kart { display: block; padding: 16px 18px; color: var(--uf-text); transition: border-color .15s; }
    .kart:hover { border-color: var(--uf-border-strong); }
    h3 { margin: 6px 0 0; font-size: 16.5px; font-weight: 650; line-height: 1.35; }
    .etiketler { margin-top: 10px; }
    .alt { margin-top: 12px; padding-top: 11px; border-top: 1px solid var(--uf-border); display: flex; justify-content: space-between; align-items: center; gap: 12px; }
    .durum-alan { display: flex; flex-direction: column; gap: 7px; min-width: 0; }
    .durum-alan uf-durum-cubugu { width: 160px; }
    .sayilar { display: flex; gap: 14px; font-size: 13.5px; color: var(--uf-muted); }
    .sayilar span { display: inline-flex; align-items: center; gap: 4px; }
    .destek { color: var(--uf-primary); font-weight: 650; }
  `,
})
export class GonderiKart {
  readonly gonderi = input.required<GonderiOzet>();
  protected readonly acik = computed(() => surecte(this.gonderi().durum));

  protected readonly durum = computed(() => {
    const g = this.gonderi();
    const metin = durumMetni(g.kademe, g.durum);
    return this.acik() ? `${metin} · ${beklemeSuresi(g.guncelleme)}` : metin;
  });

  protected readonly ust = computed(() => {
    const g = this.gonderi();
    const kim = g.yazarAdi ?? 'Anonim';
    const yazar = g.benim ? (g.anonim ? 'Anonim' : null) : kim;
    const parcalar = [TUR_ADLARI[g.tur], yazar, g.grupAdi, goreliZaman(g.olusturma)];
    return parcalar.filter(Boolean).join(' · ');
  });
}
