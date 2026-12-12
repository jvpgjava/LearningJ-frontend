import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * Capa visual do curso. Sem imagem externa: gradiente + padrão SVG +
 * monograma derivados do título/slug, na paleta JJNex. Se o contrato
 * trouxer coverUrl real, ela é usada.
 */
@Component({
  selector: 'app-course-cover',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="cover variant-{{ variant() }}" aria-hidden="true">
      @if (coverUrl()) {
        <img [src]="coverUrl()" alt="" loading="lazy" />
      } @else {
        <svg class="pattern" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice">
          <circle cx="272" cy="18" r="86" fill="rgb(255 255 255 / 0.08)" />
          <circle cx="272" cy="18" r="54" fill="rgb(255 255 255 / 0.08)" />
          <circle cx="36" cy="168" r="62" fill="rgb(0 0 0 / 0.16)" />
          <path
            d="M0 148 L64 116 L128 140 L192 104 L256 128 L320 92"
            fill="none"
            stroke="rgb(125 211 252 / 0.55)"
            stroke-width="2.5"
          />
          <g fill="rgb(255 255 255 / 0.35)">
            @for (dot of dots; track $index) {
              <circle [attr.cx]="dot[0]" [attr.cy]="dot[1]" r="2.4" />
            }
          </g>
        </svg>
        <span class="monogram">{{ monogram() }}</span>
        <span class="glyph">{{ glyph() }}</span>
      }
      @if (badge()) {
        <span class="cover-badge">{{ badge() }}</span>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    .cover {
      position: relative;
      aspect-ratio: 16 / 9;
      overflow: hidden;
      background: linear-gradient(128deg, #0b2a52 0%, #0369a1 58%, #22d3ee 135%);
      color: #fff;
    }
    .variant-1 {
      background: linear-gradient(128deg, #081c3a 0%, #155e9c 55%, #38bdf8 130%);
    }
    .variant-2 {
      background: linear-gradient(128deg, #06283d 0%, #0e7490 58%, #2dd4bf 135%);
    }
    .variant-3 {
      background: linear-gradient(128deg, #101d4d 0%, #2b4acb 58%, #38bdf8 135%);
    }
    .variant-4 {
      background: linear-gradient(128deg, #0a1830 0%, #0369a1 52%, #818cf8 140%);
    }
    .variant-5 {
      background: linear-gradient(128deg, #04263b 0%, #0284c7 55%, #67e8f9 135%);
    }
    .cover img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .pattern {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
    }
    .monogram {
      position: absolute;
      left: 1rem;
      bottom: 0.55rem;
      font-size: 2.6rem;
      font-weight: 800;
      letter-spacing: -0.04em;
      line-height: 1;
      text-shadow: 0 2px 14px rgb(0 0 0 / 0.45);
    }
    .glyph {
      position: absolute;
      right: 0.9rem;
      bottom: 0.7rem;
      padding: 0.18rem 0.55rem;
      border: 1px solid rgb(255 255 255 / 0.45);
      border-radius: var(--radius-pill);
      background: rgb(5 13 31 / 0.45);
      font-family: var(--font-mono);
      font-size: 0.78rem;
      font-weight: 700;
    }
    .cover-badge {
      position: absolute;
      top: 0.7rem;
      right: 0.7rem;
      padding: 0.16rem 0.6rem;
      border-radius: var(--radius-pill);
      background: #fff;
      color: #075985;
      font-size: 0.76rem;
      font-weight: 800;
      letter-spacing: 0.02em;
      box-shadow: 0 2px 10px rgb(0 0 0 / 0.35);
    }
  `,
})
export class CourseCoverComponent {
  readonly title = input.required<string>();
  readonly slug = input('');
  readonly coverUrl = input<string | null>(null);
  readonly badge = input<string | null>(null);

  readonly dots: readonly (readonly [number, number])[] = [
    [228, 118],
    [248, 118],
    [268, 118],
    [288, 118],
    [228, 138],
    [248, 138],
    [268, 138],
    [288, 138],
    [228, 158],
    [248, 158],
    [268, 158],
    [288, 158],
  ];

  readonly variant = computed(() => hash(this.slug() || this.title()) % 6);

  readonly monogram = computed(() => {
    const words = this.title()
      .replace(/[^\p{L}\p{N} ]/gu, ' ')
      .split(/\s+/)
      .filter((word) => word.length > 2);
    const letters = (words.length ? words : [this.title()])
      .slice(0, 2)
      .map((word) => word.charAt(0).toUpperCase())
      .join('');
    return letters || 'LJ';
  });

  readonly glyph = computed(() => {
    const text = `${this.slug()} ${this.title()}`.toLowerCase();
    if (/sql|banco|dados relacionais|postgres/.test(text)) return 'SQL';
    if (/python|pandas|estat|machine|ia\b|intelig/.test(text)) return '</>';
    if (/android|kotlin|mobile|ios|flutter/.test(text)) return '{ }';
    if (/algoritm|estrutura/.test(text)) return 'O(n)';
    if (/java|spring|api|backend/.test(text)) return 'API';
    if (/angular|react|frontend|web|javascript|typescript/.test(text)) return '</>';
    return 'LJ';
  });
}

function hash(value: string): number {
  let result = 0;
  for (let index = 0; index < value.length; index++) {
    result = (result * 31 + value.charCodeAt(index)) >>> 0;
  }
  return result;
}
