import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api, GonderiOzet, GonderiTuru, Grup, UfIcon, hataMesaji } from '@uf/shared';

@Component({
  selector: 'app-yeni-gonderi',
  imports: [FormsModule, RouterLink, UfIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="sayfa" (ngSubmit)="paylas()">
      <a class="geri" routerLink="/ana-sayfa"><uf-icon name="back" [size]="18" />Geri</a>
      <div class="sayfa-baslik"><h1>Yeni gönderi</h1></div>

      <fieldset class="turler">
        <legend>Tür</legend>
        @for (t of turler; track t.kod) {
          <button type="button" class="tur" [class.secili]="tur() === t.kod" [attr.aria-pressed]="tur() === t.kod" (click)="tur.set(t.kod)">
            <span class="tur-ad">{{ t.ad }}</span>
            <span class="tur-alt">{{ t.alt }}</span>
          </button>
        }
      </fieldset>

      <div class="alan">
        <label for="baslik">Başlık</label>
        <input id="baslik" name="baslik" class="input" maxlength="150" [(ngModel)]="baslik" />
      </div>

      <div class="alan">
        <label for="icerik">Açıklama</label>
        <textarea id="icerik" name="icerik" class="textarea" rows="5" maxlength="4000" [(ngModel)]="icerik"></textarea>
      </div>

      <div class="alan">
        <label for="etiket">Etiketler</label>
        <div class="etiket-kutu">
          @for (e of etiketler(); track e) {
            <button type="button" class="etiket secili" (click)="etiketCikar(e)" [attr.aria-label]="e + ' etiketini kaldır'">#{{ e }} <uf-icon name="x" [size]="13" /></button>
          }
          @if (etiketler().length < 5) {
            <input
              id="etiket"
              name="etiket"
              class="etiket-girdi"
              autocomplete="off"
              [ngModel]="etiketGirdi()"
              (ngModelChange)="etiketYaz($event)"
              (keydown.enter)="$event.preventDefault(); etiketEkle(etiketGirdi())"
              (keydown.comma)="$event.preventDefault(); etiketEkle(etiketGirdi())"
            />
          }
        </div>
        @if (oneriler().length) {
          <div class="etiketler">
            @for (o of oneriler(); track o.ad) {
              <button type="button" class="etiket" (click)="etiketEkle(o.ad)">#{{ o.ad }}</button>
            }
          </div>
        }
      </div>

      @if (benzerler().length) {
        <div class="uyari" role="status">
          <uf-icon name="info" [size]="20" />
          <div>
            <strong>Bu etiketlerle süreçte olan gönderiler var.</strong>
            <p>Aynı konuysa yeni gönderi yerine mevcut olana destek verebilirsiniz.</p>
            @for (b of benzerler(); track b.kod) {
              <a [routerLink]="['/gonderi', b.kod]" class="benzer">{{ b.baslik }} · {{ b.destekSayisi }} destek</a>
            }
          </div>
        </div>
      }

      <div class="card secenekler">
        <div class="satir">
          <label for="grup">Grup</label>
          <select id="grup" name="grup" class="select grup-sec" [ngModel]="grupId()" (ngModelChange)="grupId.set(+$event)">
            @for (g of gruplar(); track g.id) {
              <option [value]="g.id">{{ g.ad }}</option>
            }
          </select>
        </div>
        <div class="satir">
          <span id="anonim-etiket">Anonim gönder</span>
          <button type="button" class="toggle" [class.acik]="anonim()" role="switch" [attr.aria-checked]="anonim()" aria-labelledby="anonim-etiket" (click)="anonim.set(!anonim())"></button>
        </div>
      </div>

      @if (hata()) {
        <p class="hata" role="alert">{{ hata() }}</p>
      }
      <div class="butonlar">
        <a class="btn btn-sade" routerLink="/ana-sayfa">Vazgeç</a>
        <button type="submit" class="btn btn-primary paylas" [disabled]="!gecerli() || bekliyor()">Paylaş</button>
      </div>
    </form>
  `,
  styles: `
    .turler { border: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
    legend { font-size: 14.5px; font-weight: 650; margin-bottom: 8px; padding: 0; }
    .tur { min-height: 72px; border-radius: 12px; border: 1.5px solid var(--uf-border); background: #fff; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; padding: 8px 4px; }
    .tur.secili { border: 2px solid var(--uf-primary); background: var(--uf-primary-soft); color: var(--uf-primary); }
    .tur-ad { font-size: 15.5px; font-weight: 700; }
    .tur-alt { font-size: 12.5px; opacity: .85; }
    .etiket-kutu { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; min-height: 48px; border: 1px solid var(--uf-border-strong); border-radius: var(--radius-sm); background: #fff; padding: 8px 10px; }
    .etiket-kutu:focus-within { border-color: var(--uf-primary); box-shadow: 0 0 0 3px rgba(30, 78, 140, .12); }
    .etiket-girdi { flex: 1; min-width: 120px; border: none; outline: none; height: 30px; font-size: 15px; }
    .etiket uf-icon { margin-left: 2px; }
    .benzer { display: block; margin-top: 6px; font-weight: 650; }
    .uyari p { margin: 2px 0 0; }
    .secenekler { padding: 0 16px; }
    .satir { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 56px; font-size: 15px; }
    .satir + .satir { border-top: 1px solid var(--uf-border); }
    .grup-sec { max-width: 360px; height: 42px; }
    .butonlar { display: flex; justify-content: flex-end; gap: 10px; }
    .paylas { padding: 0 34px; }
  `,
})
export class YeniGonderi {
  /** /yeni-gonderi?grupId=… ile gelinirse o grup seçili olur */
  readonly grupIdParam = input<string | undefined>(undefined, { alias: 'grupId' });

  private readonly api = inject(Api);
  private readonly router = inject(Router);

  protected readonly turler: { kod: GonderiTuru; ad: string; alt: string }[] = [
    { kod: 'soru', ad: 'Soru', alt: 'Bilgi almak' },
    { kod: 'oneri', ad: 'Öneri', alt: 'Fikir vermek' },
    { kod: 'sikayet', ad: 'Şikâyet', alt: 'Sorun bildirmek' },
  ];

  protected readonly tur = signal<GonderiTuru>('sikayet');
  protected readonly anonim = signal(false);
  protected readonly gruplar = signal<Grup[]>([]);
  protected readonly grupId = signal<number>(0);
  protected readonly etiketler = signal<string[]>([]);
  protected readonly etiketGirdi = signal('');
  protected readonly oneriler = signal<{ ad: string; sayi: number }[]>([]);
  protected readonly benzerler = signal<GonderiOzet[]>([]);
  protected readonly hata = signal<string | null>(null);
  protected readonly bekliyor = signal(false);
  protected baslik = '';
  protected icerik = '';

  protected readonly gecerli = computed(() => this.grupId() > 0);

  constructor() {
    this.api.get<{ uye: Grup[] }>('/gruplar').then((g) => {
      this.gruplar.set(g.uye);
      const istenen = Number(this.grupIdParam());
      this.grupId.set(g.uye.some((x) => x.id === istenen) ? istenen : (g.uye[0]?.id ?? 0));
    });
    this.oneriGetir('');
  }

  private zamanlayici?: ReturnType<typeof setTimeout>;

  protected etiketYaz(deger: string) {
    this.etiketGirdi.set(deger);
    clearTimeout(this.zamanlayici);
    this.zamanlayici = setTimeout(() => this.oneriGetir(deger), 200);
  }

  private async oneriGetir(q: string) {
    const liste = await this.api.get<{ ad: string; sayi: number }[]>('/etiketler', { q: q.replace(/^#/, '') }).catch(() => []);
    this.oneriler.set(liste.filter((o) => !this.etiketler().includes(o.ad)).slice(0, 6));
  }

  protected etiketEkle(ham: string) {
    const e = ham
      .trim()
      .replace(/^#+/, '')
      .toLocaleLowerCase('tr')
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9çğıöşü-]/g, '')
      .slice(0, 40);
    if (e.length >= 2 && !this.etiketler().includes(e) && this.etiketler().length < 5) {
      this.etiketler.update((l) => [...l, e]);
      this.benzerGetir();
    }
    this.etiketGirdi.set('');
    this.oneriGetir('');
  }

  protected etiketCikar(e: string) {
    this.etiketler.update((l) => l.filter((x) => x !== e));
    this.benzerGetir();
    this.oneriGetir('');
  }

  private async benzerGetir() {
    if (!this.etiketler().length) {
      this.benzerler.set([]);
      return;
    }
    const l = await this.api.get<GonderiOzet[]>('/gonderiler/benzer', { etiketler: this.etiketler().join(',') }).catch(() => []);
    this.benzerler.set(l);
  }

  protected async paylas() {
    this.hata.set(null);
    if (this.etiketGirdi().trim()) this.etiketEkle(this.etiketGirdi());
    if (this.baslik.trim().length < 5) {
      this.hata.set('Başlık en az 5 karakter olmalı.');
      return;
    }
    this.bekliyor.set(true);
    try {
      const { kod } = await this.api.post<{ kod: string }>('/gonderiler', {
        tur: this.tur(),
        baslik: this.baslik,
        icerik: this.icerik,
        grupId: this.grupId(),
        anonim: this.anonim(),
        etiketler: this.etiketler(),
      });
      this.router.navigate(['/gonderi', kod]);
    } catch (e) {
      this.hata.set(hataMesaji(e));
    } finally {
      this.bekliyor.set(false);
    }
  }
}
