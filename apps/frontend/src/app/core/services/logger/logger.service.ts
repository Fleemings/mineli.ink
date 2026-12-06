import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class LoggerService {
  error(message: string, error?: unknown): void {
    console.error(`[ERROR] ${message}`, error);
  }
}
