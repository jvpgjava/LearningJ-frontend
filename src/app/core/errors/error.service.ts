import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ErrorService {
  readonly error = signal<Error | null>(null);

  report(error: unknown): void {
    this.error.set(error instanceof Error ? error : new Error(String(error)));
  }

  clear(): void {
    this.error.set(null);
  }
}
