import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { ErrorBoundaryComponent } from './error-boundary.component';
import { ErrorService } from '../../../core/errors/error.service';

describe('ErrorBoundaryComponent', () => {
  async function setup(): Promise<{
    fixture: ComponentFixture<ErrorBoundaryComponent>;
    errorService: ErrorService;
  }> {
    await TestBed.configureTestingModule({
      imports: [ErrorBoundaryComponent],
    }).compileComponents();
    const fixture = TestBed.createComponent(ErrorBoundaryComponent);
    fixture.detectChanges();
    return { fixture, errorService: TestBed.inject(ErrorService) };
  }

  it('mostra o conteúdo normalmente quando não há erro', async () => {
    const { fixture } = await setup();
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
  });

  it('mostra a tela de erro e permite tentar novamente', async () => {
    const { fixture, errorService } = await setup();
    errorService.report(new Error('Falha simulada'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('Falha simulada');
    const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    button.click();
    fixture.detectChanges();
    expect(errorService.error()).toBeNull();
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
  });
});
