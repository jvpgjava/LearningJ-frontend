import { TestBed } from '@angular/core/testing';
import { ToastComponent } from './toast.component';
import { ToastService } from './toast.service';

describe('ToastComponent', () => {
  it('renderiza os toasts e dispensa ao clicar no botão de fechar', async () => {
    await TestBed.configureTestingModule({
      imports: [ToastComponent],
    }).compileComponents();
    const fixture = TestBed.createComponent(ToastComponent);
    const service = TestBed.inject(ToastService);
    service.show('info', 'Mensagem de teste', 0);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Mensagem de teste');
    const close = fixture.nativeElement.querySelector('.toast-close') as HTMLButtonElement;
    close.click();
    fixture.detectChanges();
    expect(service.toasts()).toHaveLength(0);
  });
});
