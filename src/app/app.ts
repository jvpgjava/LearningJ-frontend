import { ChangeDetectionStrategy, Component, inject, OnInit } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SessionService } from './core/auth/session.service';
import { ThemeService } from './core/theme/theme.service';
import { ToastComponent } from './core/toast/toast.component';
import { ErrorBoundaryComponent } from './shared/ui/error-boundary/error-boundary.component';

@Component({
  imports: [ErrorBoundaryComponent, RouterOutlet, ToastComponent],
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-error-boundary>
      <router-outlet />
    </app-error-boundary>
    <app-toast />
  `,
})
export class App implements OnInit {
  private readonly session = inject(SessionService);
  private readonly theme = inject(ThemeService);

  ngOnInit(): void {
    // Restaura a sessão em segundo plano, sem bloquear a primeira renderização:
    // com o BFF indisponível, a página pública continua abrindo.
    void this.session.restore().then(() => this.theme.initialize(this.session.isAuthenticated()));
  }
}
