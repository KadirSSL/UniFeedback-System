import { Body, Controller, Get, Post, Query, Res, ServiceUnavailableException } from '@nestjs/common';
import type { Response } from 'express';
import { DataSource } from 'typeorm';
import { Acik, Kullanici, OturumBilgisi } from '../ortak/kararlar';
import { AuthService, universiteMailiMi } from './auth.service';
import { MicrosoftService } from './microsoft.service';

@Controller()
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly ms: MicrosoftService,
    private readonly db: DataSource,
  ) {}

  @Acik()
  @Post('auth/giris')
  giris(@Body() govde: { email: string; sifre: string }) {
    return this.auth.girisYap(govde?.email, govde?.sifre);
  }

  /** Arayüz, Outlook butonunun etkin olup olmadığını buradan öğrenir */
  @Acik()
  @Get('auth/yapilandirma')
  yapilandirma() {
    return { microsoft: this.ms.yapilandirildi };
  }

  @Acik()
  @Get('auth/microsoft')
  microsoft(@Res() res: Response) {
    if (!this.ms.yapilandirildi) throw new ServiceUnavailableException('Outlook ile giriş henüz etkin değil.');
    res.redirect(this.ms.girisAdresi());
  }

  @Acik()
  @Get('auth/microsoft/donus')
  async microsoftDonus(@Query('code') kod: string, @Query('state') durum: string, @Query('error') hata: string, @Res() res: Response) {
    const hedef = `${process.env.FRONTEND_URL ?? 'http://localhost:4200'}/giris`;
    const hataIle = (m: string) => res.redirect(`${hedef}#hata=${encodeURIComponent(m)}`);
    if (hata || !kod) return hataIle('Microsoft girişi iptal edildi.');
    try {
      const { email, oid } = await this.ms.kodDogrula(kod, durum);
      if (!universiteMailiMi(email)) return hataIle('Yalnızca üniversite hesabıyla giriş yapılabilir.');
      const [k] = await this.db.query('SELECT id, email FROM kullanicilar WHERE aktif AND lower(email) = $1', [email]);
      if (!k) return hataIle('Bu e-posta sistemde kayıtlı değil. Öğrenci işleri ile iletişime geçin.');
      await this.db.query(
        `INSERT INTO harici_hesaplar (kullanici_id, saglayici, saglayici_kimlik, email, son_giris)
         VALUES ($1, 'microsoft', $2, $3, now())
         ON CONFLICT (saglayici, saglayici_kimlik) DO UPDATE SET son_giris = now()`,
        [k.id, oid, email],
      );
      const { token } = await this.auth.oturumAc(k.id, k.email);
      return res.redirect(`${hedef}#token=${encodeURIComponent(token)}`);
    } catch (e) {
      return hataIle((e as Error).message);
    }
  }

  @Get('ben')
  ben(@Kullanici() k: OturumBilgisi) {
    return this.auth.ben(k.id);
  }
}
