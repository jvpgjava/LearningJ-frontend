import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CreatorChallengesPageComponent } from './creator-challenges.page';

const CONTENT = {
  title: 'Soma',
  difficulty: 'EASY',
  tags: ['aritmética'],
  objectives: ['Ler entrada'],
  statement: 'Some dois números.',
  constraints: ['Inteiros'],
  inputContract: 'Dois inteiros',
  outputContract: 'A soma',
  examples: [{ input: '1 2', output: '3' }],
  starterCode: { JAVA: 'class Main {}' },
  referenceSolution: { language: 'JAVA', code: 'class Main { /* solução */ }' },
  publicTests: [{ name: 'exemplo', input: '1 2', expectedOutput: '3' }],
  hiddenTests: [{ name: 'oculto', input: '4 5', expectedOutput: '9' }],
  expectedComplexity: 'O(1)',
  hints: ['Use Scanner'],
  rationale: 'Aquecimento',
};

const MANAGE = {
  id: 'ch-1',
  ownerId: 'user-1',
  status: 'DRAFT',
  version: 1,
  publishedVersion: null,
  validationStatus: 'NOT_VALIDATED',
  validatedVersion: null,
  content: CONTENT,
  timeLimitMs: 2000,
  memoryLimitMb: 256,
  maxCodeBytes: 65536,
  executionEnabled: false,
};

async function tick(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

describe('CreatorChallengesPageComponent', () => {
  let http: HttpTestingController;

  async function setup(challenges: unknown[] = [MANAGE]) {
    await TestBed.configureTestingModule({
      imports: [CreatorChallengesPageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(CreatorChallengesPageComponent);
    fixture.detectChanges();
    http.expectOne('/api/v1/creator/challenges?limit=50').flush(challenges);
    await tick();
    http.expectOne('/api/v1/creator/ai-drafts?limit=50').flush([
      {
        id: 'draft-1',
        kind: 'CHALLENGE',
        status: 'DRAFT',
        challengeId: 'ch-1',
        content: { title: 'Soma IA' },
      },
    ]);
    await tick();
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => http.verify());

  it('lista desafios e ai-drafts com aviso do gate R04', async () => {
    const fixture = await setup();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('gate R04');
    expect(text).toContain('Soma');
    expect(text).toContain('Não validado');
    expect(text).toContain('Soma IA');
  });

  it('validar e publicar exibem 503/409 honestos', async () => {
    const fixture = await setup();
    const component = fixture.componentInstance;
    const validating = component.validate(component.challenges()[0]);
    http
      .expectOne('/api/v1/creator/challenges/ch-1/validate')
      .flush(
        { title: 'Disabled', status: 503, code: 'challenge_execution_disabled' },
        { status: 503, statusText: 'Service Unavailable' },
      );
    await validating;
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Execução de código desativada',
    );

    const publishing = component.publish(component.challenges()[0]);
    http
      .expectOne('/api/v1/creator/challenges/ch-1/publish')
      .flush(
        { title: 'Conflict', status: 409, code: 'challenge_validation_required' },
        { status: 409, statusText: 'Conflict' },
      );
    await publishing;
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'validação aprovada da versão atual',
    );
  });

  it('cria desafio a partir do formulário e edita gerando nova versão', async () => {
    const fixture = await setup([]);
    const component = fixture.componentInstance;
    component.title = 'Soma';
    component.tagsText = 'aritmética';
    component.objectivesText = 'Ler entrada';
    component.statement = 'Some dois números.';
    component.constraintsText = 'Inteiros';
    component.inputContract = 'Dois inteiros';
    component.outputContract = 'A soma';
    component.examplesText = JSON.stringify(CONTENT.examples);
    component.starterCode.set('class Main {}');
    component.referenceCode.set('class Main { /* solução */ }');
    component.publicTestsText = JSON.stringify(CONTENT.publicTests);
    component.hiddenTestsText = JSON.stringify(CONTENT.hiddenTests);
    component.hintsText = 'Use Scanner';
    component.rationale = 'Aquecimento';

    const saving = component.save();
    const createRequest = http.expectOne('/api/v1/creator/challenges');
    expect(createRequest.request.method).toBe('POST');
    expect(createRequest.request.body.content.hiddenTests).toEqual(CONTENT.hiddenTests);
    expect(createRequest.request.body.content.referenceSolution.language).toBe('JAVA');
    createRequest.flush(MANAGE, { status: 201, statusText: 'Created' });
    await tick();
    http.expectOne('/api/v1/creator/challenges?limit=50').flush([MANAGE]);
    await tick();
    http.expectOne('/api/v1/creator/ai-drafts?limit=50').flush([]);
    await saving;

    component.edit(component.challenges()[0]);
    expect(component.editingId()).toBe('ch-1');
    expect(component.hiddenTestsText).toContain('oculto');
    const updating = component.save();
    const updateRequest = http.expectOne('/api/v1/creator/challenges/ch-1');
    expect(updateRequest.request.method).toBe('PUT');
    updateRequest.flush({ ...MANAGE, version: 2 });
    await tick();
    http.expectOne('/api/v1/creator/challenges?limit=50').flush([{ ...MANAGE, version: 2 }]);
    await tick();
    http.expectOne('/api/v1/creator/ai-drafts?limit=50').flush([]);
    await updating;
    expect(component.editingId()).toBeNull();
  });

  it('rejeita JSON inválido no formulário sem chamar a API', async () => {
    const fixture = await setup([]);
    const component = fixture.componentInstance;
    component.examplesText = 'não é json';
    await component.save();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('lista JSON');
  });

  it('envia para revisão e revisa', async () => {
    const fixture = await setup();
    const component = fixture.componentInstance;
    const submitting = component.submitForReview(component.challenges()[0]);
    http
      .expectOne('/api/v1/creator/challenges/ch-1/submit-review')
      .flush({ ...MANAGE, status: 'IN_REVIEW' });
    await tick();
    http
      .expectOne('/api/v1/creator/challenges?limit=50')
      .flush([{ ...MANAGE, status: 'IN_REVIEW' }]);
    await tick();
    http.expectOne('/api/v1/creator/ai-drafts?limit=50').flush([]);
    await submitting;
    expect(component.challenges()[0].status).toBe('IN_REVIEW');
  });
});
