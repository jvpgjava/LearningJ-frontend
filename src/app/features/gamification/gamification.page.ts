import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { friendlyProblemMessage } from '../../core/http/problem-details';
import { ToastService } from '../../core/toast/toast.service';
import { formatDatePtBr } from '../../shared/format-date';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';
import { COMMON_TIMEZONES, isValidTimezone } from '../themes/data-access/theme-contract';
import {
  GOAL_METRICS,
  GOAL_METRIC_LABELS,
  GOAL_STATUS_LABELS,
  type GamificationSummary,
  type GoalMetric,
  type LeaderboardEntry,
  type StudyGoal,
} from './data-access/gamification.models';
import { GamificationApiService } from './data-access/gamification-api.service';

/** Gamificação (C07): XP, sequência sem punição, medalhas, metas e ranking opt-in. */
@Component({
  selector: 'app-gamification-page',
  imports: [FormsModule, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Progresso e conquistas</h1>
    <p class="muted">
      XP, medalhas e metas no seu ritmo. Pausar não apaga o que você já conquistou, e o ranking só
      mostra quem escolheu participar.
    </p>

    @if (loading()) {
      <app-skeleton [lines]="6" />
    } @else if (error()) {
      <p class="notice notice-error" role="alert">{{ error() }}</p>
      <button type="button" class="btn btn-secondary" (click)="load()">Tentar novamente</button>
    } @else if (summary(); as data) {
      <section class="summary-grid" aria-label="Resumo de progresso">
        <div class="card stat">
          <span class="muted">Nível</span>
          <strong class="stat-value">{{ data.level }}</strong>
          <span>{{ data.xp }} XP no total</span>
          <div
            class="progress"
            role="progressbar"
            [attr.aria-valuenow]="levelPercent()"
            aria-valuemin="0"
            aria-valuemax="100"
            aria-label="Progresso para o próximo nível"
          >
            <span [style.width.%]="levelPercent()"></span>
          </div>
          <span class="muted">
            {{ data.xpIntoLevel }} de {{ data.xpForNextLevel }} XP neste nível
          </span>
        </div>
        <div class="card stat">
          <span class="muted">Sequência atual</span>
          <strong class="stat-value">
            {{ data.currentStreakDays }} {{ data.currentStreakDays === 1 ? 'dia' : 'dias' }}
          </strong>
          <span>Recorde: {{ data.longestStreakDays }} dias</span>
          <span class="muted">
            @if (data.lastActivityDate) {
              Última atividade em {{ formatDate(data.lastActivityDate) }} ({{ data.timezone }}).
            } @else {
              Nenhuma atividade registrada ainda — comece quando quiser.
            }
            Um dia de pausa não tira XP nem medalhas.
          </span>
        </div>
        <div class="card stat">
          <span class="muted">Medalhas</span>
          <strong class="stat-value"
            >{{ unlockedCount() }} de {{ data.achievements.length }}</strong
          >
          <span>desbloqueadas</span>
          <span class="muted">
            {{
              data.shareAchievementsOptIn
                ? 'Suas medalhas estão visíveis para outras pessoas.'
                : 'Suas medalhas são privadas.'
            }}
          </span>
        </div>
      </section>

      <h2>Medalhas</h2>
      <ul class="card-grid">
        @for (achievement of data.achievements; track achievement.code) {
          <li class="card achievement" [class.locked]="!achievement.unlocked">
            <span class="badge" [class.badge-accent]="achievement.unlocked">
              {{ achievement.unlocked ? 'Desbloqueada' : 'Bloqueada' }}
            </span>
            <h3>{{ achievement.title }}</h3>
            <p>{{ achievement.description }}</p>
            @if (achievement.unlockedAt) {
              <p class="muted">Em {{ formatDate(achievement.unlockedAt) }}</p>
            }
          </li>
        }
      </ul>

      <section aria-labelledby="metas-titulo">
        <h2 id="metas-titulo">Minhas metas</h2>
        @if (goals().length === 0) {
          <p class="muted">Nenhuma meta ainda. Crie uma meta pequena e alcançável abaixo.</p>
        } @else {
          <ul class="goal-list">
            @for (goal of goals(); track goal.id) {
              <li class="card goal">
                <div class="goal-head">
                  <h3>{{ goal.title }}</h3>
                  <span class="badge" [class.badge-accent]="goal.completed">
                    {{ statusLabel(goal) }}
                  </span>
                </div>
                <p>
                  {{ metricLabel(goal.metric) }}: <strong>{{ goal.progressValue }}</strong> de
                  {{ goal.targetValue }}
                  @if (goal.targetDate) {
                    · até {{ formatDate(goal.targetDate) }}
                  }
                </p>
                <div
                  class="progress"
                  role="progressbar"
                  [attr.aria-valuenow]="goalPercent(goal)"
                  aria-valuemin="0"
                  aria-valuemax="100"
                  [attr.aria-label]="'Progresso da meta ' + goal.title"
                >
                  <span [style.width.%]="goalPercent(goal)"></span>
                </div>
                @if (goal.status === 'ACTIVE') {
                  @if (editingId() === goal.id) {
                    <form class="goal-form" (ngSubmit)="saveGoal(goal)">
                      <label>
                        Título
                        <input
                          class="field-input"
                          name="editTitle"
                          [(ngModel)]="editTitle"
                          maxlength="160"
                          required
                        />
                      </label>
                      <label>
                        Meta (valor)
                        <input
                          class="field-input"
                          name="editTarget"
                          type="number"
                          min="1"
                          max="1000000"
                          [(ngModel)]="editTargetValue"
                          required
                        />
                      </label>
                      <label>
                        Data-alvo (opcional)
                        <input
                          class="field-input"
                          name="editDate"
                          type="date"
                          [(ngModel)]="editTargetDate"
                        />
                      </label>
                      <div class="actions">
                        <button type="submit" class="btn btn-primary" [disabled]="busy()">
                          Salvar meta
                        </button>
                        <button type="button" class="btn btn-ghost" (click)="editingId.set(null)">
                          Cancelar edição
                        </button>
                      </div>
                    </form>
                  } @else {
                    <div class="actions">
                      <button
                        type="button"
                        class="btn btn-secondary"
                        [disabled]="busy()"
                        (click)="startEdit(goal)"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        class="btn btn-ghost"
                        [disabled]="busy()"
                        (click)="cancelGoal(goal)"
                      >
                        Cancelar meta
                      </button>
                    </div>
                  }
                }
              </li>
            }
          </ul>
        }

        <form class="card goal-form" (ngSubmit)="createGoal()" aria-label="Nova meta">
          <h3>Nova meta</h3>
          <label>
            Título
            <input
              class="field-input"
              name="goalTitle"
              [(ngModel)]="goalTitle"
              maxlength="160"
              required
              placeholder="Ex.: concluir 2 cursos neste mês"
            />
          </label>
          <div class="form-grid">
            <label>
              Métrica
              <select class="field-select" name="goalMetric" [(ngModel)]="goalMetric">
                @for (metric of metrics; track metric) {
                  <option [value]="metric">{{ metricLabel(metric) }}</option>
                }
              </select>
            </label>
            <label>
              Valor da meta
              <input
                class="field-input"
                name="goalTarget"
                type="number"
                min="1"
                max="1000000"
                [(ngModel)]="goalTargetValue"
                required
              />
            </label>
            <label>
              Data-alvo (opcional)
              <input class="field-input" name="goalDate" type="date" [(ngModel)]="goalTargetDate" />
            </label>
          </div>
          <button type="submit" class="btn btn-primary" [disabled]="busy() || !goalTitle.trim()">
            Criar meta
          </button>
        </form>
      </section>

      <section aria-labelledby="ranking-titulo">
        <h2 id="ranking-titulo">Ranking (somente opt-in)</h2>
        <p class="muted">
          Só aparece aqui quem ativou a participação no ranking nas preferências abaixo. Ninguém é
          incluído automaticamente.
        </p>
        @if (leaderboardError()) {
          <p class="notice notice-error" role="alert">{{ leaderboardError() }}</p>
        } @else if (leaderboard().length === 0) {
          <p class="muted">Ainda não há participantes no ranking.</p>
        } @else {
          <div class="card table-card">
            <table>
              <thead>
                <tr>
                  <th scope="col">Posição</th>
                  <th scope="col">Pessoa</th>
                  <th scope="col">Nível</th>
                  <th scope="col">XP</th>
                </tr>
              </thead>
              <tbody>
                @for (entry of leaderboard(); track entry.userId) {
                  <tr>
                    <td>{{ entry.rank }}</td>
                    <td>{{ entry.displayName }}</td>
                    <td>{{ entry.level }}</td>
                    <td>{{ entry.xp }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>

      <section class="card preferences" aria-labelledby="pref-gamificacao">
        <h2 id="pref-gamificacao">Preferências de gamificação</h2>
        <form (ngSubmit)="savePreferences()">
          <label class="check">
            <input type="checkbox" name="leaderboardOptIn" [(ngModel)]="leaderboardOptIn" />
            Participar do ranking público (opt-in)
          </label>
          <label class="check">
            <input
              type="checkbox"
              name="shareAchievementsOptIn"
              [(ngModel)]="shareAchievementsOptIn"
            />
            Compartilhar minhas medalhas no perfil público
          </label>
          <label class="timezone">
            Fuso horário da sequência (IANA)
            <input
              class="field-input"
              name="gamificationTimezone"
              [(ngModel)]="timezone"
              list="fusos-gamificacao"
              required
              [attr.aria-invalid]="timezoneInvalid() ? 'true' : null"
            />
            <datalist id="fusos-gamificacao">
              @for (tz of timezones; track tz) {
                <option [value]="tz"></option>
              }
            </datalist>
          </label>
          @if (timezoneInvalid()) {
            <p class="notice notice-error" role="alert">
              Fuso horário inválido. Use um nome IANA, como America/Sao_Paulo.
            </p>
          }
          <button type="submit" class="btn btn-primary" [disabled]="busy() || timezoneInvalid()">
            Salvar preferências
          </button>
        </form>
      </section>
    }
  `,
  styles: `
    .summary-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr));
      gap: var(--space-4);
    }
    .stat {
      display: grid;
      gap: var(--space-1);
      align-content: start;
    }
    .stat-value {
      font-size: 2rem;
      line-height: 1.1;
      color: var(--color-primary);
    }
    .progress {
      height: 0.65rem;
      overflow: hidden;
      border-radius: var(--radius-pill);
      background: var(--color-surface);
      border: 1px solid var(--color-border);
    }
    .progress span {
      display: block;
      height: 100%;
      background: var(--color-primary);
      transition: width var(--motion-duration) var(--motion-easing);
    }
    .achievement h3 {
      margin-top: var(--space-2);
    }
    .achievement.locked {
      opacity: 0.75;
    }
    .goal-list {
      display: grid;
      gap: var(--space-3);
      margin: 0 0 var(--space-4);
      padding: 0;
      list-style: none;
    }
    .goal-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-2);
    }
    .goal-head h3 {
      margin: 0;
    }
    .goal-form {
      display: grid;
      gap: var(--space-3);
      margin-top: var(--space-4);
    }
    .goal-form label,
    .timezone {
      display: grid;
      gap: var(--space-1);
    }
    .form-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(13rem, 100%), 1fr));
      gap: var(--space-3);
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      margin-top: var(--space-3);
    }
    .table-card {
      overflow-x: auto;
      padding: var(--space-2) var(--space-4);
    }
    .preferences {
      margin-top: var(--space-6);
    }
    .preferences form {
      display: grid;
      gap: var(--space-3);
    }
    .check {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      font-weight: 500;
    }
  `,
})
export class GamificationPageComponent implements OnInit {
  protected readonly formatDate = formatDatePtBr;
  protected readonly metrics = GOAL_METRICS;
  protected readonly timezones = COMMON_TIMEZONES;
  private readonly api = inject(GamificationApiService);
  private readonly toast = inject(ToastService);

  readonly summary = signal<GamificationSummary | null>(null);
  readonly goals = signal<readonly StudyGoal[]>([]);
  readonly leaderboard = signal<readonly LeaderboardEntry[]>([]);
  readonly leaderboardError = signal<string | null>(null);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly editingId = signal<string | null>(null);

  readonly levelPercent = computed(() => {
    const data = this.summary();
    if (!data || data.xpForNextLevel <= 0) return 0;
    return Math.min(100, Math.round((data.xpIntoLevel / data.xpForNextLevel) * 100));
  });
  readonly unlockedCount = computed(
    () => this.summary()?.achievements.filter((item) => item.unlocked).length ?? 0,
  );

  goalTitle = '';
  goalMetric: GoalMetric = 'XP';
  goalTargetValue = 100;
  goalTargetDate = '';
  editTitle = '';
  editTargetValue = 1;
  editTargetDate = '';
  leaderboardOptIn = false;
  shareAchievementsOptIn = false;
  timezone = 'America/Sao_Paulo';

  ngOnInit(): void {
    void this.load();
  }

  metricLabel(metric: GoalMetric): string {
    return GOAL_METRIC_LABELS[metric];
  }

  statusLabel(goal: StudyGoal): string {
    return GOAL_STATUS_LABELS[goal.status];
  }

  goalPercent(goal: StudyGoal): number {
    if (goal.targetValue <= 0) return 0;
    return Math.min(100, Math.round((goal.progressValue / goal.targetValue) * 100));
  }

  timezoneInvalid(): boolean {
    return !isValidTimezone(this.timezone.trim());
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const [summary, goals] = await Promise.all([
        firstValueFrom(this.api.summary()),
        firstValueFrom(this.api.goals()),
      ]);
      this.summary.set(summary);
      this.goals.set(goals);
      this.leaderboardOptIn = summary.leaderboardOptIn;
      this.shareAchievementsOptIn = summary.shareAchievementsOptIn;
      this.timezone = summary.timezone;
    } catch (error) {
      this.error.set(friendlyProblemMessage(error));
    } finally {
      this.loading.set(false);
    }
    try {
      this.leaderboard.set(await firstValueFrom(this.api.leaderboard()));
      this.leaderboardError.set(null);
    } catch (error) {
      this.leaderboardError.set(friendlyProblemMessage(error));
    }
  }

  async createGoal(): Promise<void> {
    if (!this.goalTitle.trim() || this.goalTargetValue < 1) return;
    this.busy.set(true);
    try {
      const created = await firstValueFrom(
        this.api.createGoal({
          title: this.goalTitle.trim(),
          metric: this.goalMetric,
          targetValue: this.goalTargetValue,
          targetDate: this.goalTargetDate || null,
        }),
      );
      this.goals.set([created, ...this.goals()]);
      this.goalTitle = '';
      this.goalTargetDate = '';
      this.toast.success('Meta criada. Boa sorte — no seu ritmo.');
    } catch (error) {
      this.toast.error(friendlyProblemMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  startEdit(goal: StudyGoal): void {
    this.editingId.set(goal.id);
    this.editTitle = goal.title;
    this.editTargetValue = goal.targetValue;
    this.editTargetDate = goal.targetDate ?? '';
  }

  async saveGoal(goal: StudyGoal): Promise<void> {
    this.busy.set(true);
    try {
      const updated = await firstValueFrom(
        this.api.updateGoal(goal.id, {
          title: this.editTitle.trim() || null,
          targetValue: this.editTargetValue,
          targetDate: this.editTargetDate || null,
        }),
      );
      this.goals.set(this.goals().map((entry) => (entry.id === goal.id ? updated : entry)));
      this.editingId.set(null);
      this.toast.success('Meta atualizada.');
    } catch (error) {
      this.toast.error(friendlyProblemMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  async cancelGoal(goal: StudyGoal): Promise<void> {
    this.busy.set(true);
    try {
      await firstValueFrom(this.api.cancelGoal(goal.id));
      this.goals.set(
        this.goals().map((entry) =>
          entry.id === goal.id ? { ...entry, status: 'CANCELLED' as const } : entry,
        ),
      );
      this.toast.success('Meta cancelada. Seu XP e suas medalhas continuam seus.');
    } catch (error) {
      this.toast.error(friendlyProblemMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  async savePreferences(): Promise<void> {
    if (this.timezoneInvalid()) return;
    this.busy.set(true);
    try {
      const saved = await firstValueFrom(
        this.api.updatePreferences({
          timezone: this.timezone.trim(),
          leaderboardOptIn: this.leaderboardOptIn,
          shareAchievementsOptIn: this.shareAchievementsOptIn,
        }),
      );
      this.timezone = saved.timezone;
      this.leaderboardOptIn = saved.leaderboardOptIn;
      this.shareAchievementsOptIn = saved.shareAchievementsOptIn;
      const summary = this.summary();
      if (summary) {
        this.summary.set({
          ...summary,
          timezone: saved.timezone,
          leaderboardOptIn: saved.leaderboardOptIn,
          shareAchievementsOptIn: saved.shareAchievementsOptIn,
        });
      }
      this.toast.success('Preferências de gamificação salvas.');
      this.leaderboard.set(await firstValueFrom(this.api.leaderboard()));
    } catch (error) {
      this.toast.error(friendlyProblemMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
