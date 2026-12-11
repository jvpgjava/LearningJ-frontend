import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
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
export class App {}
