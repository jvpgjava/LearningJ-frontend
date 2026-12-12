import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { parseMarkdown, type InlineSegment } from '../safe-markdown';

/** Renderiza Markdown/LaTeX de usuário sem innerHTML (ver safe-markdown.ts). */
@Component({
  selector: 'app-safe-markdown',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (block of blocks(); track $index) {
      @switch (block.kind) {
        @case ('heading') {
          @if (block.level === 2) {
            <h2>
              <ng-container *ngTemplateOutlet="inline; context: { $implicit: block.segments }" />
            </h2>
          } @else if (block.level === 3) {
            <h3>
              <ng-container *ngTemplateOutlet="inline; context: { $implicit: block.segments }" />
            </h3>
          } @else {
            <h4>
              <ng-container *ngTemplateOutlet="inline; context: { $implicit: block.segments }" />
            </h4>
          }
        }
        @case ('paragraph') {
          <p><ng-container *ngTemplateOutlet="inline; context: { $implicit: block.segments }" /></p>
        }
        @case ('quote') {
          <blockquote>
            <ng-container *ngTemplateOutlet="inline; context: { $implicit: block.segments }" />
          </blockquote>
        }
        @case ('list') {
          @if (block.ordered) {
            <ol>
              @for (item of block.items; track $index) {
                <li><ng-container *ngTemplateOutlet="inline; context: { $implicit: item }" /></li>
              }
            </ol>
          } @else {
            <ul>
              @for (item of block.items; track $index) {
                <li><ng-container *ngTemplateOutlet="inline; context: { $implicit: item }" /></li>
              }
            </ul>
          }
        }
        @case ('code') {
          <pre><code>{{ block.text }}</code></pre>
        }
        @case ('math') {
          <p class="math">
            <code>{{ block.text }}</code>
          </p>
        }
        @case ('rule') {
          <hr />
        }
      }
    }
    <ng-template #inline let-segments>
      @for (segment of segments; track $index) {
        @switch (segment.kind) {
          @case ('strong') {
            <strong>{{ segment.text }}</strong>
          }
          @case ('em') {
            <em>{{ segment.text }}</em>
          }
          @case ('code') {
            <code>{{ segment.text }}</code>
          }
          @case ('math') {
            <code class="math-inline">{{ segment.text }}</code>
          }
          @case ('link') {
            <a [href]="segment.href" rel="noopener noreferrer nofollow">{{ segment.text }}</a>
          }
          @default {
            {{ segment.text }}
          }
        }
      }
    </ng-template>
  `,
  styles: `
    pre {
      overflow-x: auto;
      padding: 0.75rem 1rem;
      border-radius: var(--radius-md);
      background: var(--color-surface);
    }
    blockquote {
      margin-left: 0;
      padding-left: 1rem;
      border-left: 3px solid var(--color-border-strong);
      color: var(--color-text-muted);
    }
    .math {
      text-align: center;
    }
  `,
  imports: [NgTemplateOutlet],
})
export class SafeMarkdownComponent {
  readonly content = input.required<string>();
  readonly blocks = computed(() => parseMarkdown(this.content()));
}

export type { InlineSegment };
