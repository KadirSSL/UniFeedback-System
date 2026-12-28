import { HttpClient, HttpErrorResponse, HttpInterceptorFn, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_URL } from './ortam';

export const TOKEN_ANAHTARI = 'unifeedback-token';
export const ROL_ANAHTARI = 'unifeedback-rol';

/** Her isteğe JWT ve seçili rolü ekler */
export const yetkiInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(API_URL)) return next(req);
  const token = localStorage.getItem(TOKEN_ANAHTARI);
  const rol = localStorage.getItem(ROL_ANAHTARI);
  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (rol) headers['X-Aktif-Rol'] = rol;
  return next(req.clone({ setHeaders: headers }));
};

/** API hatasından kullanıcıya gösterilecek mesaj */
export function hataMesaji(e: unknown): string {
  if (e instanceof HttpErrorResponse) {
    if (e.status === 0) return 'Sunucuya ulaşılamıyor. Backend çalışıyor mu?';
    const m = e.error?.message;
    if (Array.isArray(m)) return m.join(' ');
    if (typeof m === 'string') return m;
  }
  return 'Beklenmeyen bir hata oluştu.';
}

/** Basit, promise tabanlı API istemcisi */
@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);

  get<T>(yol: string, sorgu?: Record<string, string | number | boolean | undefined | null>): Promise<T> {
    let params = new HttpParams();
    for (const [k, v] of Object.entries(sorgu ?? {})) {
      if (v !== undefined && v !== null && v !== '') params = params.set(k, String(v));
    }
    return firstValueFrom(this.http.get<T>(API_URL + yol, { params }));
  }

  post<T>(yol: string, govde: unknown = {}): Promise<T> {
    return firstValueFrom(this.http.post<T>(API_URL + yol, govde));
  }

  put<T>(yol: string, govde: unknown = {}): Promise<T> {
    return firstValueFrom(this.http.put<T>(API_URL + yol, govde));
  }

  delete<T>(yol: string): Promise<T> {
    return firstValueFrom(this.http.delete<T>(API_URL + yol));
  }
}
