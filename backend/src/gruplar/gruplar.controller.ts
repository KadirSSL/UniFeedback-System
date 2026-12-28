import { Controller, Delete, Get, Param, ParseIntPipe, Post } from '@nestjs/common';
import { Kullanici, OturumBilgisi } from '../ortak/kararlar';
import { GruplarService } from './gruplar.service';

@Controller('gruplar')
export class GruplarController {
  constructor(private readonly svc: GruplarService) {}

  @Get()
  liste(@Kullanici() k: OturumBilgisi) {
    return this.svc.liste(k.id);
  }

  @Get(':id')
  detay(@Kullanici() k: OturumBilgisi, @Param('id', ParseIntPipe) id: number) {
    return this.svc.detay(k.id, id);
  }

  @Post(':id/uyelik')
  katil(@Kullanici() k: OturumBilgisi, @Param('id', ParseIntPipe) id: number) {
    return this.svc.uyelik(k.id, id, true);
  }

  @Delete(':id/uyelik')
  ayril(@Kullanici() k: OturumBilgisi, @Param('id', ParseIntPipe) id: number) {
    return this.svc.uyelik(k.id, id, false);
  }
}
