import { TestBed } from '@angular/core/testing';
import { SafeMarkdownComponent } from './components/safe-markdown.component';
import { parseInline, parseMarkdown, safeHref } from './safe-markdown';

describe('safeHref', () => {
  it('aceita http/https/mailto e caminho interno', () => {
    expect(safeHref('https://example.com')).toBe('https://example.com');
    expect(safeHref('http://example.com')).toBe('http://example.com');
    expect(safeHref('mailto:a@example.com')).toBe('mailto:a@example.com');
    expect(safeHref('/cursos/angular')).toBe('/cursos/angular');
  });

  it('rejeita esquemas perigosos e protocol-relative', () => {
    expect(safeHref('javascript:alert(1)')).toBeNull();
    expect(safeHref('JaVaScRiPt:alert(1)')).toBeNull();
    expect(safeHref('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(safeHref('vbscript:msgbox')).toBeNull();
    expect(safeHref('//evil.example.com')).toBeNull();
  });
});

describe('parseMarkdown / parseInline', () => {
  it('parseia títulos, listas, código, citação e LaTeX como texto', () => {
    const blocks = parseMarkdown(
      '# Título\n\nTexto **forte** e $x^2$.\n\n- um\n- dois\n\n```ts\nconst a = 1;\n```\n\n$$E=mc^2$$\n\n> citação',
    );
    expect(blocks.map((block) => block.kind)).toEqual([
      'heading',
      'paragraph',
      'list',
      'code',
      'math',
      'quote',
    ]);
  });

  it('link perigoso vira texto, link seguro vira âncora', () => {
    expect(parseInline('[clique](javascript:alert(1))')).toEqual([
      { kind: 'text', text: 'clique' },
    ]);
    expect(parseInline('[site](https://example.com)')).toEqual([
      { kind: 'link', text: 'site', href: 'https://example.com' },
    ]);
  });

  it('imagem não é carregada: vira texto alternativo', () => {
    expect(parseInline('![gato](https://evil.example.com/x.png)')).toEqual([
      { kind: 'text', text: '[imagem: gato]' },
    ]);
  });
});

describe('SafeMarkdownComponent (XSS persistido/refletido)', () => {
  async function render(content: string): Promise<HTMLElement> {
    await TestBed.configureTestingModule({ imports: [SafeMarkdownComponent] }).compileComponents();
    const fixture = TestBed.createComponent(SafeMarkdownComponent);
    fixture.componentRef.setInput('content', content);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('script embutido vira texto inerte, sem elemento script', async () => {
    const element = await render('Olá <script>alert(1)</script> mundo');
    expect(element.querySelector('script')).toBeNull();
    expect(element.textContent).toContain('<script>alert(1)</script>');
  });

  it('onerror e iframe não criam elementos nem handlers', async () => {
    const element = await render(
      '<img src=x onerror="alert(1)"> <iframe src="https://evil.example.com"></iframe>',
    );
    expect(element.querySelector('img')).toBeNull();
    expect(element.querySelector('iframe')).toBeNull();
    expect(element.querySelector('[onerror]')).toBeNull();
    expect(element.innerHTML).toContain('&lt;img');
    expect(element.textContent).toContain('onerror');
  });

  it('link javascript: não vira âncora clicável', async () => {
    const element = await render('[clique aqui](javascript:alert(document.cookie))');
    expect(element.querySelector('a')).toBeNull();
    expect(element.textContent).toContain('clique aqui');
  });

  it('renderiza Markdown legítimo e LaTeX como código', async () => {
    const element = await render('## Seção\n\nVeja **isto** e $a+b$.\n\n[curso](/cursos/x)');
    expect(element.querySelector('h2')?.textContent).toContain('Seção');
    expect(element.querySelector('strong')?.textContent).toBe('isto');
    expect(element.querySelector('code')?.textContent).toBe('a+b');
    expect(element.querySelector('a')?.getAttribute('href')).toBe('/cursos/x');
    expect(element.querySelector('a')?.getAttribute('rel')).toContain('noopener');
  });
});
