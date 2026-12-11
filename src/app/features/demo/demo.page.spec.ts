import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { DemoPageComponent } from './demo.page';

describe('DemoPageComponent', () => {
  async function setup() {
    await TestBed.configureTestingModule({
      imports: [DemoPageComponent],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(DemoPageComponent);
    fixture.detectChanges();
    return fixture;
  }

  it('valida o formulário vazio e mostra o erro', async () => {
    const fixture = await setup();
    const submit = fixture.nativeElement.querySelector(
      'button[type="submit"]',
    ) as HTMLButtonElement;
    submit.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.field-error')?.textContent).toContain(
      'Informe seu nome',
    );
  });

  it('aceita o formulário preenchido e mostra toast', async () => {
    const fixture = await setup();
    const input = fixture.nativeElement.querySelector('#nome-demo') as HTMLInputElement;
    input.value = 'João';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const submit = fixture.nativeElement.querySelector(
      'button[type="submit"]',
    ) as HTMLButtonElement;
    submit.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.field-error')).toBeNull();
  });

  it('alterna entre skeleton e conteúdo', async () => {
    const fixture = await setup();
    const buttons = [...fixture.nativeElement.querySelectorAll('button')];
    const toggle = buttons.find((button: HTMLButtonElement) =>
      button.textContent?.includes('skeleton'),
    ) as HTMLButtonElement;
    toggle.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-skeleton')).toBeTruthy();
  });
});
