import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PublicLayoutComponent } from './public-layout.component';

describe('PublicLayoutComponent', () => {
  it('abre e fecha o menu móvel', async () => {
    await TestBed.configureTestingModule({
      imports: [PublicLayoutComponent],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(PublicLayoutComponent);
    fixture.detectChanges();
    const button = fixture.nativeElement.querySelector('.menu-button') as HTMLButtonElement;
    expect(button.getAttribute('aria-expanded')).toBe('false');
    button.click();
    fixture.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(fixture.nativeElement.querySelector('nav')?.classList.contains('nav-open')).toBe(true);
  });

  it('tem link de pular para o conteúdo', async () => {
    await TestBed.configureTestingModule({
      imports: [PublicLayoutComponent],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(PublicLayoutComponent);
    fixture.detectChanges();
    const skip = fixture.nativeElement.querySelector('.skip-link') as HTMLAnchorElement;
    expect(skip.getAttribute('href')).toBe('#conteudo-principal');
    expect(fixture.nativeElement.querySelector('#conteudo-principal')).toBeTruthy();
  });
});
