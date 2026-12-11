import { TestBed } from '@angular/core/testing';
import { FormFieldComponent } from './form-field.component';

describe('FormFieldComponent', () => {
  async function setup(error?: string, hint?: string) {
    await TestBed.configureTestingModule({
      imports: [FormFieldComponent],
    }).compileComponents();
    const fixture = TestBed.createComponent(FormFieldComponent);
    fixture.componentRef.setInput('controlId', 'campo-teste');
    fixture.componentRef.setInput('label', 'Campo de teste');
    if (error) {
      fixture.componentRef.setInput('error', error);
    }
    if (hint) {
      fixture.componentRef.setInput('hint', hint);
    }
    fixture.detectChanges();
    return fixture;
  }

  it('associa o rótulo ao controle pelo id', async () => {
    const fixture = await setup();
    const label = fixture.nativeElement.querySelector('label') as HTMLLabelElement;
    expect(label.getAttribute('for')).toBe('campo-teste');
    expect(label.textContent).toContain('Campo de teste');
  });

  it('exibe o erro com role alert e o associa ao controle', async () => {
    const fixture = await setup('Campo obrigatório.');
    const error = fixture.nativeElement.querySelector('.field-error') as HTMLElement;
    expect(error.getAttribute('role')).toBe('alert');
    expect(error.getAttribute('id')).toBe('campo-teste-error');
    expect(error.textContent).toBe('Campo obrigatório.');
  });

  it('exibe a dica quando não há erro', async () => {
    const fixture = await setup(undefined, 'Dica útil.');
    expect(fixture.nativeElement.querySelector('.field-hint')?.textContent).toBe('Dica útil.');
  });
});
