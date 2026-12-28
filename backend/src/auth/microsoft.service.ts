import { Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';

/**
 * "Outlook ile devam et": Microsoft Entra ID (OpenID Connect, yetkilendirme kodu akışı).
 * Üniversitenin Bilgi İşlem birimi Entra ID'de bir uygulama kaydı oluşturup
 * MS_TENANT_ID, MS_CLIENT_ID, MS_CLIENT_SECRET değerlerini verdiğinde çalışır.
 */
@Injectable()
export class MicrosoftService {
  private readonly bekleyenDurumlar = new Map<string, number>();

  get yapilandirildi(): boolean {
    return !!(process.env.MS_TENANT_ID && process.env.MS_CLIENT_ID && process.env.MS_CLIENT_SECRET && process.env.MS_REDIRECT_URI);
  }

  /** Kullanıcının yönlendirileceği Microsoft giriş sayfası adresi */
  girisAdresi(): string {
    const durum = randomBytes(16).toString('hex');
    this.bekleyenDurumlar.set(durum, Date.now() + 10 * 60_000);
    const p = new URLSearchParams({
      client_id: process.env.MS_CLIENT_ID!,
      response_type: 'code',
      redirect_uri: process.env.MS_REDIRECT_URI!,
      response_mode: 'query',
      scope: 'openid profile email User.Read',
      state: durum,
      prompt: 'select_account',
    });
    return `https://login.microsoftonline.com/${process.env.MS_TENANT_ID}/oauth2/v2.0/authorize?${p}`;
  }

  /** Dönüşte gelen kodu Microsoft'tan token ile değiştirir ve e-postayı döner */
  async kodDogrula(kod: string, durum: string): Promise<{ email: string; oid: string }> {
    const sonGecerlilik = this.bekleyenDurumlar.get(durum);
    this.bekleyenDurumlar.delete(durum);
    if (!sonGecerlilik || sonGecerlilik < Date.now()) throw new Error('Geçersiz veya süresi dolmuş giriş isteği.');
    const yanit = await fetch(`https://login.microsoftonline.com/${process.env.MS_TENANT_ID}/oauth2/v2.0/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.MS_CLIENT_ID!,
        client_secret: process.env.MS_CLIENT_SECRET!,
        grant_type: 'authorization_code',
        code: kod,
        redirect_uri: process.env.MS_REDIRECT_URI!,
        scope: 'openid profile email User.Read',
      }),
    });
    if (!yanit.ok) throw new Error('Microsoft girişi doğrulanamadı.');
    const veri = (await yanit.json()) as { id_token?: string };
    if (!veri.id_token) throw new Error('Microsoft yanıtında kimlik bilgisi yok.');
    // id_token doğrudan Microsoft'un token uç noktasından (TLS ile) alındığı için içeriği okunabilir.
    const yuk = JSON.parse(Buffer.from(veri.id_token.split('.')[1], 'base64url').toString('utf8'));
    if (yuk.aud !== process.env.MS_CLIENT_ID || yuk.tid !== process.env.MS_TENANT_ID) {
      throw new Error('Microsoft kimlik bilgisi bu uygulamaya ait değil.');
    }
    const email = String(yuk.email ?? yuk.preferred_username ?? '').toLowerCase();
    return { email, oid: String(yuk.oid) };
  }
}
