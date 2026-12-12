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
    <div class="page-head">
      <p class="eyebrow">Pratique programando</p>
      <h1>Code Arena</h1>
      <p class="lead">
        Desafios de programação com testes públicos, dicas progressivas e submissões assíncronas.
      </p>
    </div>

    @if (loading()) {
      <app-skeleton [lines]="4" />
    } @else if (error()) {
      <p class="notice notice-error" role="alert">{{ error() }}</p>
      <p>
        <button type="button" class="btn btn-secondary" (click)="load()">Tentar novamente</button>
      </p>
    } @else if (challenges().length === 0) {
      <div class="empty-state" role="note">
        <h2>Nenhum desafio publicado ainda</h2>
        <p>
          A execução de código está desativada até o runner isolado ser validado (gate R04); quando
          houver desafios, eles aparecem aqui.
        </p>
        <a class="btn btn-primary" routerLink="/cursos">Estudar enquanto isso</a>
      </div>
    } @else {
      <ul class="card-grid">
        @for (challenge of challenges(); track challenge.id) {
          <li class="card card-hover challenge-card">
            <div class="card-top">
              <span class="badge badge-accent">{{ difficultyLabel(challenge) }}</span>
              @if (!challenge.executionEnabled) {
                <span class="badge">execução desativada</span>
              }
            </div>
            <h2>
              <a [routerLink]="['/app/desafios', challenge.id]">{{ challenge.title }}</a>
            </h2>
            @if (challenge.tags && challenge.tags.length > 0) {
              <p class="tags">
                @for (tag of challenge.tags; track tag) {
                  <span class="badge">{{ tag }}</span>
                }
              </p>
            }
            <p class="meta">
              @if (challenge.timeLimitMs) {
                Tempo limite {{ challenge.timeLimitMs / 1000 }}s
              }
              @if (challenge.memoryLimitMb) {
                · {{ challenge.memoryLimitMb }} MB
              }
              @if (challenge.expectedComplexity) {
                · Complexidade esperada {{ challenge.expectedComplexity }}
              }
            </p>
          </li>
        }
      </ul>
    }
  `,
  styles: `
    .challenge-card {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }

    .card-top {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }

    .challenge-card h2 {
      margin: 0;
      font-size: 1.3rem;
    }

    .challenge-card h2 a {
      color: var(--color-text);
      text-decoration: none;
    }

    .challenge-card h2 a:hover {
      text-decoration: underline;
    }

    .tags {
      display: flex;
      flex-wrap: wrap;
      gap: 0.4rem;
      margin: 0;
    }

    .challenge-card .meta {
      margin-top: auto;
      margin-bottom: 0;
      padding-top: 0.5rem;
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
