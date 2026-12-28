import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import {
  GELEN_KUTUSU_KOSULU,
  GORUNURLUK_KOSULU,
  RolAtamasi,
  YANIT_KAPSAMLARI,
  YetkiService,
  ZINCIR,
} from '../ortak/yetki.service';

const TURLER = ['soru', 'oneri', 'sikayet'];
const DESTEK_ESIGI = 10;

export interface ListeFiltresi {
  grupId?: number;
  etiket?: string;
  tur?: string;
  benim?: boolean;
  offset: number;
  limit: number;
}

/** Liste kartları için ortak SELECT (parametre $1 = isteyen kullanıcı) */
const OZET_SECIMI = `
  g.id, g.kod, g.tur, g.baslik, left(g.icerik, 280) AS ozet, g.anonim, g.kademe, g.durum,
  g.olusturma, g.guncelleme, gr.id AS "grupId", gr.ad AS "grupAdi",
  CASE WHEN g.anonim AND g.yazar_id <> $1 THEN NULL ELSE concat(k.ad, ' ', k.soyad) END AS "yazarAdi",
  (g.yazar_id = $1) AS benim,
  (SELECT count(*)::int FROM gonderi_destekleri d WHERE d.gonderi_id = g.id) AS "destekSayisi",
  (SELECT count(*)::int FROM yorumlar y WHERE y.gonderi_id = g.id) AS "yorumSayisi",
  EXISTS (SELECT 1 FROM gonderi_destekleri d WHERE d.gonderi_id = g.id AND d.kullanici_id = $1) AS destekledim,
  COALESCE((SELECT array_agg(e.ad ORDER BY e.ad) FROM gonderi_etiketleri ge JOIN etiketler e ON e.id = ge.etiket_id
             WHERE ge.gonderi_id = g.id), '{}') AS etiketler`;

const OZET_KAYNAGI = `FROM gonderiler g JOIN gruplar gr ON gr.id = g.grup_id JOIN kullanicilar k ON k.id = g.yazar_id`;

/** "#Bilgi İşlem" → "bilgi-işlem" */
export function etiketTemizle(ham: string): string {
  return ham
    .trim()
    .replace(/^#+/, '')
    .toLocaleLowerCase('tr')
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9çğıöşü-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
}

@Injectable()
export class GonderilerService {
  constructor(private readonly db: DataSource, private readonly yetki: YetkiService) {}

  async liste(kullaniciId: string, f: ListeFiltresi) {
    const params: unknown[] = [kullaniciId];
    const kosul: string[] = [GORUNURLUK_KOSULU];
    if (f.grupId) {
      params.push(f.grupId);
      kosul.push(`g.grup_id = $${params.length}`);
    }
    if (f.etiket) {
      params.push(etiketTemizle(f.etiket));
      kosul.push(`EXISTS (SELECT 1 FROM gonderi_etiketleri ge JOIN etiketler e ON e.id = ge.etiket_id
                          WHERE ge.gonderi_id = g.id AND e.ad = $${params.length})`);
    }
    if (f.tur && TURLER.includes(f.tur)) {
      params.push(f.tur);
      kosul.push(`g.tur = $${params.length}`);
    }
    if (f.benim) kosul.push('g.yazar_id = $1');
    const where = 'WHERE ' + kosul.join(' AND ');
    const [{ toplam }] = await this.db.query(`SELECT count(*)::int AS toplam ${OZET_KAYNAGI} ${where}`, params);
    const kayitlar = await this.db.query(
      `SELECT ${OZET_SECIMI} ${OZET_KAYNAGI} ${where}
        ORDER BY ${f.benim ? 'g.guncelleme' : 'g.olusturma'} DESC
        LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, f.limit, f.offset],
    );
    return { toplam, offset: f.offset, limit: f.limit, kayitlar };
  }

  /** Aynı etiketleri taşıyan, hâlâ süreçte olan gönderiler (tekrarı önlemek için) */
  async benzer(kullaniciId: string, etiketler: string[]) {
    const temiz = etiketler.map(etiketTemizle).filter(Boolean).slice(0, 5);
    if (!temiz.length) return [];
    return this.db.query(
      `SELECT ${OZET_SECIMI} ${OZET_KAYNAGI}
        WHERE ${GORUNURLUK_KOSULU} AND g.durum IN ('acik','inceleniyor','iletildi')
          AND EXISTS (SELECT 1 FROM gonderi_etiketleri ge JOIN etiketler e ON e.id = ge.etiket_id
                       WHERE ge.gonderi_id = g.id AND e.ad = ANY($2))
        ORDER BY "destekSayisi" DESC, g.olusturma DESC LIMIT 3`,
      [kullaniciId, temiz],
    );
  }

  private async getir(kullaniciId: string, kod: string, em: EntityManager | DataSource = this.db) {
    const [g] = await em.query(
      `SELECT g.*, (g.yazar_id = $1) AS benim FROM gonderiler g WHERE g.kod = $2 AND ${GORUNURLUK_KOSULU}`,
      [kullaniciId, kod],
    );
    if (!g) throw new NotFoundException('Gönderi bulunamadı.');
    return g;
  }

  private async gelenKutusunda(kullaniciId: string, rol: RolAtamasi | null, gonderiId: number): Promise<boolean> {
    if (!rol) return false;
    const [s] = await this.db.query(`SELECT 1 FROM gonderiler g WHERE g.id = $3 AND ${GELEN_KUTUSU_KOSULU}`, [
      kullaniciId,
      rol.atamaId,
      gonderiId,
    ]);
    return !!s;
  }

  async detay(kullaniciId: string, kod: string, rol: RolAtamasi | null) {
    const g = await this.getir(kullaniciId, kod);
    const [ozet] = await this.db.query(`SELECT ${OZET_SECIMI}, g.icerik ${OZET_KAYNAGI} WHERE g.id = $2`, [kullaniciId, g.id]);
    const yorumlar = await this.db.query(
      `SELECT y.id, y.metin, y.tarih, CASE WHEN y.anonim THEN NULL ELSE concat(k.ad, ' ', k.soyad) END AS "yazarAdi"
         FROM yorumlar y JOIN kullanicilar k ON k.id = y.yazan_id WHERE y.gonderi_id = $1 ORDER BY y.tarih`,
      [g.id],
    );
    const yanitlar = await this.db.query(
      `SELECT y.id, y.metin, y.kapsam, y.tarih, r.ad AS "rolAdi", concat_ws(' ', k.unvan, k.ad, k.soyad) AS "yazanAdi"
         FROM yanitlar y JOIN roller r ON r.id = y.rol_id JOIN kullanicilar k ON k.id = y.yazan_id
        WHERE y.gonderi_id = $1 AND (y.kapsam <> 'kisiye_ozel' OR y.yazan_id = $2 OR $3)
        ORDER BY y.tarih`,
      [g.id, kullaniciId, g.benim],
    );
    const gecmis = await this.db.query(
      `SELECT s.olay, s.kademe, s.aciklama, s.tarih, r.ad AS "rolAdi"
         FROM surec_adimlari s LEFT JOIN roller r ON r.id = s.yapan_rol_id
        WHERE s.gonderi_id = $1 ORDER BY s.tarih, s.id`,
      [g.id],
    );
    const ekler = await this.db.query(`SELECT id, dosya_yolu AS "dosyaYolu", mime_turu AS "mimeTuru" FROM gonderi_ekleri WHERE gonderi_id = $1`, [g.id]);
    const takipte = !!(await this.db.query('SELECT 1 FROM gonderi_takipcileri WHERE gonderi_id = $1 AND kullanici_id = $2', [g.id, kullaniciId]))[0];

    let islem = null;
    if (await this.gelenKutusunda(kullaniciId, rol, g.id)) {
      const sonraki = await this.yetki.sonrakiKademe(g.kademe, g.bolum_id, g.birim_id);
      islem = {
        kapsamlar: YANIT_KAPSAMLARI[rol!.kod] ?? ['kisiye_ozel'],
        hedef: sonraki ? { kademe: sonraki.kademe, rol: sonraki.rol, kisi: sonraki.kisi.adSoyad } : null,
      };
    }
    return { ...ozet, takipte, yorumlar, yanitlar, gecmis, ekler, islem };
  }

  async olustur(
    kullaniciId: string,
    v: { tur: string; baslik?: string; icerik: string; grupId: number; anonim?: boolean; etiketler?: string[] },
  ) {
    if (!TURLER.includes(v?.tur)) throw new BadRequestException('Tür soru, öneri veya şikâyet olmalı.');
    const icerik = (v.icerik ?? '').trim();
    if (icerik.length < 10) throw new BadRequestException('Açıklama en az 10 karakter olmalı.');
    if (icerik.length > 4000) throw new BadRequestException('Açıklama en fazla 4000 karakter olabilir.');
    const baslik = (v.baslik?.trim() || icerik.split(/[.!?\n]/)[0]).slice(0, 150);
    const etiketler = [...new Set((v.etiketler ?? []).map(etiketTemizle).filter((e) => e.length >= 2))].slice(0, 5);

    const [uye] = await this.db.query('SELECT 1 FROM grup_uyeleri WHERE grup_id = $1 AND kullanici_id = $2', [v.grupId, kullaniciId]);
    if (!uye) throw new ForbiddenException('Yalnızca üyesi olduğunuz gruplarda paylaşım yapabilirsiniz.');
    const [yazar] = await this.db.query(
      `SELECT bo.id AS bolum_id, bo.birim_id FROM kullanicilar k
         LEFT JOIN programlar p ON p.id = k.program_id
         LEFT JOIN bolumler bo ON bo.id = COALESCE(k.bolum_id, p.bolum_id)
        WHERE k.id = $1`,
      [kullaniciId],
    );
    const ilk = await this.yetki.sonrakiKademe(1, yazar?.bolum_id ?? null, yazar?.birim_id ?? null, kullaniciId);

    return this.db.transaction(async (em) => {
      const [g] = await em.query(
        `INSERT INTO gonderiler (kod, yazar_id, grup_id, bolum_id, birim_id, tur, baslik, icerik, anonim, kademe, durum, atanan_id)
         VALUES ('T' || substr(md5(random()::text), 1, 10), $1, $2, $3, $4, $5, $6, $7, $8, $9, 'acik', $10)
         RETURNING id`,
        [kullaniciId, v.grupId, yazar?.bolum_id ?? null, yazar?.birim_id ?? null, v.tur, baslik, icerik, !!v.anonim, ilk?.kademe ?? ZINCIR[0].kademe, ilk?.kisi.id ?? null],
      );
      await em.query(`UPDATE gonderiler SET kod = 'UF-' || (1000 + id) WHERE id = $1`, [g.id]);
      const [{ kod }] = await em.query('SELECT kod FROM gonderiler WHERE id = $1', [g.id]);
      for (const ad of etiketler) {
        const [e] = await em.query(
          `INSERT INTO etiketler (ad) VALUES ($1) ON CONFLICT (ad) DO UPDATE SET ad = EXCLUDED.ad RETURNING id`,
          [ad],
        );
        await em.query('INSERT INTO gonderi_etiketleri (gonderi_id, etiket_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [g.id, e.id]);
      }
      await em.query('INSERT INTO gonderi_takipcileri (gonderi_id, kullanici_id) VALUES ($1, $2)', [g.id, kullaniciId]);
      await em.query(`INSERT INTO surec_adimlari (gonderi_id, olay, yapan_id, kademe) VALUES ($1, 'paylasildi', $2, 1)`, [g.id, kullaniciId]);
      if (ilk) {
        await em.query('INSERT INTO bildirimler (kullanici_id, gonderi_id, metin) VALUES ($1, $2, $3)', [
          ilk.kisi.id,
          g.id,
          `Yeni bir gönderi incelemenizi bekliyor: ${baslik}`,
        ]);
      }
      return { kod };
    });
  }

  async destekle(kullaniciId: string, kod: string, ekle: boolean) {
    const g = await this.getir(kullaniciId, kod);
    if (g.benim) throw new BadRequestException('Kendi gönderinize destek veremezsiniz.');
    if (ekle) {
      await this.db.query('INSERT INTO gonderi_destekleri (gonderi_id, kullanici_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [g.id, kullaniciId]);
      await this.db.query('INSERT INTO gonderi_takipcileri (gonderi_id, kullanici_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [g.id, kullaniciId]);
      const [{ sayi }] = await this.db.query('SELECT count(*)::int AS sayi FROM gonderi_destekleri WHERE gonderi_id = $1', [g.id]);
      if (sayi === DESTEK_ESIGI) {
        await this.db.query(
          `INSERT INTO surec_adimlari (gonderi_id, olay, kademe, aciklama)
           SELECT $1, 'destek_esigi', $2, $3 WHERE NOT EXISTS (SELECT 1 FROM surec_adimlari WHERE gonderi_id = $1 AND olay = 'destek_esigi')`,
          [g.id, g.kademe, `${DESTEK_ESIGI} destek eşiği aşıldı`],
        );
      }
    } else {
      await this.db.query('DELETE FROM gonderi_destekleri WHERE gonderi_id = $1 AND kullanici_id = $2', [g.id, kullaniciId]);
    }
    const [{ sayi }] = await this.db.query('SELECT count(*)::int AS sayi FROM gonderi_destekleri WHERE gonderi_id = $1', [g.id]);
    return { destekSayisi: sayi, destekledim: ekle };
  }

  async takip(kullaniciId: string, kod: string, ekle: boolean) {
    const g = await this.getir(kullaniciId, kod);
    if (ekle) await this.db.query('INSERT INTO gonderi_takipcileri (gonderi_id, kullanici_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [g.id, kullaniciId]);
    else await this.db.query('DELETE FROM gonderi_takipcileri WHERE gonderi_id = $1 AND kullanici_id = $2', [g.id, kullaniciId]);
    return { takipte: ekle };
  }

  async yorumYap(kullaniciId: string, kod: string, metin: string, anonim: boolean) {
    const g = await this.getir(kullaniciId, kod);
    const temiz = (metin ?? '').trim();
    if (temiz.length < 2 || temiz.length > 1000) throw new BadRequestException('Yorum 2–1000 karakter olmalı.');
    const [y] = await this.db.query('INSERT INTO yorumlar (gonderi_id, yazan_id, anonim, metin) VALUES ($1, $2, $3, $4) RETURNING id', [
      g.id,
      kullaniciId,
      !!anonim,
      temiz,
    ]);
    if (!g.benim) {
      await this.db.query('INSERT INTO bildirimler (kullanici_id, gonderi_id, metin) VALUES ($1, $2, $3)', [
        g.yazar_id,
        g.id,
        `Gönderinize yeni bir yorum yapıldı: ${g.baslik}`,
      ]);
    }
    return { id: y.id };
  }

  /** Yetkili gönderiyi ilk açtığında durum "inceleniyor" olur */
  async incele(kullaniciId: string, kod: string, rol: RolAtamasi | null) {
    const g = await this.getir(kullaniciId, kod);
    if (!(await this.gelenKutusunda(kullaniciId, rol, g.id))) return { durum: g.durum };
    if (g.durum !== 'inceleniyor') {
      await this.db.query(`UPDATE gonderiler SET durum = 'inceleniyor', guncelleme = now() WHERE id = $1`, [g.id]);
      await this.db.query(
        `INSERT INTO surec_adimlari (gonderi_id, olay, yapan_id, yapan_rol_id, kademe)
         SELECT $1, 'acildi', $2, ra.rol_id, $3 FROM rol_atamalari ra WHERE ra.id = $4`,
        [g.id, kullaniciId, g.kademe, rol!.atamaId],
      );
    }
    return { durum: 'inceleniyor' };
  }

  async ilet(kullaniciId: string, kod: string, rol: RolAtamasi | null, aciklama?: string) {
    const g = await this.getir(kullaniciId, kod);
    if (!(await this.gelenKutusunda(kullaniciId, rol, g.id))) throw new ForbiddenException('Bu gönderi sizin gelen kutunuzda değil.');
    const sonraki = await this.yetki.sonrakiKademe(g.kademe, g.bolum_id, g.birim_id);
    if (!sonraki) throw new BadRequestException('İletilebilecek bir üst kademe yok. Gönderiyi yanıtlayın.');
    const not = aciklama?.trim().slice(0, 1000) || null;
    await this.db.transaction(async (em) => {
      await em.query(`UPDATE gonderiler SET kademe = $2, durum = 'iletildi', atanan_id = $3, guncelleme = now() WHERE id = $1`, [
        g.id,
        sonraki.kademe,
        sonraki.kisi.id,
      ]);
      await em.query(
        `INSERT INTO surec_adimlari (gonderi_id, olay, yapan_id, yapan_rol_id, hedef_id, kademe, aciklama)
         SELECT $1, 'iletildi', $2, ra.rol_id, $3, $4, $5 FROM rol_atamalari ra WHERE ra.id = $6`,
        [g.id, kullaniciId, sonraki.kisi.id, sonraki.kademe, not, rol!.atamaId],
      );
      await em.query('INSERT INTO bildirimler (kullanici_id, gonderi_id, metin) VALUES ($1, $2, $3), ($4, $2, $5)', [
        sonraki.kisi.id,
        g.id,
        `Size yeni bir ileti yönlendirildi: ${g.baslik}`,
        g.yazar_id,
        `Gönderiniz bir üst kademeye iletildi: ${g.baslik}`,
      ]);
    });
    return { kademe: sonraki.kademe, durum: 'iletildi' };
  }

  async yanitla(kullaniciId: string, kod: string, rol: RolAtamasi | null, v: { metin: string; kapsam: string; cozuldu?: boolean }) {
    const g = await this.getir(kullaniciId, kod);
    if (!(await this.gelenKutusunda(kullaniciId, rol, g.id))) throw new ForbiddenException('Bu gönderi sizin gelen kutunuzda değil.');
    const izinli = YANIT_KAPSAMLARI[rol!.kod] ?? [];
    if (!izinli.includes(v?.kapsam)) throw new BadRequestException('Bu kapsamda yanıt verme yetkiniz yok.');
    const metin = (v.metin ?? '').trim();
    if (metin.length < 5 || metin.length > 4000) throw new BadRequestException('Yanıt 5–4000 karakter olmalı.');
    const durum = v.cozuldu ? 'cozuldu' : 'yanitlandi';
    await this.db.transaction(async (em) => {
      await em.query(
        `INSERT INTO yanitlar (gonderi_id, yazan_id, rol_id, kapsam, metin)
         SELECT $1, $2, ra.rol_id, $3, $4 FROM rol_atamalari ra WHERE ra.id = $5`,
        [g.id, kullaniciId, v.kapsam, metin, rol!.atamaId],
      );
      await em.query('UPDATE gonderiler SET durum = $2, guncelleme = now() WHERE id = $1', [g.id, durum]);
      await em.query(
        `INSERT INTO surec_adimlari (gonderi_id, olay, yapan_id, yapan_rol_id, kademe)
         SELECT $1, $2, $3, ra.rol_id, $4 FROM rol_atamalari ra WHERE ra.id = $5`,
        [g.id, durum, kullaniciId, g.kademe, rol!.atamaId],
      );
      await em.query('INSERT INTO bildirimler (kullanici_id, gonderi_id, metin) VALUES ($1, $2, $3)', [
        g.yazar_id,
        g.id,
        `Gönderiniz yanıtlandı: ${g.baslik}`,
      ]);
    });
    return { durum };
  }

  async gelenKutusu(kullaniciId: string, rol: RolAtamasi | null, sekme: string, offset: number, limit: number) {
    if (!rol || !ZINCIR.some((z) => z.rol === rol.kod)) throw new ForbiddenException('Gelen kutusu yalnızca yetkili rollerde açılır.');
    const kosul =
      sekme === 'tamamlanan'
        ? `EXISTS (SELECT 1 FROM surec_adimlari s JOIN rol_atamalari ra ON ra.rol_id = s.yapan_rol_id
                    WHERE s.gonderi_id = g.id AND s.yapan_id = $1 AND ra.id = $2 AND s.olay IN ('iletildi','yanitlandi','cozuldu'))`
        : GELEN_KUTUSU_KOSULU;
    const [{ toplam }] = await this.db.query(`SELECT count(*)::int AS toplam ${OZET_KAYNAGI} WHERE ${kosul}`, [kullaniciId, rol.atamaId]);
    const kayitlar = await this.db.query(
      `SELECT ${OZET_SECIMI} ${OZET_KAYNAGI} WHERE ${kosul}
        ORDER BY ${sekme === 'tamamlanan' ? 'g.guncelleme DESC' : '"destekSayisi" DESC, g.olusturma'}
        LIMIT $3 OFFSET $4`,
      [kullaniciId, rol.atamaId, limit, offset],
    );
    const [{ bekleyen }] = await this.db.query(`SELECT count(*)::int AS bekleyen FROM gonderiler g WHERE ${GELEN_KUTUSU_KOSULU}`, [
      kullaniciId,
      rol.atamaId,
    ]);
    return { toplam, bekleyen, offset, limit, kayitlar };
  }
}
