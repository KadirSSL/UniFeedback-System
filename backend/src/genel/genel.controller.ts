import { Controller, Get, Post, Query } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { etiketTemizle } from '../gonderiler/gonderiler.service';
import { Kullanici, OturumBilgisi } from '../ortak/kararlar';

/** Etiket önerileri, bildirimler ve duyurular */
@Controller()
export class GenelController {
  constructor(private readonly db: DataSource) {}

  /** GET /api/etiketler?q=la → en çok kullanılan eşleşen etiketler */
  @Get('etiketler')
  etiketler(@Query('q') q = '') {
    const ara = etiketTemizle(q);
    return this.db.query(
      `SELECT e.ad, count(ge.gonderi_id)::int AS sayi FROM etiketler e
         LEFT JOIN gonderi_etiketleri ge ON ge.etiket_id = e.id
        WHERE e.ad LIKE $1 || '%'
        GROUP BY e.ad ORDER BY sayi DESC, e.ad LIMIT 8`,
      [ara],
    );
  }

  @Get('bildirimler')
  async bildirimler(@Kullanici() k: OturumBilgisi) {
    const kayitlar = await this.db.query(
      `SELECT b.id, b.metin, b.okundu, b.tarih, g.kod AS "gonderiKod"
         FROM bildirimler b LEFT JOIN gonderiler g ON g.id = b.gonderi_id
        WHERE b.kullanici_id = $1 ORDER BY b.tarih DESC LIMIT 50`,
      [k.id],
    );
    const okunmamis = kayitlar.filter((b: { okundu: boolean }) => !b.okundu).length;
    return { okunmamis, kayitlar };
  }

  @Post('bildirimler/okundu')
  async okundu(@Kullanici() k: OturumBilgisi) {
    await this.db.query('UPDATE bildirimler SET okundu = true WHERE kullanici_id = $1 AND NOT okundu', [k.id]);
    return { okunmamis: 0 };
  }

  /** GET /api/duyurular?limit=1 → üyesi olunan grupların duyuruları */
  @Get('duyurular')
  duyurular(@Kullanici() k: OturumBilgisi, @Query('limit') limit?: string) {
    return this.db.query(
      `SELECT d.id, d.baslik, d.icerik, d.tarih, r.ad AS "rolAdi", gr.ad AS "grupAdi"
         FROM duyurular d JOIN roller r ON r.id = d.rol_id JOIN gruplar gr ON gr.id = d.grup_id
        WHERE d.grup_id IN (SELECT grup_id FROM grup_uyeleri WHERE kullanici_id = $1)
        ORDER BY d.tarih DESC LIMIT $2`,
      [k.id, Math.min(20, Math.max(1, Number(limit) || 5))],
    );
  }
}
