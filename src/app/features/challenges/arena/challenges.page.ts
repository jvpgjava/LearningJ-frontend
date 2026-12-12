import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { friendlyProblemMessage } from '../../../core/http/problem-details';
import { SkeletonComponent } from '../../../shared/ui/skeleton/skeleton.component';
import { ChallengeApiService } from '../data-access/challenge-api.service';
import type { PublicChallenge } from '../data-access/challenge.models';
import { CHALLENGE_DIFFICULTY_LABELS } from '../data-access/challenge.models';

/**
 * Code Arena (W07): catálogo público de desafios publicados. Enquanto o
 * gate R04 do runner não passar, o backend não publica desafios e a lista
 * vem vazia — a UI diz isso honestamente, sem exemplos inventados.
 */
@Component({
  selector: 'app-challenges-page',
  imports: [RouterLink, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Code Arena</h1>
    <p>Desafios de programação com testes públicos, dicas progressivas e submissões assíncronas.</p>

    @if (loading()) {
      <app-skeleton [lines]="4" />
    } @else if (error()) {
      <p class="notice notice-error" role="alert">{{ error() }}</p>
      <p>
        <button type="button" class="btn btn-secondary" (click)="load()">Tentar novamente</button>
      </p>
    } @else if (challenges().length === 0) {
      <p class="notice" role="note">
        Nenhum desafio publicado ainda. A execução de código está desativada até o runner isolado
        ser validado (gate R04); quando houver desafios, eles aparecem aqui.
      </p>
    } @else {
      <ul>
        @for (challenge of challenges(); track challenge.id) {
          <li>
            <a [routerLink]="['/app/desafios', challenge.id]">{{ challenge.title }}</a>
            — {{ difficultyLabel(challenge) }}
            @if (challenge.tags && challenge.tags.length > 0) {
              · {{ challenge.tags.join(', ') }}
            }
            @if (!challenge.executionEnabled) {
              <span class="badge">execução desativada</span>
            }
          </li>
        }
      </ul>
    }
  `,
  styles: `
    .notice {
      padding: 0.75rem 1rem;
      border-radius: var(--radius-md);
      border: 1px solid var(--color-border);
    }
    .notice-error {
      background: var(--color-danger-bg);
      color: var(--color-danger);
    }
    .badge {
      padding: 0.1rem 0.5rem;
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-sm);
      font-size: 0.85rem;
    }
  `,
})
export class ChallengesPageComponent implements OnInit {
  private readonly api = inject(ChallengeApiService);

  readonly challenges = signal<readonly PublicChallenge[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  ngOnInit(): void {
    void this.load();
  }

  difficultyLabel(challenge: PublicChallenge): string {
    return CHALLENGE_DIFFICULTY_LABELS[challenge.difficulty];
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.challenges.set(await firstValueFrom(this.api.listChallenges()));
    } catch (error) {
      this.error.set(friendlyProblemMessage(error));
    } finally {
      this.loading.set(false);
    }
  }
}
