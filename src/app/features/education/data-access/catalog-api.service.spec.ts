import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { CatalogApiService } from './catalog-api.service';

const SUMMARY = {
  id: 'course-1',
  slug: 'angular-do-zero',
  title: 'Angular do zero',
  description: 'Aprenda Angular.',
  level: 'BEGINNER',
  workloadHours: 20,
  coverUrl: null,
  ownerId: 'user-1',
  status: 'PUBLISHED',
  version: 3,
};

const DETAIL = {
  ...SUMMARY,
  categorySlug: 'programacao',
  objectives: ['Criar componentes'],
  prerequisites: [],
  tags: [{ id: 'tag-1', slug: 'angular', name: 'Angular' }],
  modules: [
    {
      id: 'mod-1',
      title: 'Introdução',
      position: 0,
      version: 1,
      lessons: [
        {
          id: 'les-1',
          title: 'Boas-vindas',
          position: 0,
          kind: 'TEXT',
          version: 1,
          blocks: [{ id: 'blk-1', kind: 'TEXT', content: 'Olá.', position: 0 }],
        },
      ],
    },
  ],
  scheduledAt: null,
};

describe('CatalogApiService', () => {
  let service: CatalogApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CatalogApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('lista cursos publicados com filtros e paginação do contrato real', async () => {
    const result = firstValueFrom(
      service.listCourses({
        query: 'angular',
        category: 'programacao',
        tag: 'angular',
        level: 'BEGINNER',
        sort: 'title',
        page: 1,
        size: 10,
      }),
    );
    const request = http.expectOne(
      (req) =>
        req.url === '/api/v1/courses' &&
        req.params.get('query') === 'angular' &&
        req.params.get('category') === 'programacao' &&
        req.params.get('tag') === 'angular' &&
        req.params.get('level') === 'BEGINNER' &&
        req.params.get('sort') === 'title' &&
        req.params.get('page') === '1' &&
        req.params.get('size') === '10',
    );
    expect(request.request.method).toBe('GET');
    request.flush({ items: [SUMMARY], total: 1, page: 1, size: 10 });
    await expect(result).resolves.toEqual({ items: [SUMMARY], total: 1, page: 1, size: 10 });
  });

  it('lista cursos sem filtros quando nenhum filtro é informado', async () => {
    const result = firstValueFrom(service.listCourses());
    const request = http.expectOne('/api/v1/courses');
    expect(request.request.params.keys()).toEqual([]);
    request.flush({ items: [], total: 0, page: 0, size: 20 });
    await expect(result).resolves.toMatchObject({ total: 0 });
  });

  it('busca o detalhe do curso pelo slug com módulos, aulas e blocos', async () => {
    const result = firstValueFrom(service.getCourse('angular-do-zero'));
    http.expectOne('/api/v1/courses/angular-do-zero').flush(DETAIL);
    await expect(result).resolves.toMatchObject({
      slug: 'angular-do-zero',
      modules: [
        {
          lessons: [{ blocks: [{ kind: 'TEXT', content: 'Olá.' }] }],
        },
      ],
    });
  });

  it('lista categorias e tags', async () => {
    const categories = firstValueFrom(service.listCategories());
    http
      .expectOne('/api/v1/categories')
      .flush([{ id: 'cat-1', slug: 'programacao', name: 'Programação' }]);
    await expect(categories).resolves.toEqual([
      { id: 'cat-1', slug: 'programacao', name: 'Programação' },
    ]);

    const tags = firstValueFrom(service.listTags());
    http.expectOne('/api/v1/tags').flush([{ id: 'tag-1', slug: 'angular', name: 'Angular' }]);
    await expect(tags).resolves.toEqual([{ id: 'tag-1', slug: 'angular', name: 'Angular' }]);
  });
});
