import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { SessionService } from '../../core/auth/session.service';
import { ArticlesPageComponent } from '../blog/articles.page';
import { GroupsPageComponent } from '../groups/groups.page';
import { TopicPageComponent } from '../groups/topic.page';
import { MyModerationPageComponent } from '../moderation/my-moderation.page';
import type {
  Article,
  PublicProfile,
  Reply,
  StudyGroup,
  Topic,
} from './data-access/community.models';
import { PostCardComponent } from './components/post-card.component';
import { PublicProfilePageComponent } from './public-profile.page';

const GROUP: StudyGroup = {
  id: 'group-1',
  ownerId: 'user-1',
  name: 'Estudo de Angular',
  description: 'Grupo de estudos',
  visibility: 'PUBLIC',
  courseId: null,
  membersCount: 3,
  myRole: 'OWNER',
  createdAt: '2026-12-12T10:00:00Z',
};

const TOPIC: Topic = {
  id: 'topic-1',
  groupId: 'group-1',
  authorId: 'user-1',
  title: 'Dúvida sobre signals',
  content: 'Como usar computed?',
  status: 'OPEN',
  acceptedReplyId: null,
  repliesCount: 1,
  createdAt: '2026-12-12T10:00:00Z',
  updatedAt: '2026-12-12T10:00:00Z',
};

const REPLY: Reply = {
  id: 'reply-1',
  topicId: 'topic-1',
  authorId: 'user-2',
  content: 'Use computed para derivar estado.',
  status: 'PUBLISHED',
  createdAt: '2026-12-12T11:00:00Z',
  updatedAt: '2026-12-12T11:00:00Z',
};

const ARTICLE: Article = {
  id: 'article-1',
  authorId: 'user-2',
  slug: 'redes-neurais',
  title: 'Redes neurais',
  summary: 'Introdução',
  contentMarkdown: 'Texto',
  status: 'PUBLISHED',
  license: 'CC-BY-4.0',
  tags: ['ia'],
  doi: null,
  bibtex: null,
  version: 1,
  coauthors: [],
  scheduledAt: null,
  publishedAt: '2026-12-12T10:00:00Z',
  createdAt: '2026-12-12T09:00:00Z',
  updatedAt: '2026-12-12T10:00:00Z',
  seo: {
    metaTitle: 'Redes neurais',
    metaDescription: 'Introdução',
    canonicalPath: '/articles/redes-neurais',
    ogType: 'article',
  },
};

const PROFILE: PublicProfile = {
  userId: 'user-2',
  displayName: 'Maria',
  bio: 'Estudante',
  headline: null,
  followersCount: 2,
  followingCount: 1,
  postsCount: 0,
  followedByMe: false,
  blockedByMe: false,
  mutedByMe: false,
};

async function tick(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

function providers(params: Record<string, string> = {}) {
  return [
    provideHttpClient(),
    provideHttpClientTesting(),
    provideRouter([]),
    {
      provide: ActivatedRoute,
      useValue: {
        snapshot: { paramMap: convertToParamMap(params), queryParamMap: convertToParamMap({}) },
      },
    },
  ];
}

function authenticateAs(userId: string): void {
  const session = TestBed.inject(SessionService);
  session.status.set('authenticated');
  session.user.set({ id: userId, email: 'a@example.com', displayName: 'A', roles: ['STUDENT'] });
}

describe('GroupsPageComponent (W10)', () => {
  it('lista grupos, busca, cria grupo e limpa a busca', async () => {
    await TestBed.configureTestingModule({
      imports: [GroupsPageComponent],
      providers: providers(),
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(GroupsPageComponent);
    fixture.detectChanges();
    http.expectOne((req) => req.url === '/api/v1/groups').flush([GROUP]);
    await tick();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Estudo de Angular');
    expect(fixture.componentInstance.roleLabel('OWNER')).toBe('dono');
    expect(fixture.componentInstance.roleLabel('MODERATOR')).toBe('moderador');
    expect(fixture.componentInstance.roleLabel('MEMBER')).toBe('membro');

    fixture.componentInstance.query = 'angular';
    const searching = fixture.componentInstance.search();
    http.expectOne((req) => req.url === '/api/v1/groups/search').flush([GROUP]);
    http.expectOne((req) => req.url === '/api/v1/topics/search').flush([TOPIC]);
    await searching;
    expect(fixture.componentInstance.searched()).toBe(true);
    expect(fixture.componentInstance.topics()).toHaveLength(1);

    fixture.componentInstance.name = 'Novo grupo';
    fixture.componentInstance.description = 'Descrição';
    const creating = fixture.componentInstance.createGroup();
    const createRequest = http.expectOne(
      (req) => req.url === '/api/v1/groups' && req.method === 'POST',
    );
    expect(createRequest.request.body).toEqual({
      name: 'Novo grupo',
      description: 'Descrição',
      visibility: 'PUBLIC',
    });
    createRequest.flush({ ...GROUP, id: 'group-2', name: 'Novo grupo' });
    await creating;
    expect(fixture.componentInstance.groups()[0].name).toBe('Novo grupo');

    const clearing = fixture.componentInstance.clearSearch();
    http.expectOne((req) => req.url === '/api/v1/groups').flush([GROUP]);
    await clearing;
    expect(fixture.componentInstance.searched()).toBe(false);
    http.verify();
  });

  it('exibe erro honesto quando a API falha', async () => {
    await TestBed.configureTestingModule({
      imports: [GroupsPageComponent],
      providers: providers(),
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(GroupsPageComponent);
    fixture.detectChanges();
    http
      .expectOne((req) => req.url === '/api/v1/groups')
      .flush({ detail: 'Comunidade indisponível.' }, { status: 503, statusText: 'Unavailable' });
    await tick();
    expect(fixture.componentInstance.error()).toContain('Comunidade indisponível.');
    http.verify();
  });
});

describe('ArticlesPageComponent (W10)', () => {
  it('lista artigos por cursor, filtra por tag e não duplica', async () => {
    await TestBed.configureTestingModule({
      imports: [ArticlesPageComponent],
      providers: providers(),
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(ArticlesPageComponent);
    fixture.detectChanges();
    http
      .expectOne((req) => req.url === '/api/v1/articles')
      .flush({ items: [ARTICLE], nextCursor: 'cursor-2' });
    await tick();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Redes neurais');

    const more = fixture.componentInstance.load(false);
    const request = http.expectOne((req) => req.url === '/api/v1/articles');
    expect(request.request.params.get('cursor')).toBe('cursor-2');
    request.flush({
      items: [ARTICLE, { ...ARTICLE, id: 'article-2', slug: 'outro', title: 'Outro' }],
      nextCursor: null,
    });
    await more;
    expect(fixture.componentInstance.articles().map((a) => a.id)).toEqual([
      'article-1',
      'article-2',
    ]);

    fixture.componentInstance.tag = 'ia';
    const filtering = fixture.componentInstance.searchTag();
    const filterRequest = http.expectOne((req) => req.url === '/api/v1/articles');
    expect(filterRequest.request.params.get('tag')).toBe('ia');
    filterRequest.flush({ items: [ARTICLE], nextCursor: null });
    await filtering;
    expect(fixture.componentInstance.articles()).toHaveLength(1);
    http.verify();
  });
});

describe('MyModerationPageComponent (W10)', () => {
  it('lista denúncias e ações e envia recurso', async () => {
    await TestBed.configureTestingModule({
      imports: [MyModerationPageComponent],
      providers: providers(),
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(MyModerationPageComponent);
    fixture.detectChanges();
    http
      .expectOne((req) => req.url === '/api/v1/me/reports')
      .flush([
        {
          id: 'report-1',
          caseId: 'case-1',
          targetType: 'POST',
          targetId: 'post-1',
          targetReference: null,
          reason: 'SPAM',
          details: null,
          caseStatus: 'OPEN',
          createdAt: '2026-12-12T10:00:00Z',
        },
      ]);
    const action = {
      actionId: 'action-1',
      caseId: 'case-2',
      targetType: 'POST' as const,
      targetId: 'post-2',
      targetReference: null,
      action: 'HIDE_CONTENT' as const,
      reason: 'Spam',
      createdAt: '2026-12-12T10:00:00Z',
    };
    http.expectOne((req) => req.url === '/api/v1/me/moderation/actions').flush([action]);
    await tick();
    fixture.detectChanges();
    expect(fixture.componentInstance.reports()).toHaveLength(1);
    expect(fixture.componentInstance.caseStatusLabel(fixture.componentInstance.reports()[0])).toBe(
      'aberto',
    );
    expect(
      fixture.componentInstance.reasonLabel(fixture.componentInstance.reports()[0]),
    ).toBeTruthy();
    expect(fixture.componentInstance.actionLabel(action)).toBeTruthy();

    fixture.componentInstance.appealReasons['case-2'] = 'Foi engano';
    const appealing = fixture.componentInstance.appeal(action);
    const request = http.expectOne((req) => req.url === '/api/v1/me/moderation/appeals');
    expect(request.request.body).toEqual({ caseId: 'case-2', reason: 'Foi engano' });
    request.flush({ id: 'appeal-1', caseId: 'case-2', status: 'OPEN' });
    await appealing;
    expect(fixture.componentInstance.appealReasons['case-2']).toBe('');
    http.verify();
  });
});

describe('TopicPageComponent (W10)', () => {
  it('carrega tópico e respostas, responde, aceita resposta e fecha', async () => {
    await TestBed.configureTestingModule({
      imports: [TopicPageComponent],
      providers: providers({ topicId: 'topic-1' }),
    }).compileComponents();
    authenticateAs('user-1');
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(TopicPageComponent);
    fixture.detectChanges();
    http.expectOne((req) => req.url === '/api/v1/topics/topic-1').flush(TOPIC);
    await tick();
    http
      .expectOne((req) => req.url === '/api/v1/topics/topic-1/replies')
      .flush({ items: [REPLY], nextCursor: null });
    http.expectOne((req) => req.url === '/api/v1/groups/group-1').flush(GROUP);
    await tick();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Dúvida sobre signals');
    expect(element.textContent).toContain('Use computed para derivar estado.');
    expect(fixture.componentInstance.isTopicAuthor()).toBe(true);
    expect(fixture.componentInstance.canModerateGroup()).toBe(true);

    fixture.componentInstance.newReply = 'Obrigado!';
    const replying = fixture.componentInstance.createReply();
    http
      .expectOne((req) => req.url === '/api/v1/topics/topic-1/replies' && req.method === 'POST')
      .flush({ ...REPLY, id: 'reply-2', authorId: 'user-1', content: 'Obrigado!' });
    await replying;
    expect(fixture.componentInstance.replies()).toHaveLength(2);

    const accepting = fixture.componentInstance.setAccepted('reply-1');
    http
      .expectOne((req) => req.url === '/api/v1/topics/topic-1/accepted-reply')
      .flush({ ...TOPIC, acceptedReplyId: 'reply-1' });
    await accepting;
    expect(fixture.componentInstance.topic()?.acceptedReplyId).toBe('reply-1');

    fixture.componentInstance.startEditTopic();
    expect(fixture.componentInstance.editingTopic()).toBe(true);
    fixture.componentInstance.editTitle = 'Título novo';
    const saving = fixture.componentInstance.saveTopic();
    http
      .expectOne((req) => req.url === '/api/v1/topics/topic-1' && req.method === 'PATCH')
      .flush({ ...TOPIC, title: 'Título novo' });
    await saving;
    expect(fixture.componentInstance.topic()?.title).toBe('Título novo');

    const closing = fixture.componentInstance.close();
    http
      .expectOne((req) => req.url === '/api/v1/topics/topic-1/close')
      .flush({ ...TOPIC, status: 'CLOSED' });
    await closing;
    expect(fixture.componentInstance.topic()?.status).toBe('CLOSED');
    http.verify();
  });

  it('404 mostra tópico não encontrado sem vazar erro técnico', async () => {
    await TestBed.configureTestingModule({
      imports: [TopicPageComponent],
      providers: providers({ topicId: 'topic-x' }),
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(TopicPageComponent);
    fixture.detectChanges();
    http
      .expectOne((req) => req.url === '/api/v1/topics/topic-x')
      .flush({ detail: 'não existe' }, { status: 404, statusText: 'Not Found' });
    await tick();
    expect(fixture.componentInstance.notFound()).toBe(true);
    expect(fixture.componentInstance.error()).toBeNull();
    http.verify();
  });
});

describe('PublicProfilePageComponent (W10)', () => {
  it('carrega perfil e posts e alterna seguir/silenciar/bloquear', async () => {
    await TestBed.configureTestingModule({
      imports: [PublicProfilePageComponent],
      providers: providers({ userId: 'user-2' }),
    }).compileComponents();
    authenticateAs('user-1');
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(PublicProfilePageComponent);
    fixture.detectChanges();
    await tick();
    http.expectOne((req) => req.url === '/api/v1/users/user-2/profile').flush(PROFILE);
    await tick();
    http
      .expectOne((req) => req.url === '/api/v1/users/user-2/posts')
      .flush({ items: [], nextCursor: null });
    await tick();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Maria');
    expect(fixture.componentInstance.isOwn()).toBe(false);

    const following = fixture.componentInstance.toggleFollow();
    http
      .expectOne((req) => req.url === '/api/v1/users/user-2/follow' && req.method === 'PUT')
      .flush({ following: true, blocked: false, muted: false });
    await following;
    expect(fixture.componentInstance.profile()?.followedByMe).toBe(true);

    const muting = fixture.componentInstance.toggleMute();
    http
      .expectOne((req) => req.url === '/api/v1/users/user-2/mute' && req.method === 'PUT')
      .flush({ following: true, blocked: false, muted: true });
    await muting;
    expect(fixture.componentInstance.profile()?.mutedByMe).toBe(true);

    const blocking = fixture.componentInstance.toggleBlock();
    http
      .expectOne((req) => req.url === '/api/v1/users/user-2/block' && req.method === 'PUT')
      .flush({ following: false, blocked: true, muted: true });
    await blocking;
    expect(fixture.componentInstance.profile()?.blockedByMe).toBe(true);
    http.verify();
  });

  it('perfil próprio salva nome/headline/bio pelo contrato real', async () => {
    await TestBed.configureTestingModule({
      imports: [PublicProfilePageComponent],
      providers: providers({ userId: 'user-1' }),
    }).compileComponents();
    authenticateAs('user-1');
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(PublicProfilePageComponent);
    fixture.detectChanges();
    await tick();
    http
      .expectOne((req) => req.url === '/api/v1/users/user-1/profile')
      .flush({ ...PROFILE, userId: 'user-1', displayName: 'João' });
    await tick();
    http
      .expectOne((req) => req.url === '/api/v1/users/user-1/posts')
      .flush({ items: [], nextCursor: null });
    await tick();
    expect(fixture.componentInstance.isOwn()).toBe(true);

    fixture.componentInstance.displayName = 'João Vitor';
    fixture.componentInstance.headline = 'Engenheiro';
    const saving = fixture.componentInstance.saveProfile();
    const request = http.expectOne((req) => req.url === '/api/v1/me/profile');
    expect(request.request.body.displayName).toBe('João Vitor');
    request.flush({ ...PROFILE, userId: 'user-1', displayName: 'João Vitor' });
    await saving;
    expect(fixture.componentInstance.profile()?.displayName).toBe('João Vitor');
    http.verify();
  });
});

describe('PostCardComponent (W10)', () => {
  const POST = {
    id: 'post-1',
    authorId: 'user-1',
    authorDisplayName: 'João',
    content: 'Olá <script>alert(1)</script>',
    kind: 'TEXT' as const,
    codeLanguage: null,
    visibility: 'PUBLIC' as const,
    status: 'PUBLISHED' as const,
    sharedType: null,
    sharedReference: null,
    reactionCounts: { LIKE: 2 },
    myReactions: [] as const,
    commentCount: 1,
    savedByMe: false,
    createdAt: '2026-12-12T10:00:00Z',
    updatedAt: '2026-12-12T10:00:00Z',
  };

  async function setup(post = POST) {
    await TestBed.configureTestingModule({
      imports: [PostCardComponent],
      providers: providers(),
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(PostCardComponent);
    fixture.componentRef.setInput('post', post);
    fixture.componentRef.setInput('currentUserId', 'user-1');
    fixture.componentRef.setInput('authenticated', true);
    const changed: unknown[] = [];
    const removed: string[] = [];
    fixture.componentInstance.changed.subscribe((value) => changed.push(value));
    fixture.componentInstance.removed.subscribe((value) => removed.push(value));
    fixture.detectChanges();
    return { http, fixture, changed, removed };
  }

  it('renderiza sem XSS e alterna reação e salvar emitindo changed', async () => {
    const { http, fixture, changed } = await setup();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('script')).toBeNull();
    expect(fixture.componentInstance.isOwn()).toBe(true);
    expect(fixture.componentInstance.visibilityLabel()).toBe('público');
    expect(fixture.componentInstance.reactionLabel('LIKE')).toBe('Curtir');

    const reacting = fixture.componentInstance.toggleReaction('LIKE');
    http
      .expectOne((req) => req.url === '/api/v1/posts/post-1/reactions/LIKE' && req.method === 'PUT')
      .flush({ ...POST, myReactions: ['LIKE'], reactionCounts: { LIKE: 3 } });
    await reacting;
    expect(changed).toHaveLength(1);

    const saving = fixture.componentInstance.toggleSave();
    http
      .expectOne((req) => req.url === '/api/v1/posts/post-1/save' && req.method === 'PUT')
      .flush({ ...POST, savedByMe: true });
    await saving;
    expect(changed).toHaveLength(2);
    http.verify();
  });

  it('edita, comenta, remove comentário e remove o post', async () => {
    const { http, fixture, changed, removed } = await setup();
    fixture.componentInstance.startEdit();
    expect(fixture.componentInstance.editing()).toBe(true);
    fixture.componentInstance.editContent = 'Texto novo';
    const saving = fixture.componentInstance.saveEdit();
    const editRequest = http.expectOne(
      (req) => req.url === '/api/v1/posts/post-1' && req.method === 'PATCH',
    );
    expect(editRequest.request.body.content).toBe('Texto novo');
    editRequest.flush({ ...POST, content: 'Texto novo' });
    await saving;
    expect(fixture.componentInstance.editing()).toBe(false);

    const opening = fixture.componentInstance.toggleComments();
    http
      .expectOne((req) => req.url === '/api/v1/posts/post-1/comments' && req.method === 'GET')
      .flush({
        items: [
          {
            id: 'comment-1',
            postId: 'post-1',
            authorId: 'user-2',
            authorDisplayName: 'Maria',
            content: 'Bom post',
            status: 'PUBLISHED',
            createdAt: '2026-12-12T11:00:00Z',
            updatedAt: '2026-12-12T11:00:00Z',
          },
        ],
        nextCursor: null,
      });
    await opening;
    expect(fixture.componentInstance.comments()).toHaveLength(1);

    fixture.componentInstance.newComment = 'Valeu!';
    const commenting = fixture.componentInstance.addComment();
    http
      .expectOne((req) => req.url === '/api/v1/posts/post-1/comments' && req.method === 'POST')
      .flush({
        id: 'comment-2',
        postId: 'post-1',
        authorId: 'user-1',
        authorDisplayName: 'João',
        content: 'Valeu!',
        status: 'PUBLISHED',
        createdAt: '2026-12-12T12:00:00Z',
        updatedAt: '2026-12-12T12:00:00Z',
      });
    await commenting;
    expect(fixture.componentInstance.comments()).toHaveLength(2);
    expect(changed.length).toBeGreaterThan(0);

    const removingComment = fixture.componentInstance.removeComment(
      fixture.componentInstance.comments()[0],
    );
    http
      .expectOne(
        (req) => req.url === '/api/v1/posts/post-1/comments/comment-1' && req.method === 'DELETE',
      )
      .flush(null);
    await removingComment;
    expect(fixture.componentInstance.comments()).toHaveLength(1);

    const removing = fixture.componentInstance.remove();
    http
      .expectOne((req) => req.url === '/api/v1/posts/post-1' && req.method === 'DELETE')
      .flush(null);
    await removing;
    expect(removed).toEqual(['post-1']);
    http.verify();
  });
});
