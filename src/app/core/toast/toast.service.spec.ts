import { TestBed } from '@angular/core/testing';
import { ToastService } from './toast.service';

describe('ToastService', () => {
  let service: ToastService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ToastService);
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('adiciona um toast e o remove após o tempo padrão', () => {
    service.success('Salvo com sucesso.');
    expect(service.toasts()).toHaveLength(1);
    expect(service.toasts()[0]?.message).toBe('Salvo com sucesso.');
    vi.advanceTimersByTime(5000);
    expect(service.toasts()).toHaveLength(0);
  });

  it('mantém o toast quando o tempo é zero até dispensar manualmente', () => {
    const id = service.show('error', 'Falha ao carregar.', 0);
    expect(service.toasts()).toHaveLength(1);
    service.dismiss(id);
    expect(service.toasts()).toHaveLength(0);
  });

  it('limpa todos os toasts', () => {
    service.info('Um');
    service.warning('Dois');
    service.clear();
    expect(service.toasts()).toHaveLength(0);
  });
});
