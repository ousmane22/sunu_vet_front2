import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';

export interface ContactPayload {
  name: string;
  email: string;
  phone?: string;
  clinic?: string;
  message: string;
  /** Piège à robots : doit rester vide. */
  website?: string;
}

@Injectable({ providedIn: 'root' })
export class ContactService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/contact`;

  async send(payload: ContactPayload): Promise<string> {
    const res = await firstValueFrom(this.http.post<{ message: string }>(this.apiUrl, payload));

    return res.message;
  }
}
