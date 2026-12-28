import { Body, Controller, Delete, Get, Param, Post, Query } from '@nestjs/common';
import { AktifRolId, Kullanici, OturumBilgisi } from '../ortak/kararlar';
import { YetkiService } from '../ortak/yetki.service';
import { GonderilerService } from './gonderiler.service';

function sayfa(offset?: string, limit?: string) {
  const o = Math.max(0, Number(offset) || 0);
  const l = Math.min(50, Math.max(1, Number(limit) || 20));
  return { offset: o, limit: l };
}

@Controller()
export class GonderilerController {
  constructor(private readonly svc: GonderilerService, private readonly yetki: YetkiService) {}

  /** GET /api/gonderiler?grupId=&etiket=&tur=&benim=1&offset=0&limit=20 */
  @Get('gonderiler')
  liste(
    @Kullanici() k: OturumBilgisi,
    @Query('grupId') grupId?: string,
    @Query('etiket') etiket?: string,
    @Query('tur') tur?: string,
    @Query('benim') benim?: string,
    @Query('offset') offset?: string,
    @Query('limit') limit?: string,
  ) {
    return this.svc.liste(k.id, { grupId: Number(grupId) || undefined, etiket, tur, benim: benim === '1', ...sayfa(offset, limit) });
  }

  /** GET /api/gonderiler/benzer?etiketler=lab,b-blok */
  @Get('gonderiler/benzer')
  benzer(@Kullanici() k: OturumBilgisi, @Query('etiketler') etiketler = '') {
    return this.svc.benzer(k.id, etiketler.split(','));
  }

  @Get('gonderiler/:kod')
  async detay(@Kullanici() k: OturumBilgisi, @Param('kod') kod: string, @AktifRolId() rolId: number | null) {
    return this.svc.detay(k.id, kod, await this.yetki.aktifRol(k.id, rolId));
  }

  @Post('gonderiler')
  olustur(@Kullanici() k: OturumBilgisi, @Body() govde: any) {
    return this.svc.olustur(k.id, govde);
  }

  @Post('gonderiler/:kod/destek')
  destekle(@Kullanici() k: OturumBilgisi, @Param('kod') kod: string) {
    return this.svc.destekle(k.id, kod, true);
  }

  @Delete('gonderiler/:kod/destek')
  destekGeriAl(@Kullanici() k: OturumBilgisi, @Param('kod') kod: string) {
    return this.svc.destekle(k.id, kod, false);
  }

  @Post('gonderiler/:kod/takip')
  takipEt(@Kullanici() k: OturumBilgisi, @Param('kod') kod: string) {
    return this.svc.takip(k.id, kod, true);
  }

  @Delete('gonderiler/:kod/takip')
  takiptenCik(@Kullanici() k: OturumBilgisi, @Param('kod') kod: string) {
    return this.svc.takip(k.id, kod, false);
  }

  @Post('gonderiler/:kod/yorumlar')
  yorum(@Kullanici() k: OturumBilgisi, @Param('kod') kod: string, @Body() govde: { metin: string; anonim?: boolean }) {
    return this.svc.yorumYap(k.id, kod, govde?.metin, !!govde?.anonim);
  }

  @Post('gonderiler/:kod/incele')
  async incele(@Kullanici() k: OturumBilgisi, @Param('kod') kod: string, @AktifRolId() rolId: number | null) {
    return this.svc.incele(k.id, kod, await this.yetki.aktifRol(k.id, rolId));
  }

  @Post('gonderiler/:kod/ilet')
  async ilet(@Kullanici() k: OturumBilgisi, @Param('kod') kod: string, @AktifRolId() rolId: number | null, @Body() govde: { aciklama?: string }) {
    return this.svc.ilet(k.id, kod, await this.yetki.aktifRol(k.id, rolId), govde?.aciklama);
  }

  @Post('gonderiler/:kod/yanitlar')
  async yanitla(@Kullanici() k: OturumBilgisi, @Param('kod') kod: string, @AktifRolId() rolId: number | null, @Body() govde: any) {
    return this.svc.yanitla(k.id, kod, await this.yetki.aktifRol(k.id, rolId), govde);
  }

  /** GET /api/gelen-kutusu?sekme=bekleyen|tamamlanan  (X-Aktif-Rol başlığı gerekir) */
  @Get('gelen-kutusu')
  async gelenKutusu(
    @Kullanici() k: OturumBilgisi,
    @AktifRolId() rolId: number | null,
    @Query('sekme') sekme = 'bekleyen',
    @Query('offset') offset?: string,
    @Query('limit') limit?: string,
  ) {
    const s = sayfa(offset, limit);
    return this.svc.gelenKutusu(k.id, await this.yetki.aktifRol(k.id, rolId), sekme, s.offset, s.limit);
  }
}
