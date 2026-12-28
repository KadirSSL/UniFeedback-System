import { ForbiddenException, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

/**
 * İletim zinciri: bir gönderi bu sırayla yukarı çıkar.
 * Bir kademede atanmış kimse yoksa o kademe atlanır.
 */
export const ZINCIR = [
  { kademe: 2, rol: 'kalite_elcisi', kapsam: 'bolum' },
  { kademe: 4, rol: 'bolum_baskani', kapsam: 'bolum' },
  { kademe: 5, rol: 'birim_temsilcisi', kapsam: 'birim' },
  { kademe: 6, rol: 'rektorluk', kapsam: null },
] as const;

export type ZincirRolu = (typeof ZINCIR)[number]['rol'];

/** Her rolün yanıt verirken seçebileceği kapsamlar (kendi seviyesi ve altı) */
export const YANIT_KAPSAMLARI: Record<string, string[]> = {
  kalite_elcisi: ['kisiye_ozel', 'grup'],
  bolum_baskani: ['kisiye_ozel', 'grup', 'bolum'],
  birim_temsilcisi: ['kisiye_ozel', 'grup', 'bolum', 'birim'],
  rektorluk: ['kisiye_ozel', 'grup', 'bolum', 'birim', 'universite'],
};

export interface RolAtamasi {
  atamaId: number;
  kod: string;
  ad: string;
  kademe: number | null;
  birimId: number | null;
  bolumId: number | null;
  grupId: number | null;
  kapsamAdi: string;
}

/** Bir gönderinin aktif rolün gelen kutusunda olup olmadığını söyleyen SQL koşulu. $2 = rol ataması id'si */
export const GELEN_KUTUSU_KOSULU = `
  g.durum IN ('acik','inceleniyor','iletildi') AND EXISTS (
    SELECT 1 FROM rol_atamalari ra JOIN roller r ON r.id = ra.rol_id
    WHERE ra.id = $2 AND ra.kullanici_id = $1 AND (ra.bitis IS NULL OR ra.bitis >= current_date)
      AND r.kademe = g.kademe
      AND ( (r.kod IN ('kalite_elcisi','bolum_baskani') AND ra.bolum_id = g.bolum_id)
         OR (r.kod = 'birim_temsilcisi' AND ra.birim_id = g.birim_id)
         OR  r.kod = 'rektorluk' ))`;

/** Kullanıcının bir gönderiyi görebilmesi için SQL koşulu. $1 = kullanıcı id'si */
export const GORUNURLUK_KOSULU = `(
  g.yazar_id = $1
  OR g.grup_id IN (SELECT grup_id FROM grup_uyeleri WHERE kullanici_id = $1)
  OR EXISTS (
    SELECT 1 FROM rol_atamalari ra JOIN roller r ON r.id = ra.rol_id
    WHERE ra.kullanici_id = $1 AND (ra.bitis IS NULL OR ra.bitis >= current_date)
      AND ( (r.kod IN ('kalite_elcisi','bolum_baskani') AND ra.bolum_id = g.bolum_id)
         OR (r.kod = 'birim_temsilcisi' AND ra.birim_id = g.birim_id)
         OR  r.kod = 'rektorluk' )))`;

@Injectable()
export class YetkiService {
  constructor(private readonly db: DataSource) {}

  /** Kullanıcının süresi dolmamış tüm rol atamaları, yetkiden düşüğe */
  async roller(kullaniciId: string): Promise<RolAtamasi[]> {
    return this.db.query(
      `SELECT ra.id::int AS "atamaId", r.kod, r.ad, r.kademe, ra.birim_id AS "birimId", ra.bolum_id AS "bolumId",
              ra.grup_id AS "grupId", COALESCE(bi.ad, bo.ad, g.ad, 'Üniversite geneli') AS "kapsamAdi"
         FROM rol_atamalari ra
         JOIN roller r ON r.id = ra.rol_id
         LEFT JOIN birimler bi ON bi.id = ra.birim_id
         LEFT JOIN bolumler bo ON bo.id = ra.bolum_id
         LEFT JOIN gruplar g ON g.id = ra.grup_id
        WHERE ra.kullanici_id = $1 AND (ra.bitis IS NULL OR ra.bitis >= current_date)
        ORDER BY r.kademe DESC NULLS LAST, ra.id`,
      [kullaniciId],
    );
  }

  /** X-Aktif-Rol başlığındaki atama kullanıcıya mı ait? */
  async aktifRol(kullaniciId: string, atamaId: number | null): Promise<RolAtamasi | null> {
    if (!atamaId) return null;
    const roller = await this.roller(kullaniciId);
    const rol = roller.find((r) => r.atamaId === atamaId);
    if (!rol) throw new ForbiddenException('Seçilen rol size ait değil.');
    return rol;
  }

  /** Kullanıcının belirtilen yetkilerden birine sahip olduğunu doğrular */
  async yetkiGerekli(kullaniciId: string, ...yetkiler: string[]): Promise<void> {
    const [satir] = await this.db.query(
      `SELECT 1 FROM rol_atamalari ra
         JOIN rol_yetkileri ry ON ry.rol_id = ra.rol_id
         JOIN yetkiler y ON y.id = ry.yetki_id
        WHERE ra.kullanici_id = $1 AND (ra.bitis IS NULL OR ra.bitis >= current_date) AND y.kod = ANY($2)
        LIMIT 1`,
      [kullaniciId, yetkiler],
    );
    if (!satir) throw new ForbiddenException('Bu işlem için yetkiniz yok.');
  }

  /** Bir kademenin sorumlusu (gönderinin bölümü/birimi için) */
  async sorumlu(kademe: number, bolumId: number | null, birimId: number | null): Promise<{ id: string; adSoyad: string } | null> {
    const adim = ZINCIR.find((z) => z.kademe === kademe);
    if (!adim) return null;
    const kosul = adim.kapsam === 'bolum' ? 'AND ra.bolum_id = $2' : adim.kapsam === 'birim' ? 'AND ra.birim_id = $2' : '';
    const params: unknown[] = [adim.rol];
    if (adim.kapsam === 'bolum') params.push(bolumId);
    if (adim.kapsam === 'birim') params.push(birimId);
    const [k] = await this.db.query(
      `SELECT k.id, concat_ws(' ', k.unvan, k.ad, k.soyad) AS "adSoyad"
         FROM rol_atamalari ra JOIN roller r ON r.id = ra.rol_id JOIN kullanicilar k ON k.id = ra.kullanici_id
        WHERE r.kod = $1 AND (ra.bitis IS NULL OR ra.bitis >= current_date) ${kosul}
        ORDER BY ra.baslangic DESC LIMIT 1`,
      params,
    );
    return k ?? null;
  }

  /** Verilen kademeden sonra sorumlusu olan ilk kademe (boş kademeler atlanır) */
  async sonrakiKademe(mevcut: number, bolumId: number | null, birimId: number | null, haric?: string) {
    for (const adim of ZINCIR) {
      if (adim.kademe <= mevcut) continue;
      const kisi = await this.sorumlu(adim.kademe, bolumId, birimId);
      if (kisi && kisi.id !== haric) return { ...adim, kisi };
    }
    return null;
  }
}
