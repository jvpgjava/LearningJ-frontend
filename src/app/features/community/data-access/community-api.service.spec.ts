import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CommunityApiService } from './community-api.service';
import { mergeById } from './community.models';

describe('CommunityApiService (contrato F06)', () => {
  let api: CommunityApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(CommunityApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('feed usa cursor opaco e limit', () => {
    api.feed('cursor-abc').subscribe();
    const request = http.expectOne((req) => req.url === '/api/v1/feed');
    expect(request.request.params.get('cursor')).toBe('cursor-abc');
    expect(request.request.params.get('limit')).toBe('20');
    request.flush({ items: [], nextCursor: null });
  });

  it('compartilhar exige opt-in no corpo real', () => {
    api
      .createPost({
        content: 'oi',
        sharedType: 'COURSE',
        sharedReference: 'angular-do-zero',
        shareOptIn: true,
      })
      .subscribe();
    const request = http.expectOne('/api/v1/posts');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      content: 'oi',
      sharedType: 'COURSE',
      sharedReference: 'angular-do-zero',
      shareOptIn: true,
    });
    request.flush({});
  });

  it('reação/salvar/seguir/bloquear/silenciar são PUT/DELETE idempotentes', () => {
    api.react('p1', 'LIKE').subscribe();
    http.expectOne('/api/v1/posts/p1/reactions/LIKE').flush({});
    api.removeReaction('p1', 'LIKE').subscribe();
    const unreact = http.expectOne('/api/v1/posts/p1/reactions/LIKE');
    expect(unreact.request.method).toBe('DELETE');
    unreact.flush({});
    api.savePost('p1').subscribe();
    http.expectOne('/api/v1/posts/p1/save').flush({});
    api.follow('u1').subscribe();
    http.expectOne('/api/v1/users/u1/follow').flush({});
    api.block('u1').subscribe();
    http.expectOne('/api/v1/users/u1/block').flush({});
    api.mute('u1').subscribe();
    http.expectOne('/api/v1/users/u1/mute').flush({});
  });

  it('artigos públicos por tag/slug; criador lista (não página) e revisão', () => {
    api.listArticles('angular').subscribe();
    const list = http.expectOne((req) => req.url === '/api/v1/articles');
    expect(list.request.params.get('tag')).toBe('angular');
    list.flush({ items: [], nextCursor: null });
    api.articleBySlug('meu-artigo').subscribe();
    http.expectOne('/api/v1/articles/meu-artigo').flush({});
    api.myArticles().subscribe();
    http.expectOne('/api/v1/creator/articles').flush([]);
    api.reviewQueue().subscribe();
    http.expectOne('/api/v1/creator/articles/review-queue').flush([]);
    api.reviewArticle('a1', 'APPROVE', 'ok').subscribe();
    const review = http.expectOne('/api/v1/creator/articles/a1/review');
    expect(review.request.body).toEqual({ decision: 'APPROVE', note: 'ok' });
    review.flush({});
    api.publishArticle('a1', '2026-12-20T10:00:00.000Z').subscribe();
    const publish = http.expectOne('/api/v1/creator/articles/a1/publish');
    expect(publish.request.body).toEqual({ scheduledAt: '2026-12-20T10:00:00.000Z' });
    publish.flush({});
  });

  it('grupos/tópicos: busca, membership, solução aceita com replyId null', () => {
    api.searchGroups('java').subscribe();
    const search = http.expectOne((req) => req.url === '/api/v1/groups/search');
    expect(search.request.params.get('q')).toBe('java');
    search.flush([]);
    api.joinGroup('g1').subscribe();
    http.expectOne('/api/v1/groups/g1/membership').flush({});
    api.setAcceptedReply('t1', null).subscribe();
    const accepted = http.expectOne('/api/v1/topics/t1/accepted-reply');
    expect(accepted.request.method).toBe('PUT');
    expect(accepted.request.body).toEqual({ replyId: null });
    accepted.flush({});
  });

  it('denúncia, recurso e ação de moderação com corpos reais', () => {
    api.report({ targetType: 'POST', targetId: 'p1', reason: 'SPAM' }).subscribe();
    const report = http.expectOne('/api/v1/reports');
    expect(report.request.body).toEqual({ targetType: 'POST', targetId: 'p1', reason: 'SPAM' });
    report.flush({});
    api.appeal('c1', 'contexto educacional').subscribe();
    const appeal = http.expectOne('/api/v1/me/moderation/appeals');
    expect(appeal.request.body).toEqual({ caseId: 'c1', reason: 'contexto educacional' });
    appeal.flush({});
    api.moderationCases('OPEN').subscribe();
    const cases = http.expectOne((req) => req.url === '/api/v1/admin/moderation/cases');
    expect(cases.request.params.get('status')).toBe('OPEN');
    cases.flush([]);
    api.moderationAction('c1', 'HIDE_CONTENT', 'spam').subscribe();
    const action = http.expectOne('/api/v1/admin/moderation/cases/c1/actions');
    expect(action.request.body).toEqual({ action: 'HIDE_CONTENT', reason: 'spam' });
    action.flush({});
    api.decideAppeal('ap1', 'OVERTURNED').subscribe();
    const decision = http.expectOne('/api/v1/admin/moderation/appeals/ap1/decision');
    expect(decision.request.body.decision).toBe('OVERTURNED');
    decision.flush({});
  });
});

describe('mergeById', () => {
  it('não repete itens entre páginas do cursor', () => {
    expect(mergeById([{ id: '1' }, { id: '2' }], [{ id: '2' }, { id: '3' }])).toEqual([
      { id: '1' },
      { id: '2' },
      { id: '3' },
    ]);
  });
});
