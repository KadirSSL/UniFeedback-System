import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';

const GRUP_SECIMI = `
  g.id, g.tur, g.ad, g.acik,
  (SELECT count(*)::int FROM grup_uyeleri u WHERE u.grup_id = g.id) AS "uyeSayisi",
  (SELECT count(*)::int FROM gonderiler x WHERE x.grup_id = g.id AND x.olusturma > now() - interval '3 days') AS "yeniGonderi",
  EXISTS (SELECT 1 FROM grup_uyeleri u WHERE u.grup_id = g.id AND u.kullanici_id = $1) AS uye`;

const TUR_SIRASI = `CASE g.tur WHEN 'sinif' THEN 1 WHEN 'program' THEN 2 WHEN 'bolum' THEN 3 WHEN 'birim' THEN 4 WHEN 'universite' THEN 5 ELSE 6 END`;

@Injectable()
export class GruplarService {
  constructor(private readonly db: DataSource) {}

  /** Üye olunan gruplar + katılınabilecek açık topluluklar */
  async liste(kullaniciId: string) {
    const uye = await this.db.query(
      `SELECT ${GRUP_SECIMI} FROM gruplar g
        WHERE g.id IN (SELECT grup_id FROM grup_uyeleri WHERE kullanici_id = $1)
        ORDER BY ${TUR_SIRASI}, g.ad`,
      [kullaniciId],
    );
    const topluluklar = await this.db.query(
      `SELECT ${GRUP_SECIMI} FROM gruplar g
        WHERE g.tur = 'topluluk' AND g.acik
          AND g.id NOT IN (SELECT grup_id FROM grup_uyeleri WHERE kullanici_id = $1)
        ORDER BY g.ad`,
      [kullaniciId],
    );
    return { uye, topluluklar };
  }

  async detay(kullaniciId: string, id: number) {
    const [g] = await this.db.query(`SELECT ${GRUP_SECIMI}, g.bolum_id AS "bolumId" FROM gruplar g WHERE g.id = $2`, [kullaniciId, id]);
    if (!g) throw new NotFoundException('Grup bulunamadı.');
    if (!g.uye && g.tur !== 'topluluk') throw new ForbiddenException('Bu grubun üyesi değilsiniz.');
    const [ke] = g.bolumId
      ? await this.db.query(
          `SELECT concat(k.ad, ' ', k.soyad) AS ad FROM rol_atamalari ra
             JOIN roller r ON r.id = ra.rol_id JOIN kullanicilar k ON k.id = ra.kullanici_id
            WHERE r.kod = 'kalite_elcisi' AND ra.bolum_id = $1 AND (ra.bitis IS NULL OR ra.bitis >= current_date) LIMIT 1`,
          [g.bolumId],
        )
      : [];
    const etiketler = await this.db.query(
      `SELECT e.ad, count(*)::int AS sayi FROM gonderiler x
         JOIN gonderi_etiketleri ge ON ge.gonderi_id = x.id JOIN etiketler e ON e.id = ge.etiket_id
        WHERE x.grup_id = $1 GROUP BY e.ad ORDER BY sayi DESC, e.ad LIMIT 8`,
      [id],
    );
    return { ...g, kaliteElcisi: ke?.ad ?? null, etiketler };
  }

  async uyelik(kullaniciId: string, id: number, katil: boolean) {
    const [g] = await this.db.query('SELECT tur, acik FROM gruplar WHERE id = $1', [id]);
    if (!g) throw new NotFoundException('Grup bulunamadı.');
    if (g.tur !== 'topluluk') throw new BadRequestException('Sınıf, program, bölüm ve birim üyelikleri otomatik yönetilir.');
    if (katil) {
      if (!g.acik) throw new ForbiddenException('Bu topluluk kapalı.');
      await this.db.query('INSERT INTO grup_uyeleri (grup_id, kullanici_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [id, kullaniciId]);
    } else {
      await this.db.query('DELETE FROM grup_uyeleri WHERE grup_id = $1 AND kullanici_id = $2', [id, kullaniciId]);
    }
    return { uye: katil };
  }
}
