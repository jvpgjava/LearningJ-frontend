import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { formatDatePtBr } from '../../shared/format-date';
import { CourseCardComponent } from '../../shared/ui/course-card/course-card.component';
import { CourseCoverComponent } from '../../shared/ui/course-card/course-cover.component';
import { CommunityApiService } from '../community/data-access/community-api.service';
import type { Article } from '../community/data-access/community.models';
import { CatalogApiService } from '../education/data-access/catalog-api.service';
import type { Category, CourseSummary } from '../education/data-access/education.models';

@Component({
  selector: 'app-home-page',
  imports: [RouterLink, CourseCardComponent, CourseCoverComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="hero">
      <div class="hero-copy">
        <p class="eyebrow">Plataforma educacional aberta</p>
        <h1>Aprenda de graça, sem paywall</h1>
        <p class="lead">
          Cursos completos com materiais, avaliações, certificado, trilhas guiadas, desafios de
          programação e um tutor de IA ao seu lado — gratuitos para sempre.
        </p>
        <form class="search-pill hero-search" role="search" (submit)="search($event)">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.8-3.8" stroke-linecap="round" />
          </svg>
          <label class="visually-hidden" for="busca-home">Buscar cursos</label>
          <input
            id="busca-home"
            name="query"
            type="search"
            placeholder="Busque por Angular, Python, SQL…"
            autocomplete="off"
          />
          <button type="submit" class="btn btn-primary">Buscar</button>
        </form>
        @if (categories().length > 0) {
          <ul class="chip-row popular" aria-label="Categorias populares">
            @for (category of categories().slice(0, 5); track category.id) {
              <li>
                <a class="chip" routerLink="/cursos" [queryParams]="{ category: category.slug }">
                  {{ category.name }}
                </a>
              </li>
            }
          </ul>
        }
      </div>
      <div class="hero-visual" aria-hidden="true">
        @for (course of courses().slice(0, 4); track course.id) {
          <div class="hero-tile">
            <app-course-cover
              [title]="course.title"
              [slug]="course.slug"
              [coverUrl]="course.coverUrl"
            />
            <p>{{ course.title }}</p>
          </div>
        } @empty {
          <div class="hero-tile skeleton-block"></div>
          <div class="hero-tile skeleton-block"></div>
          <div class="hero-tile skeleton-block"></div>
          <div class="hero-tile skeleton-block"></div>
        }
      </div>
    </section>

    <ul class="value-strip" aria-label="Por que estudar na LearningJ">
      <li>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          aria-hidden="true"
        >
          <path
            d="M12 3v18M7 7.5c0-1.4 2.2-2.5 5-2.5s5 1.1 5 2.5-2.2 2.5-5 2.5-5 1.1-5 2.5 2.2 2.5 5 2.5 5-1.1 5-2.5"
            stroke-linecap="round"
          />
        </svg>
        <div>
          <strong>100% gratuito</strong
          ><span>Sem paywall, sem teste grátis que vira cobrança.</span>
        </div>
      </li>
      <li>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          aria-hidden="true"
        >
          <circle cx="12" cy="9" r="6" />
          <path d="m8.5 14-2 7 5.5-3 5.5 3-2-7" stroke-linejoin="round" />
        </svg>
        <div>
          <strong>Certificado verificável</strong
          ><span>Ao concluir, com código público de verificação.</span>
        </div>
      </li>
      <li>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          aria-hidden="true"
        >
          <path
            d="M12 3l1.8 4.6L18 9l-4.2 1.4L12 15l-1.8-4.6L6 9l4.2-1.4Z"
            stroke-linejoin="round"
          />
          <path
            d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9Z"
            stroke-linejoin="round"
          />
        </svg>
        <div>
          <strong>Tutor de IA com fontes</strong
          ><span>Respostas ao lado do conteúdo, citando o material.</span>
        </div>
      </li>
      <li>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          aria-hidden="true"
        >
          <circle cx="9" cy="8" r="3.5" />
          <path
            d="M2.5 20c.8-3.2 3.4-5 6.5-5s5.7 1.8 6.5 5M16 5.2a3.5 3.5 0 0 1 0 6.1M18.5 15.4c1.6.7 2.7 2.2 3.1 4.6"
            stroke-linecap="round"
          />
        </svg>
        <div>
          <strong>Comunidade que estuda junto</strong
          ><span>Feed, grupos, fóruns e blog de autores.</span>
        </div>
      </li>
    </ul>

    <section aria-labelledby="titulo-destaques">
      <div class="section-head">
        <div>
          <h2 id="titulo-destaques">Cursos em destaque</h2>
          <p>Publicados por professores, pesquisadores e autores da comunidade.</p>
        </div>
        <a class="see-all" routerLink="/cursos">Ver todos os cursos →</a>
      </div>
      @if (loadingCourses()) {
        <div class="course-grid" aria-label="Carregando cursos">
          @for (item of [1, 2, 3, 4]; track item) {
            <div class="skeleton-card">
              <div class="skeleton-block skeleton-cover"></div>
              <div class="skeleton-block skeleton-line"></div>
              <div class="skeleton-block skeleton-line short"></div>
            </div>
          }
        </div>
      } @else if (courses().length === 0) {
        <div class="empty-state">
          <h3>Os primeiros cursos estão a caminho</h3>
          <p>
            Ainda não há cursos publicados para mostrar aqui. Explore o catálogo ou comece a
            publicar o seu no Creator Studio.
          </p>
          <a class="btn btn-primary" routerLink="/cursos">Explorar o catálogo</a>
        </div>
      } @else {
        <ul class="course-grid">
          @for (course of courses(); track course.id) {
            <li><app-course-card [course]="course" /></li>
          }
        </ul>
      }
    </section>

    @if (categories().length > 0) {
      <section aria-labelledby="titulo-categorias">
        <div class="section-head">
          <div>
            <h2 id="titulo-categorias">Explore por categoria</h2>
            <p>Do primeiro código ao projeto completo, no seu ritmo.</p>
          </div>
        </div>
        <ul class="category-grid">
          @for (category of categories(); track category.id) {
            <li>
              <a
                class="category-card"
                routerLink="/cursos"
                [queryParams]="{ category: category.slug }"
              >
                <span class="category-mark" aria-hidden="true">{{ category.name.charAt(0) }}</span>
                <span>{{ category.name }}</span>
                <span class="category-arrow" aria-hidden="true">→</span>
              </a>
            </li>
          }
        </ul>
      </section>
    }

    <section aria-labelledby="titulo-niveis">
      <div class="section-head">
        <div>
          <h2 id="titulo-niveis">Comece pelo seu nível</h2>
          <p>Não importa de onde você parte: há um próximo passo esperando.</p>
        </div>
      </div>
      <ul class="level-grid">
        <li>
          <a class="level-card" routerLink="/cursos" [queryParams]="{ level: 'BEGINNER' }">
            <strong>Iniciante</strong>
            <span>Primeiros passos, sem pré-requisitos e sem pressa.</span>
          </a>
        </li>
        <li>
          <a class="level-card" routerLink="/cursos" [queryParams]="{ level: 'INTERMEDIATE' }">
            <strong>Intermediário</strong>
            <span>Para quem já programa e quer construir projetos reais.</span>
          </a>
        </li>
        <li>
          <a class="level-card" routerLink="/cursos" [queryParams]="{ level: 'ADVANCED' }">
            <strong>Avançado</strong>
            <span>Profundidade técnica, algoritmos e arquitetura.</span>
          </a>
        </li>
      </ul>
    </section>

    <section class="paths-banner" aria-labelledby="titulo-trilhas">
      <div>
        <p class="eyebrow">Trilhas e desafios</p>
        <h2 id="titulo-trilhas">Um caminho guiado, não uma pilha de aulas</h2>
        <p>
          Trilhas ordenam os cursos na sequência certa e a Code Arena transforma teoria em prática
          com desafios de programação e correção automática.
        </p>
        <div class="banner-actions">
          <a class="btn btn-primary" routerLink="/trilhas">Ver trilhas</a>
          <a class="btn btn-secondary" routerLink="/app/desafios">Ir para a Code Arena</a>
        </div>
      </div>
      <ol class="path-steps" aria-hidden="true">
        <li><span>1</span> Fundamentos</li>
        <li><span>2</span> Projeto guiado</li>
        <li><span>3</span> Desafios e avaliação</li>
        <li><span>4</span> Certificado</li>
      </ol>
    </section>

    @if (articles().length > 0) {
      <section aria-labelledby="titulo-artigos">
        <div class="section-head">
          <div>
            <h2 id="titulo-artigos">Do blog da comunidade</h2>
            <p>Artigos de quem estuda, ensina e pesquisa na LearningJ.</p>
          </div>
          <a class="see-all" routerLink="/artigos">Ver todos os artigos →</a>
        </div>
        <ul class="article-grid">
          @for (article of articles(); track article.id) {
            <li>
              <article class="article-card">
                <p class="article-meta">
                  {{ formatDate(article.publishedAt ?? article.scheduledAt) }}
                  @if (article.tags.length) {
                    · {{ article.tags[0] }}
                  }
                </p>
                <h3>
                  <a [routerLink]="['/artigos', article.slug]">{{ article.title }}</a>
                </h3>
                @if (article.summary) {
                  <p class="article-summary">{{ article.summary }}</p>
                }
                <p class="article-license">{{ article.license }}</p>
              </article>
            </li>
          }
        </ul>
      </section>
    }

    <section class="final-cta" aria-labelledby="titulo-cta">
      <h2 id="titulo-cta">Seu próximo passo começa agora — e custa zero</h2>
      <p>
        Crie sua conta, matricule-se em um curso e estude com certificado, tutor de IA e uma
        comunidade inteira ao seu lado.
      </p>
      <div class="banner-actions center">
        <a class="btn btn-primary" routerLink="/entrar">Começar grátis</a>
        <a class="btn btn-secondary" routerLink="/cursos">Explorar cursos</a>
      </div>
    </section>
  `,
  styles: `
    .hero {
      display: grid;
      grid-template-columns: minmax(0, 1.08fr) minmax(0, 0.92fr);
      gap: clamp(1.5rem, 4vw, 3.5rem);
      align-items: center;
      padding: clamp(1.75rem, 4.5vw, 3.25rem);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      background:
        radial-gradient(36rem 20rem at 88% -10%, rgb(56 189 248 / 0.28), transparent 65%),
        var(--gradient-hero);
      box-shadow: var(--shadow-lg);
      overflow: hidden;
    }
    .hero h1 {
      max-width: 15ch;
      margin-bottom: 1rem;
      font-size: clamp(2.3rem, 5.2vw, 3.7rem);
      line-height: 1.08;
    }
    .hero .lead {
      max-width: 34rem;
    }
    .hero-search {
      max-width: 34rem;
      margin-top: 1.6rem;
      padding: 0.3rem;
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-pill);
      background: var(--color-surface);
      box-shadow: var(--shadow-md);
    }
    .hero-search input {
      border: none;
      background: transparent;
      min-height: 2.9rem;
    }
    .hero-search input:focus {
      outline: none;
    }
    .hero-search:focus-within {
      border-color: var(--color-focus);
      outline: 3px solid var(--color-focus);
      outline-offset: 1px;
    }
    .hero-search .btn {
      flex-shrink: 0;
      border-radius: var(--radius-pill);
      padding-inline: 1.5rem;
    }
    .popular {
      margin-top: 1.1rem;
    }
    .hero-visual {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1rem;
    }
    .hero-tile {
      overflow: hidden;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-surface-raised);
      box-shadow: var(--shadow-md);
    }
    .hero-tile:nth-child(2) {
      transform: translateY(1.1rem);
    }
    .hero-tile:nth-child(3) {
      transform: translateY(-0.4rem);
    }
    .hero-tile p {
      margin: 0;
      padding: 0.6rem 0.85rem 0.75rem;
      font-size: 0.92rem;
      font-weight: 700;
      line-height: 1.35;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .hero-tile.skeleton-block {
      aspect-ratio: 4 / 3;
    }
    .value-strip {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(15rem, 100%), 1fr));
      gap: 1rem;
      margin: 1.5rem 0 0;
      padding: 0;
      list-style: none;
    }
    .value-strip li {
      display: flex;
      gap: 0.85rem;
      padding: 1.05rem 1.15rem;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-surface);
    }
    .value-strip svg {
      flex-shrink: 0;
      width: 1.7rem;
      height: 1.7rem;
      color: var(--color-primary);
    }
    .value-strip strong {
      display: block;
      line-height: 1.35;
    }
    .value-strip span {
      color: var(--color-text-muted);
      font-size: 0.9rem;
      line-height: 1.45;
    }
    .course-grid,
    .article-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(17.5rem, 100%), 1fr));
      gap: 1.1rem;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .skeleton-cover {
      aspect-ratio: 16 / 9;
    }
    .skeleton-line {
      height: 1rem;
      margin: 0.9rem 1rem 0;
      border-radius: var(--radius-sm);
    }
    .skeleton-line.short {
      width: 55%;
      margin-bottom: 1.1rem;
    }
    .category-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(15rem, 100%), 1fr));
      gap: 0.9rem;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .category-card {
      display: flex;
      align-items: center;
      gap: 0.85rem;
      min-height: 4.2rem;
      padding: 0.85rem 1.05rem;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-surface-raised);
      color: var(--color-text);
      font-weight: 700;
      text-decoration: none;
      transition:
        border-color var(--motion-duration) var(--motion-easing),
        transform var(--motion-duration) var(--motion-easing);
    }
    .category-card:hover {
      border-color: var(--color-primary);
      transform: translateY(-2px);
    }
    .category-mark {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 2.5rem;
      height: 2.5rem;
      flex-shrink: 0;
      border-radius: 0.65rem;
      background: var(--gradient-brand);
      color: var(--color-on-primary);
      font-size: 1.15rem;
      font-weight: 800;
    }
    .category-arrow {
      margin-left: auto;
      color: var(--color-primary);
    }
    .level-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr));
      gap: 1rem;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .level-card {
      display: block;
      height: 100%;
      padding: 1.4rem;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: linear-gradient(150deg, var(--color-surface-raised), var(--color-surface));
      color: var(--color-text);
      text-decoration: none;
      transition:
        border-color var(--motion-duration) var(--motion-easing),
        transform var(--motion-duration) var(--motion-easing);
    }
    .level-card:hover {
      border-color: var(--color-primary);
      transform: translateY(-3px);
    }
    .level-card strong {
      display: block;
      margin-bottom: 0.4rem;
      font-size: 1.3rem;
      color: var(--color-primary);
    }
    .level-card span {
      color: var(--color-text-muted);
    }
    .paths-banner {
      display: grid;
      grid-template-columns: minmax(0, 1.2fr) minmax(0, 0.8fr);
      gap: clamp(1.5rem, 4vw, 3rem);
      align-items: center;
      margin-top: 3.25rem;
      padding: clamp(1.75rem, 4vw, 2.75rem);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      background:
        radial-gradient(28rem 16rem at 0% 0%, rgb(34 211 238 / 0.2), transparent 65%),
        var(--color-surface);
    }
    .paths-banner h2 {
      margin: 0 0 0.75rem;
      max-width: 22ch;
    }
    .paths-banner p {
      max-width: 36rem;
      color: var(--color-text-muted);
    }
    .banner-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
      margin-top: 1.35rem;
    }
    .banner-actions.center {
      justify-content: center;
    }
    .path-steps {
      display: grid;
      gap: 0.7rem;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .path-steps li {
      display: flex;
      align-items: center;
      gap: 0.85rem;
      padding: 0.85rem 1.05rem;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-surface-raised);
      font-weight: 700;
    }
    .path-steps span {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 2rem;
      height: 2rem;
      border-radius: 50%;
      background: var(--gradient-brand);
      color: var(--color-on-primary);
      font-weight: 800;
    }
    .article-card {
      position: relative;
      display: flex;
      flex-direction: column;
      height: 100%;
      padding: 1.3rem;
      border: 1px solid var(--color-border);
      border-top: 4px solid var(--color-primary);
      border-radius: var(--radius-md);
      background: var(--color-surface-raised);
      transition:
        transform var(--motion-duration) var(--motion-easing),
        box-shadow var(--motion-duration) var(--motion-easing);
    }
    .article-card:hover {
      transform: translateY(-3px);
      box-shadow: var(--shadow-lg);
    }
    .article-meta {
      margin: 0 0 0.5rem;
      color: var(--color-primary);
      font-size: 0.82rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    .article-card h3 {
      margin: 0 0 0.55rem;
      font-size: 1.12rem;
      line-height: 1.4;
    }
    .article-card h3 a {
      color: var(--color-text);
      text-decoration: none;
    }
    .article-card h3 a::after {
      content: '';
      position: absolute;
      inset: 0;
    }
    .article-summary {
      color: var(--color-text-muted);
      font-size: 0.94rem;
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .article-license {
      margin: auto 0 0;
      padding-top: 0.75rem;
      color: var(--color-text-muted);
      font-size: 0.8rem;
    }
    .final-cta {
      margin-top: 3.25rem;
      padding: clamp(2rem, 5vw, 3.25rem);
      border-radius: var(--radius-lg);
      background:
        radial-gradient(30rem 18rem at 50% -20%, rgb(125 211 252 / 0.35), transparent 65%),
        var(--gradient-hero);
      border: 1px solid var(--color-border);
      text-align: center;
    }
    .final-cta h2 {
      margin: 0 auto 0.75rem;
      max-width: 26ch;
    }
    .final-cta p {
      max-width: 38rem;
      margin: 0 auto;
      color: var(--color-text-muted);
    }
    @media (max-width: 940px) {
      .hero,
      .paths-banner {
        grid-template-columns: 1fr;
      }
      .hero-visual {
        max-width: 34rem;
      }
    }
    @media (max-width: 560px) {
      .hero {
        padding: 1.5rem 1.15rem;
      }
      .hero-search .btn {
        padding-inline: 1rem;
      }
      .hero-tile:nth-child(2),
      .hero-tile:nth-child(3) {
        transform: none;
      }
    }
  `,
})
export class HomePageComponent implements OnInit {
  private readonly catalog = inject(CatalogApiService);
  private readonly community = inject(CommunityApiService);
  private readonly router = inject(Router);

  protected readonly formatDate = formatDatePtBr;
  readonly courses = signal<readonly CourseSummary[]>([]);
  readonly categories = signal<readonly Category[]>([]);
  readonly articles = signal<readonly Article[]>([]);
  readonly loadingCourses = signal(true);

  ngOnInit(): void {
    void this.load();
  }

  search(event: SubmitEvent): void {
    event.preventDefault();
    const query =
      new FormData(event.target as HTMLFormElement).get('query')?.toString().trim() ?? '';
    void this.router.navigate(['/cursos'], { queryParams: query ? { query } : {} });
  }

  private async load(): Promise<void> {
    try {
      const page = await firstValueFrom(this.catalog.listCourses({ size: 8, sort: 'createdAt' }));
      this.courses.set(page.items);
    } catch {
      this.courses.set([]);
    } finally {
      this.loadingCourses.set(false);
    }
    try {
      this.categories.set(await firstValueFrom(this.catalog.listCategories()));
    } catch {
      this.categories.set([]);
    }
    try {
      const page = await firstValueFrom(this.community.listArticles());
      this.articles.set(page.items.slice(0, 3));
    } catch {
      this.articles.set([]);
    }
  }
}
