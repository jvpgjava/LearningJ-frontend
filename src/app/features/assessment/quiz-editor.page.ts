import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { problemMessage } from '../../core/http/problem-details';
import { ToastService } from '../../core/toast/toast.service';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';
import { AssessmentApiService } from '../education/data-access/assessment-api.service';
import type {
  AnswerOptionRequest,
  FeedbackPolicy,
  QuestionResponse,
  QuestionType,
  QuizResponse,
  RubricResponse,
} from '../education/data-access/assessment.models';
import {
  FEEDBACK_POLICY_LABELS,
  QUESTION_TYPE_LABELS,
} from '../education/data-access/assessment.models';

interface OptionDraft {
  text: string;
  correct: boolean;
}

const QUESTION_TYPES: readonly QuestionType[] = [
  'SINGLE_CHOICE',
  'MULTIPLE_CHOICE',
  'TRUE_FALSE',
  'ESSAY',
];

const FEEDBACK_POLICIES: readonly FeedbackPolicy[] = ['NONE', 'SCORE_ONLY', 'FULL'];

/**
 * Editor de questões e quizzes do criador (E06). Regras de opções iguais
 * às do backend (`QuestionVersion.validateOptions`): discursiva não tem
 * opções; verdadeiro/falso exige 2 opções com exatamente uma correta;
 * múltipla escolha exige ao menos 2 opções com exatamente uma correta;
 * múltiplas respostas exige ao menos 2 opções com ao menos uma correta.
 * Editar uma questão cria uma nova versão no servidor e não altera
 * tentativas antigas. O gabarito aqui é do criador; nunca chega à visão
 * do aluno.
 */
@Component({
  selector: 'app-quiz-editor-page',
  imports: [FormsModule, RouterLink, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Avaliações do curso</h1>
    <p><a routerLink="/creator/cursos">← Voltar para meus cursos</a></p>

    @if (loading()) {
      <app-skeleton [lines]="6" />
    } @else if (error()) {
      <p class="notice notice-error" role="alert">{{ error() }}</p>
      <p>
        <button type="button" class="btn btn-secondary" (click)="loadAll()">
          Tentar novamente
        </button>
      </p>
    } @else {
      <section aria-labelledby="titulo-questoes">
        <h2 id="titulo-questoes">Questões</h2>
        @if (questions().length === 0) {
          <p>Nenhuma questão criada. Crie a primeira abaixo.</p>
        } @else {
          <ul>
            @for (question of questions(); track question.id) {
              <li>
                <strong>{{ question.title }}</strong>
                — {{ questionTypeLabel(question.type) }} (versão {{ question.currentVersion }})
                <button type="button" class="btn btn-secondary" (click)="startEdit(question)">
                  Editar
                </button>
              </li>
            }
          </ul>
        }

        <form (ngSubmit)="saveQuestion()" aria-label="Editor de questão">
          <h3>{{ editingQuestionId() ? 'Editar questão (nova versão)' : 'Nova questão' }}</h3>
          <p>
            <label for="q-titulo">Título</label>
            <input
              id="q-titulo"
              name="qTitulo"
              class="field-input"
              type="text"
              maxlength="200"
              required
              [(ngModel)]="questionTitle"
            />
          </p>
          <p>
            <label for="q-tipo">Tipo</label>
            <select
              id="q-tipo"
              name="qTipo"
              class="field-select"
              [(ngModel)]="questionType"
              (ngModelChange)="onTypeChange()"
            >
              @for (type of questionTypes; track type) {
                <option [value]="type">{{ questionTypeLabel(type) }}</option>
              }
            </select>
          </p>
          <p>
            <label for="q-enunciado">Enunciado</label>
            <textarea
              id="q-enunciado"
              name="qEnunciado"
              class="field-textarea"
              maxlength="10000"
              required
              [(ngModel)]="questionStatement"
            ></textarea>
          </p>

          @if (questionType !== 'ESSAY') {
            <fieldset>
              <legend>Opções e gabarito</legend>
              @for (option of options(); track $index) {
                <p>
                  <label [for]="'opt-' + $index">Opção {{ $index + 1 }}</label>
                  <input
                    [id]="'opt-' + $index"
                    [name]="'opt' + $index"
                    class="field-input"
                    type="text"
                    maxlength="2000"
                    [(ngModel)]="option.text"
                  />
                  <label>
                    <input
                      type="checkbox"
                      [name]="'optCorrect' + $index"
                      [(ngModel)]="option.correct"
                      (ngModelChange)="onCorrectChange($index)"
                    />
                    Correta
                  </label>
                  @if (options().length > 2) {
                    <button type="button" class="btn btn-secondary" (click)="removeOption($index)">
                      Remover
                    </button>
                  }
                </p>
              }
              <p>
                <button type="button" class="btn btn-secondary" (click)="addOption()">
                  Adicionar opção
                </button>
              </p>
            </fieldset>
          }

          @if (questionError()) {
            <p class="notice notice-error" role="alert">{{ questionError() }}</p>
          }
          <p>
            <button type="submit" class="btn btn-primary" [disabled]="savingQuestion()">
              {{ editingQuestionId() ? 'Salvar nova versão' : 'Criar questão' }}
            </button>
            @if (editingQuestionId()) {
              <button type="button" class="btn btn-secondary" (click)="cancelEdit()">
                Cancelar edição
              </button>
            }
          </p>
        </form>
      </section>

      <section aria-labelledby="titulo-quizzes">
        <h2 id="titulo-quizzes">Quizzes</h2>
        @if (quizzes().length === 0) {
          <p>Nenhum quiz criado.</p>
        } @else {
          <ul>
            @for (quiz of quizzes(); track quiz.id) {
              <li>
                <strong>{{ quiz.title }}</strong>
                — {{ quiz.status }} · {{ quiz.questions.length }} questão(ões) · nota mínima
                {{ quiz.passingScore }} · {{ feedbackLabel(quiz.feedbackPolicy) }}
                @if (quiz.status === 'DRAFT') {
                  <button
                    type="button"
                    class="btn btn-primary"
                    [disabled]="quiz.questions.length === 0 || publishingQuizId() === quiz.id"
                    (click)="publishQuiz(quiz.id)"
                  >
                    Publicar
                  </button>
                }
                <a [routerLink]="['/creator/quizzes', quiz.id, 'tentativas']">Tentativas</a>
              </li>
            }
          </ul>
        }

        <form (ngSubmit)="createQuiz()" aria-label="Novo quiz">
          <h3>Novo quiz</h3>
          <p>
            <label for="quiz-titulo">Título</label>
            <input
              id="quiz-titulo"
              name="quizTitulo"
              class="field-input"
              type="text"
              maxlength="200"
              required
              [(ngModel)]="quizTitle"
            />
          </p>
          <p>
            <label for="quiz-descricao">Descrição</label>
            <textarea
              id="quiz-descricao"
              name="quizDescricao"
              class="field-textarea"
              maxlength="2000"
              [(ngModel)]="quizDescription"
            ></textarea>
          </p>
          <p>
            <label for="quiz-nota">Nota mínima para aprovação (0–100)</label>
            <input
              id="quiz-nota"
              name="quizNota"
              class="field-input"
              type="number"
              min="0"
              max="100"
              [(ngModel)]="quizPassingScore"
            />
          </p>
          <p>
            <label for="quiz-duracao">Duração por tentativa, em minutos (vazio = sem limite)</label>
            <input
              id="quiz-duracao"
              name="quizDuracao"
              class="field-input"
              type="number"
              min="1"
              [(ngModel)]="quizDurationMinutes"
            />
          </p>
          <p>
            <label for="quiz-tentativas">Máximo de tentativas (vazio = ilimitado)</label>
            <input
              id="quiz-tentativas"
              name="quizTentativas"
              class="field-input"
              type="number"
              min="1"
              [(ngModel)]="quizMaxAttempts"
            />
          </p>
          <p>
            <label for="quiz-feedback">Política de feedback</label>
            <select
              id="quiz-feedback"
              name="quizFeedback"
              class="field-select"
              [(ngModel)]="quizFeedbackPolicy"
            >
              @for (policy of feedbackPolicies; track policy) {
                <option [value]="policy">{{ feedbackLabel(policy) }}</option>
              }
            </select>
          </p>
          @if (quizError()) {
            <p class="notice notice-error" role="alert">{{ quizError() }}</p>
          }
          <p>
            <button type="submit" class="btn btn-primary" [disabled]="savingQuiz()">
              Criar quiz
            </button>
          </p>
        </form>

        @if (quizzes().length > 0) {
          <form (ngSubmit)="addQuestionToQuiz()" aria-label="Adicionar questão ao quiz">
            <h3>Adicionar questão ao quiz</h3>
            <p>
              <label for="add-quiz">Quiz</label>
              <select id="add-quiz" name="addQuiz" class="field-select" [(ngModel)]="addQuizId">
                @for (quiz of quizzes(); track quiz.id) {
                  <option [value]="quiz.id">{{ quiz.title }}</option>
                }
              </select>
            </p>
            <p>
              <label for="add-questao">Questão</label>
              <select
                id="add-questao"
                name="addQuestao"
                class="field-select"
                [(ngModel)]="addQuestionId"
              >
                @for (question of questions(); track question.id) {
                  <option [value]="question.id">{{ question.title }}</option>
                }
              </select>
            </p>
            <p>
              <label for="add-pontos">Pontos</label>
              <input
                id="add-pontos"
                name="addPontos"
                class="field-input"
                type="number"
                min="1"
                [(ngModel)]="addPoints"
              />
            </p>
            @if (addError()) {
              <p class="notice notice-error" role="alert">{{ addError() }}</p>
            }
            <p>
              <button type="submit" class="btn btn-primary">Adicionar questão</button>
            </p>
          </form>

          <form (ngSubmit)="createRubric()" aria-label="Nova rubrica">
            <h3>Rubrica de correção</h3>
            <p>
              <label for="rubrica-quiz">Quiz</label>
              <select
                id="rubrica-quiz"
                name="rubricaQuiz"
                class="field-select"
                [(ngModel)]="rubricQuizId"
              >
                @for (quiz of quizzes(); track quiz.id) {
                  <option [value]="quiz.id">{{ quiz.title }}</option>
                }
              </select>
            </p>
            <p>
              <label for="rubrica-titulo">Título da rubrica</label>
              <input
                id="rubrica-titulo"
                name="rubricaTitulo"
                class="field-input"
                type="text"
                maxlength="200"
                required
                [(ngModel)]="rubricTitle"
              />
            </p>
            <p>
              <label for="rubrica-criterio">Critério</label>
              <input
                id="rubrica-criterio"
                name="rubricaCriterio"
                class="field-input"
                type="text"
                maxlength="200"
                [(ngModel)]="rubricCriterion"
              />
            </p>
            <p>
              <label for="rubrica-maximo">Nota máxima do critério</label>
              <input
                id="rubrica-maximo"
                name="rubricaMaximo"
                class="field-input"
                type="number"
                min="1"
                [(ngModel)]="rubricMaxScore"
              />
            </p>
            @if (rubricError()) {
              <p class="notice notice-error" role="alert">{{ rubricError() }}</p>
            }
            <p>
              <button type="submit" class="btn btn-primary">Criar rubrica</button>
            </p>
          </form>

          @for (quiz of quizzes(); track quiz.id) {
            @if (rubricsByQuiz()[quiz.id]?.length) {
              <h4>Rubricas de “{{ quiz.title }}”</h4>
              <ul>
                @for (rubric of rubricsByQuiz()[quiz.id]; track rubric.id) {
                  <li>{{ rubric.title }}</li>
                }
              </ul>
            }
          }
        }
      </section>
    }
  `,
  styles: `
    section {
      margin-top: 2rem;
    }

    form {
      margin-top: 1.5rem;
      padding: 1rem;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
    }

    .notice {
      padding: 0.75rem 1rem;
      border-radius: var(--radius-md);
      border: 1px solid var(--color-border);
    }

    .notice-error {
      background: var(--color-danger-bg);
      color: var(--color-danger);
    }
  `,
})
export class QuizEditorPageComponent implements OnInit {
  private readonly api = inject(AssessmentApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);

  readonly questionTypes = QUESTION_TYPES;
  readonly feedbackPolicies = FEEDBACK_POLICIES;

  readonly questions = signal<readonly QuestionResponse[]>([]);
  readonly quizzes = signal<readonly QuizResponse[]>([]);
  readonly rubricsByQuiz = signal<Record<string, readonly RubricResponse[]>>({});
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly savingQuestion = signal(false);
  readonly savingQuiz = signal(false);
  readonly publishingQuizId = signal<string | null>(null);
  readonly questionError = signal<string | null>(null);
  readonly quizError = signal<string | null>(null);
  readonly addError = signal<string | null>(null);
  readonly rubricError = signal<string | null>(null);
  readonly editingQuestionId = signal<string | null>(null);
  readonly options = signal<OptionDraft[]>([
    { text: '', correct: true },
    { text: '', correct: false },
  ]);

  questionTitle = '';
  questionType: QuestionType = 'SINGLE_CHOICE';
  questionStatement = '';
  quizTitle = '';
  quizDescription = '';
  quizPassingScore = 60;
  quizDurationMinutes: number | null = null;
  quizMaxAttempts: number | null = null;
  quizFeedbackPolicy: FeedbackPolicy = 'SCORE_ONLY';
  addQuizId = '';
  addQuestionId = '';
  addPoints = 1;
  rubricQuizId = '';
  rubricTitle = '';
  rubricCriterion = '';
  rubricMaxScore = 5;

  private courseId = '';

  ngOnInit(): void {
    this.courseId = this.route.snapshot.paramMap.get('courseId') ?? '';
    void this.loadAll();
  }

  questionTypeLabel(type: QuestionType): string {
    return QUESTION_TYPE_LABELS[type];
  }

  feedbackLabel(policy: FeedbackPolicy): string {
    return FEEDBACK_POLICY_LABELS[policy];
  }

  async loadAll(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const [questions, quizzes] = await Promise.all([
        firstValueFrom(this.api.listQuestions(this.courseId)),
        firstValueFrom(this.api.listQuizzes(this.courseId)),
      ]);
      this.questions.set(questions);
      this.quizzes.set(quizzes);
      if (quizzes.length > 0) {
        this.addQuizId = quizzes[0]?.id ?? '';
        this.rubricQuizId = quizzes[0]?.id ?? '';
        const rubrics = await Promise.all(
          quizzes.map(async (quiz) => {
            try {
              return [quiz.id, await firstValueFrom(this.api.listRubrics(quiz.id))] as const;
            } catch {
              return [quiz.id, []] as const;
            }
          }),
        );
        this.rubricsByQuiz.set(Object.fromEntries(rubrics));
      }
      if (questions.length > 0) {
        this.addQuestionId = questions[0]?.id ?? '';
      }
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  onTypeChange(): void {
    if (this.questionType === 'TRUE_FALSE') {
      this.options.set([
        { text: 'Verdadeiro', correct: true },
        { text: 'Falso', correct: false },
      ]);
    } else if (this.questionType === 'ESSAY') {
      this.options.set([]);
    } else if (this.options().length === 0) {
      this.options.set([
        { text: '', correct: true },
        { text: '', correct: false },
      ]);
    }
  }

  onCorrectChange(index: number): void {
    if (
      (this.questionType === 'SINGLE_CHOICE' || this.questionType === 'TRUE_FALSE') &&
      this.options()[index]?.correct
    ) {
      this.options.update((options) =>
        options.map((option, i) => ({ ...option, correct: i === index })),
      );
    }
  }

  addOption(): void {
    this.options.update((options) => [...options, { text: '', correct: false }]);
  }

  removeOption(index: number): void {
    this.options.update((options) => options.filter((_, i) => i !== index));
  }

  startEdit(question: QuestionResponse): void {
    this.editingQuestionId.set(question.id);
    this.questionTitle = question.title;
    this.questionType = question.type;
    this.questionStatement = question.statement;
    this.options.set(
      question.options.map((option) => ({
        text: option.text,
        correct: option.correct === true,
      })),
    );
    this.questionError.set(null);
  }

  cancelEdit(): void {
    this.editingQuestionId.set(null);
    this.questionTitle = '';
    this.questionType = 'SINGLE_CHOICE';
    this.questionStatement = '';
    this.onTypeChange();
  }

  /** Validação local idêntica à do backend; o servidor revalida tudo. */
  validateOptions(): string | null {
    const type = this.questionType;
    const options = this.options();
    if (type === 'ESSAY') {
      return null;
    }
    if (options.some((option) => option.text.trim() === '')) {
      return 'Preencha o texto de todas as opções.';
    }
    const correctCount = options.filter((option) => option.correct).length;
    if (type === 'TRUE_FALSE' && options.length !== 2) {
      return 'Verdadeiro ou falso exige exatamente 2 opções.';
    }
    if ((type === 'SINGLE_CHOICE' || type === 'TRUE_FALSE') && correctCount !== 1) {
      return 'Marque exatamente uma opção correta.';
    }
    if (type === 'MULTIPLE_CHOICE' && options.length < 2) {
      return 'Múltiplas respostas exige ao menos 2 opções.';
    }
    if (type === 'MULTIPLE_CHOICE' && correctCount < 1) {
      return 'Marque ao menos uma opção correta.';
    }
    if (type === 'SINGLE_CHOICE' && options.length < 2) {
      return 'Múltipla escolha exige ao menos 2 opções.';
    }
    return null;
  }

  async saveQuestion(): Promise<void> {
    this.questionError.set(null);
    if (this.questionTitle.trim() === '' || this.questionStatement.trim() === '') {
      this.questionError.set('Título e enunciado são obrigatórios.');
      return;
    }
    const optionsError = this.validateOptions();
    if (optionsError !== null) {
      this.questionError.set(optionsError);
      return;
    }
    const options: AnswerOptionRequest[] | undefined =
      this.questionType === 'ESSAY'
        ? undefined
        : this.options().map((option, index) => ({
            text: option.text.trim(),
            correct: option.correct,
            position: index,
          }));
    this.savingQuestion.set(true);
    try {
      const editingId = this.editingQuestionId();
      if (editingId !== null) {
        const updated = await firstValueFrom(
          this.api.updateQuestion(editingId, {
            title: this.questionTitle.trim(),
            statement: this.questionStatement.trim(),
            options,
          }),
        );
        this.questions.update((questions) =>
          questions.map((q) => (q.id === updated.id ? updated : q)),
        );
        this.toast.success(`Questão salva como versão ${updated.currentVersion}.`);
      } else {
        const created = await firstValueFrom(
          this.api.createQuestion(this.courseId, {
            title: this.questionTitle.trim(),
            statement: this.questionStatement.trim(),
            type: this.questionType,
            options,
          }),
        );
        this.questions.update((questions) => [...questions, created]);
        this.toast.success('Questão criada.');
      }
      this.cancelEdit();
    } catch (error) {
      this.questionError.set(problemMessage(error));
    } finally {
      this.savingQuestion.set(false);
    }
  }

  async createQuiz(): Promise<void> {
    this.quizError.set(null);
    if (this.quizTitle.trim() === '') {
      this.quizError.set('O título do quiz é obrigatório.');
      return;
    }
    if (this.quizPassingScore < 0 || this.quizPassingScore > 100) {
      this.quizError.set('A nota mínima fica entre 0 e 100.');
      return;
    }
    this.savingQuiz.set(true);
    try {
      const created = await firstValueFrom(
        this.api.createQuiz(this.courseId, {
          title: this.quizTitle.trim(),
          description: this.quizDescription.trim() === '' ? undefined : this.quizDescription.trim(),
          passingScore: this.quizPassingScore,
          durationMinutes: this.quizDurationMinutes ?? undefined,
          maxAttempts: this.quizMaxAttempts ?? undefined,
          feedbackPolicy: this.quizFeedbackPolicy,
        }),
      );
      this.quizzes.update((quizzes) => [...quizzes, created]);
      this.addQuizId = created.id;
      this.rubricQuizId = created.id;
      this.quizTitle = '';
      this.quizDescription = '';
      this.toast.success('Quiz criado como rascunho.');
    } catch (error) {
      this.quizError.set(problemMessage(error));
    } finally {
      this.savingQuiz.set(false);
    }
  }

  async addQuestionToQuiz(): Promise<void> {
    this.addError.set(null);
    if (this.addQuizId === '' || this.addQuestionId === '') {
      this.addError.set('Escolha um quiz e uma questão.');
      return;
    }
    try {
      const updated = await firstValueFrom(
        this.api.addQuizQuestion(this.addQuizId, {
          questionId: this.addQuestionId,
          points: this.addPoints,
        }),
      );
      this.quizzes.update((quizzes) =>
        quizzes.map((quiz) => (quiz.id === updated.id ? updated : quiz)),
      );
      this.toast.success('Questão adicionada ao quiz.');
    } catch (error) {
      this.addError.set(problemMessage(error));
    }
  }

  async publishQuiz(quizId: string): Promise<void> {
    this.publishingQuizId.set(quizId);
    try {
      const published = await firstValueFrom(this.api.publishQuiz(quizId));
      this.quizzes.update((quizzes) =>
        quizzes.map((quiz) => (quiz.id === published.id ? published : quiz)),
      );
      this.toast.success('Quiz publicado.');
    } catch (error) {
      this.toast.error(problemMessage(error));
    } finally {
      this.publishingQuizId.set(null);
    }
  }

  async createRubric(): Promise<void> {
    this.rubricError.set(null);
    if (this.rubricQuizId === '' || this.rubricTitle.trim() === '') {
      this.rubricError.set('Escolha um quiz e informe o título da rubrica.');
      return;
    }
    try {
      const created = await firstValueFrom(
        this.api.createRubric(this.rubricQuizId, {
          title: this.rubricTitle.trim(),
          criteria:
            this.rubricCriterion.trim() === ''
              ? undefined
              : [{ title: this.rubricCriterion.trim(), maxScore: this.rubricMaxScore }],
        }),
      );
      this.rubricsByQuiz.update((byQuiz) => ({
        ...byQuiz,
        [created.quizId]: [...(byQuiz[created.quizId] ?? []), created],
      }));
      this.rubricTitle = '';
      this.rubricCriterion = '';
      this.toast.success('Rubrica criada.');
    } catch (error) {
      this.rubricError.set(problemMessage(error));
    }
  }
}
