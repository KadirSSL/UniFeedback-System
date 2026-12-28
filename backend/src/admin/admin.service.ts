import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { DataSource } from 'typeorm';
import { universiteMailiMi } from '../auth/auth.service';

/** Her görev için uygun aday türü */
const ADAY_KURALI: Record<string, { tip: string; kapsam: 'bolum' | 'birim' | 'universite' }> = {
  bolum_baskani: { tip: 'akademisyen', kapsam: 'bolum' },
  kalite_elcisi: { tip: 'ogrenci', kapsam: 'bolum' },
  bolum_sekreteri: { tip: 'idari_personel', kapsam: 'bolum' },
  birim_temsilcisi: { tip: 'akademisyen', kapsam: 'birim' },
  birim_sekreteri: { tip: 'idari_personel', kapsam: 'birim' },
  rektorluk: { tip: 'akademisyen', kapsam: 'universite' },
  veri_giris_personeli: { tip: 'idari_personel', kapsam: 'birim' },
};

@Injectable()
export class AdminService {
  constructor(private readonly db: DataSource) {}

  /** Tüm görevler ve kimin atandığı. Boş görevler de listelenir. */
  async atamalar(q = '', sadeceBos = false) {
    const satirlar = await this.db.query(
      `WITH pozisyon AS (
         SELECT r.id AS rol_id, r.kod, r.ad AS rol_adi, NULL::int AS birim_id, b.id AS bolum_id, b.ad AS kapsam, 1 AS sira,
                CASE r.kod WHEN 'bolum_baskani' THEN 1 WHEN 'kalite_elcisi' THEN 2 ELSE 3 END AS rol_sira
           FROM bolumler b CROSS JOIN roller r WHERE r.kod IN ('bolum_baskani', 'kalite_elcisi', 'bolum_sekreteri')
         UNION ALL
         SELECT r.id, r.kod, r.ad, bi.id, NULL, bi.ad, 2, CASE r.kod WHEN 'birim_temsilcisi' THEN 1 ELSE 2 END
           FROM birimler bi CROSS JOIN roller r WHERE bi.tur <> 'idari' AND r.kod IN ('birim_temsilcisi', 'birim_sekreteri')
         UNION ALL
         SELECT r.id, r.kod, r.ad, ra.birim_id, NULL, COALESCE(bi.ad, 'Üniversite geneli'), 3, 1
           FROM rol_atamalari ra JOIN roller r ON r.id = ra.rol_id LEFT JOIN birimler bi ON bi.id = ra.birim_id
          WHERE r.kod = 'veri_giris_personeli' AND (ra.bitis IS NULL OR ra.bitis >= current_date)
         UNION ALL
         SELECT r.id, r.kod, r.ad, NULL, NULL, 'Üniversite geneli', 4, 1 FROM roller r WHERE r.kod = 'rektorluk'
       )
       SELECT p.kod AS "rolKod", p.rol_adi AS "rolAdi", p.birim_id AS "birimId", p.bolum_id AS "bolumId", p.kapsam,
              a.id::int AS "atamaId", k.id AS "kisiId", concat_ws(' ', k.unvan, k.ad, k.soyad) AS kisi
         FROM pozisyon p
         LEFT JOIN LATERAL (
           SELECT ra.* FROM rol_atamalari ra
            WHERE ra.rol_id = p.rol_id AND ra.grup_id IS NULL
              AND ra.birim_id IS NOT DISTINCT FROM p.birim_id AND ra.bolum_id IS NOT DISTINCT FROM p.bolum_id
              AND (ra.bitis IS NULL OR ra.bitis >= current_date)
            ORDER BY ra.baslangic DESC LIMIT 1) a ON true
         LEFT JOIN kullanicilar k ON k.id = a.kullanici_id
        ORDER BY p.sira, p.kapsam, p.rol_sira`,
    );
    const ara = q.trim().toLocaleLowerCase('tr');
    const filtreli = satirlar.filter(
      (s: any) =>
        (!sadeceBos || !s.kisiId) &&
        (!ara || [s.rolAdi, s.kapsam, s.kisi].some((x: string | null) => x?.toLocaleLowerCase('tr').includes(ara))),
    );
    const bos = satirlar.filter((s: any) => !s.kisiId).length;
    return { bos, kayitlar: filtreli };
  }

  /** Bir görev için seçilebilecek kişiler */
  async adaylar(rolKod: string, birimId?: number, bolumId?: number) {
    const kural = ADAY_KURALI[rolKod];
    if (!kural) throw new BadRequestException('Bilinmeyen görev.');
    const params: unknown[] = [kural.tip];
    let kosul = '';
    // İdari personel (sekreter, veri giriş) her birimden seçilebilir
    if (kural.tip === 'idari_personel') {
      // ek filtre yok
    } else if (kural.kapsam === 'bolum') {
      params.push(bolumId);
      kosul = `AND COALESCE(k.bolum_id, p.bolum_id) = $2`;
    } else if (kural.kapsam === 'birim' && kural.tip === 'akademisyen') {
      params.push(birimId);
      kosul = `AND bo.birim_id = $2`;
    }
    return this.db.query(
      `SELECT k.id, concat_ws(' ', k.unvan, k.ad, k.soyad) AS ad, k.email, k.ogrenci_no AS "ogrenciNo"
         FROM kullanicilar k
         LEFT JOIN programlar p ON p.id = k.program_id
         LEFT JOIN bolumler bo ON bo.id = COALESCE(k.bolum_id, p.bolum_id)
        WHERE k.aktif AND k.tip = $1 ${kosul}
        ORDER BY k.ad, k.soyad LIMIT 200`,
      params,
    );
  }

  async ata(atayanId: string, v: { rolKod: string; birimId?: number | null; bolumId?: number | null; kullaniciId: string }) {
    const kural = ADAY_KURALI[v?.rolKod];
    if (!kural) throw new BadRequestException('Bilinmeyen görev.');
    const adaylar = await this.adaylar(v.rolKod, v.birimId ?? undefined, v.bolumId ?? undefined);
    if (!adaylar.some((a: { id: string }) => a.id === v.kullaniciId)) {
      throw new BadRequestException('Seçilen kişi bu göreve atanamaz.');
    }
    const birimId = kural.kapsam === 'birim' ? (v.birimId ?? null) : null;
    const bolumId = kural.kapsam === 'bolum' ? (v.bolumId ?? null) : null;
    await this.db.transaction(async (em) => {
      // Aynı görevdeki önceki kişinin görevi dün itibarıyla sona erer
      await em.query(
        `UPDATE rol_atamalari ra SET bitis = current_date - 1
          FROM roller r WHERE r.id = ra.rol_id AND r.kod = $1 AND ra.grup_id IS NULL
            AND ra.birim_id IS NOT DISTINCT FROM $2::int AND ra.bolum_id IS NOT DISTINCT FROM $3::int
            AND (ra.bitis IS NULL OR ra.bitis >= current_date)`,
        [v.rolKod, birimId, bolumId],
      );
      await em.query(
        `INSERT INTO rol_atamalari (kullanici_id, rol_id, birim_id, bolum_id, atayan_id, baslangic)
         SELECT $1, r.id, $3, $4, $5, current_date FROM roller r WHERE r.kod = $2`,
        [v.kullaniciId, v.rolKod, birimId, bolumId, atayanId],
      );
      const [r] = await em.query('SELECT ad FROM roller WHERE kod = $1', [v.rolKod]);
      await em.query('INSERT INTO bildirimler (kullanici_id, metin) VALUES ($1, $2)', [v.kullaniciId, `${r.ad} görevine atandınız.`]);
    });
    return { tamam: true };
  }

  async gorevdenAl(atamaId: number) {
    const [var_] = await this.db.query('SELECT 1 FROM rol_atamalari WHERE id = $1 AND (bitis IS NULL OR bitis >= current_date)', [atamaId]);
    if (!var_) throw new NotFoundException('Atama bulunamadı.');
    await this.db.query('UPDATE rol_atamalari SET bitis = current_date - 1 WHERE id = $1', [atamaId]);
    return { tamam: true };
  }

  /** Form seçimleri için akademik yapı */
  async yapi() {
    const [birimler, bolumler, programlar, siniflar] = await Promise.all([
      this.db.query(`SELECT id, ad, kisa_ad AS "kisaAd", tur FROM birimler ORDER BY id`),
      this.db.query(`SELECT id, ad, kisa_ad AS "kisaAd", birim_id AS "birimId" FROM bolumler ORDER BY ad`),
      this.db.query(`SELECT id, ad, derece, ikinci_ogretim AS "ikinciOgretim", bolum_id AS "bolumId" FROM programlar ORDER BY ad`),
      this.db.query(`SELECT id, ad, program_id AS "programId" FROM gruplar WHERE tur = 'sinif' ORDER BY ad`),
    ]);
    return { birimler, bolumler, programlar, siniflar };
  }

  async gruplar(tur?: string) {
    return this.db.query(
      `SELECT g.id, g.tur, g.ad, g.akademik_yil AS "akademikYil", g.acik,
              (SELECT count(*)::int FROM grup_uyeleri u WHERE u.grup_id = g.id) AS "uyeSayisi",
              bo.kisa_ad AS bolum
         FROM gruplar g LEFT JOIN bolumler bo ON bo.id = g.bolum_id
        WHERE ($1::grup_turu IS NULL OR g.tur = $1::grup_turu)
        ORDER BY CASE g.tur WHEN 'universite' THEN 0 WHEN 'birim' THEN 1 WHEN 'bolum' THEN 2 WHEN 'program' THEN 3 WHEN 'sinif' THEN 4 ELSE 5 END, g.ad`,
      [tur || null],
    );
  }

  async sinifEkle(v: { programId: number; duzey: number; sube: string; akademikYil?: string }) {
    const duzey = Number(v?.duzey);
    const sube = String(v?.sube ?? '').trim().toUpperCase();
    if (!(duzey >= 1 && duzey <= 6) || !/^[A-ZÇĞİÖŞÜ]{1,2}$/.test(sube)) throw new BadRequestException('Sınıf düzeyi 1–6, şube A, B… olmalı.');
    const [p] = await this.db.query(
      `SELECT p.id, p.bolum_id, bo.birim_id, bo.kisa_ad FROM programlar p JOIN bolumler bo ON bo.id = p.bolum_id WHERE p.id = $1`,
      [v.programId],
    );
    if (!p) throw new BadRequestException('Program bulunamadı.');
    const ad = `${p.kisa_ad} ${duzey}-${sube} Sınıfı`;
    const [var_] = await this.db.query(`SELECT 1 FROM gruplar WHERE tur = 'sinif' AND program_id = $1 AND sinif_duzeyi = $2 AND sube = $3`, [p.id, duzey, sube]);
    if (var_) throw new BadRequestException('Bu sınıf zaten var.');
    const [g] = await this.db.query(
      `INSERT INTO gruplar (tur, ad, birim_id, bolum_id, program_id, sinif_duzeyi, sube, akademik_yil)
       VALUES ('sinif', $1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [ad, p.birim_id, p.bolum_id, p.id, duzey, sube, v.akademikYil || '2026-2027'],
    );
    return { id: g.id, ad };
  }

  async kullanicilar(q = '', tip = '', offset = 0, limit = 50) {
    const ara = `%${q.trim().toLocaleLowerCase('tr')}%`;
    const kayitlar = await this.db.query(
      `SELECT k.id, concat_ws(' ', k.unvan, k.ad, k.soyad) AS ad, k.email, k.tip, k.ogrenci_no AS "ogrenciNo", k.aktif,
              COALESCE(bo.kisa_ad, '') AS bolum,
              (SELECT g.ad FROM grup_uyeleri gu JOIN gruplar g ON g.id = gu.grup_id WHERE gu.kullanici_id = k.id AND g.tur = 'sinif' LIMIT 1) AS sinif,
              COALESCE((SELECT array_agg(DISTINCT r.ad) FROM rol_atamalari ra JOIN roller r ON r.id = ra.rol_id
                         WHERE ra.kullanici_id = k.id AND (ra.bitis IS NULL OR ra.bitis >= current_date)
                           AND r.kod NOT IN ('ogrenci', 'akademisyen')), '{}') AS gorevler
         FROM kullanicilar k
         LEFT JOIN programlar p ON p.id = k.program_id
         LEFT JOIN bolumler bo ON bo.id = COALESCE(k.bolum_id, p.bolum_id)
        WHERE (lower(k.ad || ' ' || k.soyad || ' ' || k.email || ' ' || COALESCE(k.ogrenci_no, '')) LIKE $1)
          AND ($2 = '' OR k.tip::text = $2)
        ORDER BY k.tip, k.ad, k.soyad LIMIT $3 OFFSET $4`,
      [ara, tip, limit, offset],
    );
    const [{ toplam }] = await this.db.query(
      `SELECT count(*)::int AS toplam FROM kullanicilar k
        WHERE (lower(k.ad || ' ' || k.soyad || ' ' || k.email || ' ' || COALESCE(k.ogrenci_no, '')) LIKE $1)
          AND ($2 = '' OR k.tip::text = $2)`,
      [ara, tip],
    );
    return { toplam, kayitlar };
  }

  /** Yeni kullanıcı: grup üyelikleri ve temel rolü otomatik verilir */
  async kullaniciEkle(v: {
    tip: string; ad: string; soyad: string; email: string; sifre: string;
    unvan?: string; ogrenciNo?: string; programId?: number; bolumId?: number; sinifId?: number;
  }) {
    if (!['ogrenci', 'akademisyen', 'idari_personel'].includes(v?.tip)) throw new BadRequestException('Geçersiz kullanıcı tipi.');
    if (!v.ad?.trim() || !v.soyad?.trim()) throw new BadRequestException('Ad ve soyad zorunludur.');
    const email = (v.email ?? '').trim().toLowerCase();
    if (!universiteMailiMi(email)) throw new BadRequestException('E-posta bingol.edu.tr uzantılı olmalı.');
    if (!v.sifre || v.sifre.length < 8) throw new BadRequestException('Başlangıç şifresi en az 8 karakter olmalı.');
    if (v.tip === 'ogrenci' && (!v.programId || !v.sinifId || !v.ogrenciNo)) throw new BadRequestException('Öğrenci için program, sınıf ve öğrenci numarası zorunludur.');
    const [var_] = await this.db.query('SELECT 1 FROM kullanicilar WHERE lower(email) = $1 OR (ogrenci_no IS NOT NULL AND ogrenci_no = $2)', [email, v.ogrenciNo ?? null]);
    if (var_) throw new BadRequestException('Bu e-posta veya öğrenci numarası zaten kayıtlı.');
    const hash = await bcrypt.hash(v.sifre, 10);
    return this.db.transaction(async (em) => {
      const [k] = await em.query(
        `INSERT INTO kullanicilar (email, sifre_hash, ad, soyad, tip, unvan, ogrenci_no, program_id, bolum_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
        [email, hash, v.ad.trim(), v.soyad.trim(), v.tip, v.unvan?.trim() || null, v.ogrenciNo?.trim() || null,
         v.tip === 'ogrenci' ? v.programId : null, v.tip === 'ogrenci' ? null : v.bolumId || null],
      );
      // Grup üyelikleri: üniversite, birim, bölüm, program, sınıf
      await em.query(
        `INSERT INTO grup_uyeleri (grup_id, kullanici_id)
         SELECT g.id, $1 FROM gruplar g
          WHERE g.tur = 'universite'
             OR (g.tur = 'bolum' AND g.bolum_id = COALESCE($2::int, (SELECT bolum_id FROM programlar WHERE id = $3::int)))
             OR (g.tur = 'birim' AND g.birim_id = (SELECT birim_id FROM bolumler WHERE id = COALESCE($2::int, (SELECT bolum_id FROM programlar WHERE id = $3::int))))
             OR (g.tur = 'program' AND g.program_id = $3::int)
             OR (g.id = $4::int AND g.tur = 'sinif')
         ON CONFLICT DO NOTHING`,
        [k.id, v.tip === 'ogrenci' ? null : v.bolumId || null, v.tip === 'ogrenci' ? v.programId : null, v.sinifId ?? null],
      );
      if (v.tip === 'ogrenci') {
        await em.query(`INSERT INTO rol_atamalari (kullanici_id, rol_id, grup_id, baslangic) SELECT $1, id, $2, current_date FROM roller WHERE kod = 'ogrenci'`, [k.id, v.sinifId]);
      } else if (v.tip === 'akademisyen' && v.bolumId) {
        await em.query(`INSERT INTO rol_atamalari (kullanici_id, rol_id, bolum_id, baslangic) SELECT $1, id, $2, current_date FROM roller WHERE kod = 'akademisyen'`, [k.id, v.bolumId]);
      }
      return { id: k.id };
    });
  }
}
