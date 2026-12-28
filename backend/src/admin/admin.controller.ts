import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { Kullanici, OturumBilgisi } from '../ortak/kararlar';
import { YetkiService } from '../ortak/yetki.service';
import { AdminService } from './admin.service';

/** Yönetim paneli uç noktaları. Her biri ilgili yetkiyi (privilege) ister. */
@Controller('admin')
export class AdminController {
  constructor(private readonly svc: AdminService, private readonly yetki: YetkiService) {}

  @Get('atamalar')
  async atamalar(@Kullanici() k: OturumBilgisi, @Query('q') q?: string, @Query('bos') bos?: string) {
    await this.yetki.yetkiGerekli(k.id, 'rol_ata', 'kalite_elcisi_ata');
    return this.svc.atamalar(q, bos === '1');
  }

  @Get('adaylar')
  async adaylar(@Kullanici() k: OturumBilgisi, @Query('rolKod') rolKod: string, @Query('birimId') birimId?: string, @Query('bolumId') bolumId?: string) {
    await this.yetki.yetkiGerekli(k.id, 'rol_ata', 'kalite_elcisi_ata');
    return this.svc.adaylar(rolKod, Number(birimId) || undefined, Number(bolumId) || undefined);
  }

  @Put('atamalar')
  async ata(@Kullanici() k: OturumBilgisi, @Body() govde: any) {
    await this.yetki.yetkiGerekli(k.id, govde?.rolKod === 'kalite_elcisi' ? 'kalite_elcisi_ata' : 'rol_ata', 'rol_ata');
    return this.svc.ata(k.id, govde);
  }

  @Delete('atamalar/:id')
  async gorevdenAl(@Kullanici() k: OturumBilgisi, @Param('id', ParseIntPipe) id: number) {
    await this.yetki.yetkiGerekli(k.id, 'rol_ata');
    return this.svc.gorevdenAl(id);
  }

  @Get('yapi')
  async yapi(@Kullanici() k: OturumBilgisi) {
    await this.yetki.yetkiGerekli(k.id, 'grup_yonet', 'kullanici_ekle', 'rol_ata');
    return this.svc.yapi();
  }

  @Get('gruplar')
  async gruplar(@Kullanici() k: OturumBilgisi, @Query('tur') tur?: string) {
    await this.yetki.yetkiGerekli(k.id, 'grup_yonet');
    return this.svc.gruplar(tur);
  }

  @Post('gruplar')
  async sinifEkle(@Kullanici() k: OturumBilgisi, @Body() govde: any) {
    await this.yetki.yetkiGerekli(k.id, 'grup_yonet');
    return this.svc.sinifEkle(govde);
  }

  @Get('kullanicilar')
  async kullanicilar(
    @Kullanici() k: OturumBilgisi,
    @Query('q') q = '',
    @Query('tip') tip = '',
    @Query('offset') offset?: string,
    @Query('limit') limit?: string,
  ) {
    await this.yetki.yetkiGerekli(k.id, 'kullanici_ekle');
    return this.svc.kullanicilar(q, tip, Math.max(0, Number(offset) || 0), Math.min(100, Math.max(1, Number(limit) || 50)));
  }

  @Post('kullanicilar')
  async kullaniciEkle(@Kullanici() k: OturumBilgisi, @Body() govde: any) {
    await this.yetki.yetkiGerekli(k.id, 'kullanici_ekle');
    return this.svc.kullaniciEkle(govde);
  }
}
