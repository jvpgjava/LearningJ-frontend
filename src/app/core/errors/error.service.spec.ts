import { TestBed } from '@angular/core/testing';
import { ErrorService } from './error.service';

describe('ErrorService', () => {
  it('registra e limpa o erro', () => {
    const service = TestBed.inject(ErrorService);
    expect(service.error()).toBeNull();
    service.report(new Error('Falha de teste'));
    expect(service.error()?.message).toBe('Falha de teste');
    service.clear();
    expect(service.error()).toBeNull();
  });

  it('converte valor não-Error em Error', () => {
    const service = TestBed.inject(ErrorService);
    service.report('texto de erro');
    expect(service.error()).toBeInstanceOf(Error);
    expect(service.error()?.message).toBe('texto de erro');
  });
});
