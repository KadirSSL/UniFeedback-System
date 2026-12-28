import { Injectable, computed, inject, signal } from '@angular/core';
import { Api, ROL_ANAHTARI, TOKEN_ANAHTARI } from './api.service';
import { Profil, RolAtamasi } from './api-tipleri';
import { YETKILI_ROLLER } from './metinler';

/** Giriş yapan kullanıcı, rolleri ve seçili rol. İki uygulama da kullanır. */
@Injectable({ providedIn: 'root' })
export class Oturum {
  private readonly api = inject(Api);

  readonly profil = signal<Profil | null>(null);
  private readonly secilenRolId = signal<number | null>(Number(localStorage.getItem(ROL_ANAHTARI)) || null);

  readonly kullanici = computed(() => this.profil()?.kullanici ?? null);
  readonly roller = computed(() => this.profil()?.roller ?? []);

  /** Rol seçilmemişse en yetkili rol */
  readonly aktifRol = computed<RolAtamasi | null>(() => {
    const roller = this.roller();
    return roller.find((r) => r.atamaId === this.secilenRolId()) ?? roller[0] ?? null;
  });

  readonly yetkili = computed(() => YETKILI_ROLLER.includes(this.aktifRol()?.kod ?? ''));

  get tokenVar(): boolean {
    return !!localStorage.getItem(TOKEN_ANAHTARI);
  }

  async girisYap(email: string, sifre: string): Promise<void> {
    const { token } = await this.api.post<{ token: string }>('/auth/giris', { email, sifre });
    await this.tokenIleBasla(token);
  }

  async tokenIleBasla(token: string): Promise<void> {
    localStorage.setItem(TOKEN_ANAHTARI, token);
    localStorage.removeItem(ROL_ANAHTARI);
    this.secilenRolId.set(null);
    await this.yukle();
  }

  /** Sayfa yenilendiğinde profili tekrar yükler; token geçersizse oturumu kapatır */
  async yukle(): Promise<boolean> {
    if (!this.tokenVar) return false;
    try {
      this.profil.set(await this.api.get<Profil>('/ben'));
      const aktif = this.aktifRol();
      if (aktif) localStorage.setItem(ROL_ANAHTARI, String(aktif.atamaId));
      return true;
    } catch {
      this.cikis();
      return false;
    }
  }

  rolSec(atamaId: number): void {
    this.secilenRolId.set(atamaId);
    localStorage.setItem(ROL_ANAHTARI, String(atamaId));
  }

  yetkiVar(...kodlar: string[]): boolean {
    const y = this.profil()?.yetkiler ?? [];
    return kodlar.some((k) => y.includes(k));
  }

  cikis(): void {
    localStorage.removeItem(TOKEN_ANAHTARI);
    localStorage.removeItem(ROL_ANAHTARI);
    this.profil.set(null);
    this.secilenRolId.set(null);
  }
}
