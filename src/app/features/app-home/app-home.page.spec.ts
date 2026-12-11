import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AppHomePageComponent } from './app-home.page';

describe('AppHomePageComponent', () => {
  it('exibe os atalhos da área do aluno', async () => {
    await TestBed.configureTestingModule({
      imports: [AppHomePageComponent],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(AppHomePageComponent);
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Área do aluno');
    expect(text).toContain('Meus cursos');
    expect(text).toContain('Explorar o catálogo');
    expect(text).toContain('Meu perfil');
    const links = [...fixture.nativeElement.querySelectorAll('a')].map(
      (element: HTMLAnchorElement) => element.getAttribute('href'),
    );
    expect(links).toContain('/app/meus-cursos');
    expect(links).toContain('/cursos');
    expect(links).toContain('/app/perfil');
  });
});
