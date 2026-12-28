import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { GonderiDurumu } from '../api-tipleri';
import { surecte } from '../metinler';

/** İletim zincirinin kademeleri (boş kademeler sunucuda atlanır) */
const ASAMALAR = [
  { kademe: 2, ad: 'Kalite elçisi' },
  { kademe: 4, ad: 'Bölüm başkanı' },
  { kademe: 5, ad: 'Birim temsilcisi' },
  { kademe: 6, ad: 'Rektörlük' },
];

type ParcaDurumu = 'gecti' | 'aktif' | 'bitti' | '';

/** Gönderinin zincirde nerede olduğunu gösteren parçalı çubuk */
@Component({
  selector: 'uf-durum-cubugu',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="cubuk" [class.etiketli]="etiketli()" role="img" [attr.aria-label]="aciklama()">
      @for (p of parcalar(); track p.ad) {
        <div class="asama" [class]="p.durum">
          <span class="parca"></span>
          @if (etiketli()) {
            <span class="ad">{{ p.ad }}</span>
          }
        </div>
      }
    </div>
  `,
  styles: `
    :host { display: block; }
    .cubuk { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; max-width: 200px; }
    .cubuk.etiketli { max-width: none; gap: 6px; }
    .parca { display: block; height: 5px; border-radius: 3px; background: var(--uf-border); }
    .gecti .parca { background: var(--uf-primary); }
    .aktif .parca { background: var(--uf-amber-dot); }
    .bitti .parca { background: var(--uf-green-dot); }
    .ad { display: block; margin-top: 6px; font-size: 12px; color: var(--uf-faint); line-height: 1.3; }
    .gecti .ad { color: var(--uf-muted); }
    .aktif .ad { color: var(--uf-amber); font-weight: 650; }
    .bitti .ad { color: var(--uf-green); font-weight: 650; }
  `,
})
export class UfDurumCubugu {
  readonly kademe = input.required<number>();
  readonly durum = input.required<GonderiDurumu>();
  /** Detay sayfasında kademe adlarını da göster */
  readonly etiketli = input(false);

  protected readonly parcalar = computed(() => {
    const k = this.kademe();
    const islemde = surecte(this.durum());
    // Gönderinin şu an bulunduğu (ya da yanıtlandığı) aşama
    let simdiki = -1;
    ASAMALAR.forEach((a, i) => {
      if (a.kademe <= k) simdiki = i;
    });
    if (simdiki < 0) simdiki = 0;
    return ASAMALAR.map((a, i) => {
      let durum: ParcaDurumu = '';
      if (i < simdiki) durum = 'gecti';
      else if (i === simdiki) durum = islemde ? 'aktif' : 'bitti';
      return { ad: a.ad, durum };
    });
  });

  protected readonly aciklama = computed(() => {
    const p = this.parcalar().find((x) => x.durum === 'aktif' || x.durum === 'bitti');
    if (!p) return 'Durum';
    return p.durum === 'aktif' ? `${p.ad} aşamasında` : `${p.ad} aşamasında sonuçlandı`;
  });
}
