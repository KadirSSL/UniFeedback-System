import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { DataSource } from 'typeorm';
import { YetkiService } from '../ortak/yetki.service';

export const UNIVERSITE_ALAN_ADI = 'bingol.edu.tr';

export function universiteMailiMi(email: string): boolean {
  const e = email.trim().toLowerCase();
  return e.endsWith('@' + UNIVERSITE_ALAN_ADI) || e.endsWith('.' + UNIVERSITE_ALAN_ADI);
}

@Injectable()
export class AuthService {
  constructor(
    private readonly db: DataSource,
    private readonly jwt: JwtService,
    private readonly yetki: YetkiService,
  ) {}

  /** E-posta (veya öğrenci numarası) + şifre ile giriş */
  async girisYap(girdi: string, sifre: string) {
    const temiz = (girdi ?? '').trim().toLowerCase();
    if (!temiz || !sifre) throw new BadRequestException('E-posta ve şifre zorunludur.');
    const numara = /^\d+$/.test(temiz);
    if (!numara && !universiteMailiMi(temiz)) {
      throw new BadRequestException('Yalnızca üniversite e-posta adresiyle giriş yapılabilir.');
    }
    const [k] = await this.db.query(
      `SELECT id, email, sifre_hash FROM kullanicilar
        WHERE aktif AND (lower(email) = $1 OR ogrenci_no = $1) LIMIT 1`,
      [temiz],
    );
    if (!k || !k.sifre_hash || !(await bcrypt.compare(sifre, k.sifre_hash))) {
      throw new UnauthorizedException('E-posta veya şifre hatalı.');
    }
    return this.oturumAc(k.id, k.email);
  }

  async oturumAc(id: string, email: string) {
    const token = await this.jwt.signAsync({ sub: id, email });
    return { token };
  }

  /** Oturum sahibinin profili ve rolleri */
  async ben(kullaniciId: string) {
    const [k] = await this.db.query(
      `SELECT k.id, k.email, k.ad, k.soyad, k.tip, k.unvan, k.ogrenci_no AS "ogrenciNo",
              p.ad AS "programAdi", p.ikinci_ogretim AS "ikinciOgretim", bo.ad AS "bolumAdi", bi.ad AS "birimAdi",
              (SELECT g.ad FROM grup_uyeleri gu JOIN gruplar g ON g.id = gu.grup_id
                WHERE gu.kullanici_id = k.id AND g.tur = 'sinif' LIMIT 1) AS "sinifAdi"
         FROM kullanicilar k
         LEFT JOIN programlar p ON p.id = k.program_id
         LEFT JOIN bolumler bo ON bo.id = COALESCE(k.bolum_id, p.bolum_id)
         LEFT JOIN birimler bi ON bi.id = bo.birim_id
        WHERE k.id = $1`,
      [kullaniciId],
    );
    if (!k) throw new UnauthorizedException('Kullanıcı bulunamadı.');
    const roller = await this.yetki.roller(kullaniciId);
    const yetkiler: { kod: string }[] = await this.db.query(
      `SELECT DISTINCT y.kod FROM rol_atamalari ra
         JOIN rol_yetkileri ry ON ry.rol_id = ra.rol_id JOIN yetkiler y ON y.id = ry.yetki_id
        WHERE ra.kullanici_id = $1 AND (ra.bitis IS NULL OR ra.bitis >= current_date)`,
      [kullaniciId],
    );
    return { kullanici: k, roller, yetkiler: yetkiler.map((y) => y.kod) };
  }
}
