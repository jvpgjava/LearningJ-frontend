import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { contrastFailures, contrastReport } from '../data-access/theme-contract';
import {
  COLOR_KEYS,
  COLOR_LABELS,
  FONT_FAMILIES,
  FONT_LABELS,
  type AssetKey,
  type RemoteThemeTokens,
  type ThemeColors,
} from '../data-access/theme.models';

const ASSET_KEYS: readonly AssetKey[] = ['LOGO', 'HERO_PATTERN', 'SEASONAL_BADGE'];

/** Editor tipado de tokens: só campos do contrato, sem CSS/URL/fonte livre. */
@Component({
  selector: 'app-token-editor',
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <fieldset class="editor">
      <legend>{{ title() }}</legend>
      <div class="colors">
        @for (key of colorKeys; track key) {
          <label class="color-field">
            {{ colorLabel(key) }}
            <span class="color-inputs">
              <input
                type="color"
                [name]="idPrefix() + '-' + key + '-picker'"
                [ngModel]="colorValue(key)"
                (ngModelChange)="setColor(key, $event)"
                [attr.aria-label]="'Seletor de cor: ' + colorLabel(key)"
              />
              <input
                class="field-input hex"
                [name]="idPrefix() + '-' + key"
                [ngModel]="tokens().colors[key]"
                (ngModelChange)="setColor(key, $event)"
                pattern="#[0-9a-fA-F]{6}"
                maxlength="7"
                [attr.aria-invalid]="isHex(tokens().colors[key]) ? null : 'true'"
              />
            </span>
          </label>
        }
      </div>

      <div class="grid">
        <label>
          Fonte (allowlist)
          <select
            class="field-select"
            [name]="idPrefix() + '-font'"
            [ngModel]="tokens().typography.fontFamily"
            (ngModelChange)="patchTypography('fontFamily', $event)"
          >
            @for (font of fonts; track font) {
              <option [value]="font">{{ fontLabel(font) }}</option>
            }
          </select>
        </label>
        <label>
          Tamanho base (14–20 px)
          <input
            class="field-input"
            type="number"
            min="14"
            max="20"
            [name]="idPrefix() + '-base-size'"
            [ngModel]="tokens().typography.baseFontSizePx"
            (ngModelChange)="patchTypography('baseFontSizePx', $event)"
          />
        </label>
        <label>
          Escala tipográfica (1,1–1,6)
          <input
            class="field-input"
            type="number"
            min="1.1"
            max="1.6"
            step="0.05"
            [name]="idPrefix() + '-scale'"
            [ngModel]="tokens().typography.scaleRatio"
            (ngModelChange)="patchTypography('scaleRatio', $event)"
          />
        </label>
        <label>
          Peso dos títulos (400–900)
          <input
            class="field-input"
            type="number"
            min="400"
            max="900"
            step="100"
            [name]="idPrefix() + '-weight'"
            [ngModel]="tokens().typography.headingWeight"
            (ngModelChange)="patchTypography('headingWeight', $event)"
          />
        </label>
        <label>
          Unidade de espaçamento (2–12 px)
          <input
            class="field-input"
            type="number"
            min="2"
            max="12"
            [name]="idPrefix() + '-spacing'"
            [ngModel]="tokens().spacing.unitPx"
            (ngModelChange)="patchSpacing('unitPx', $event)"
          />
        </label>
        <label>
          Densidade
          <select
            class="field-select"
            [name]="idPrefix() + '-density'"
            [ngModel]="tokens().spacing.density"
            (ngModelChange)="patchSpacing('density', $event)"
          >
            <option value="COMFORTABLE">Confortável</option>
            <option value="COMPACT">Compacta</option>
          </select>
        </label>
        <label>
          Raio pequeno (0–32 px)
          <input
            class="field-input"
            type="number"
            min="0"
            max="32"
            [name]="idPrefix() + '-radius-sm'"
            [ngModel]="tokens().radius.smallPx"
            (ngModelChange)="patchRadius('smallPx', $event)"
          />
        </label>
        <label>
          Raio médio (0–32 px)
          <input
            class="field-input"
            type="number"
            min="0"
            max="32"
            [name]="idPrefix() + '-radius-md'"
            [ngModel]="tokens().radius.mediumPx"
            (ngModelChange)="patchRadius('mediumPx', $event)"
          />
        </label>
        <label>
          Raio grande (0–48 px)
          <input
            class="field-input"
            type="number"
            min="0"
            max="48"
            [name]="idPrefix() + '-radius-lg'"
            [ngModel]="tokens().radius.largePx"
            (ngModelChange)="patchRadius('largePx', $event)"
          />
        </label>
        <label>
          Duração do movimento (0–600 ms)
          <input
            class="field-input"
            type="number"
            min="0"
            max="600"
            step="50"
            [name]="idPrefix() + '-duration'"
            [ngModel]="tokens().motion.durationMs"
            (ngModelChange)="patchMotion('durationMs', $event)"
          />
        </label>
        <label>
          Curva do movimento
          <select
            class="field-select"
            [name]="idPrefix() + '-easing'"
            [ngModel]="tokens().motion.easing"
            (ngModelChange)="patchMotion('easing', $event)"
          >
            <option value="LINEAR">Linear</option>
            <option value="EASE_IN">Ease-in</option>
            <option value="EASE_OUT">Ease-out</option>
            <option value="EASE_IN_OUT">Ease-in-out</option>
          </select>
        </label>
        <label class="check">
          <input
            type="checkbox"
            [name]="idPrefix() + '-motion-enabled'"
            [ngModel]="tokens().motion.enabled"
            (ngModelChange)="patchMotion('enabled', $event)"
          />
          Movimento ativado
        </label>
      </div>

      <div class="grid">
        @for (assetKey of assetKeys; track assetKey) {
          <label>
            Asset {{ assetKey }} (id interno, sem URL)
            <input
              class="field-input"
              [name]="idPrefix() + '-asset-' + assetKey"
              [ngModel]="assetId(assetKey)"
              (ngModelChange)="setAsset(assetKey, $event)"
              pattern="[a-z0-9][a-z0-9-]{0,63}"
              maxlength="64"
              placeholder="vazio = sem asset"
            />
          </label>
        }
      </div>

      <div
        class="preview"
        [style.background]="safeColor(tokens().colors.background)"
        [style.color]="safeColor(tokens().colors.text)"
        [style.border-color]="safeColor(tokens().colors.border)"
        [style.border-radius.px]="tokens().radius.largePx"
      >
        <strong>Prévia local — {{ title() }}</strong>
        <p [style.color]="safeColor(tokens().colors.mutedText)">
          Texto secundário sobre o fundo do tema.
        </p>
        <span
          class="preview-button"
          [style.background]="safeColor(tokens().colors.primary)"
          [style.color]="safeColor(tokens().colors.onPrimary)"
          [style.border-radius.px]="tokens().radius.mediumPx"
        >
          Botão primário
        </span>
        <span [style.color]="safeColor(tokens().colors.accent)"> Destaque</span>
      </div>

      @if (failures().length > 0) {
        <p class="notice notice-error" role="alert">
          Contraste insuficiente: {{ failures().join('; ') }}. O servidor também rejeita.
        </p>
      } @else {
        <p class="muted">
          Contraste local: texto {{ ratio(report().textOnBackground) }} · secundário
          {{ ratio(report().mutedOnBackground) }} · sobre primária
          {{ ratio(report().onPrimaryOnPrimary) }} · primária
          {{ ratio(report().primaryOnBackground) }} · destaque
          {{ ratio(report().accentOnBackground) }}
        </p>
      }
    </fieldset>
  `,
  styles: `
    .editor {
      display: grid;
      gap: var(--space-4);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      padding: var(--space-4);
      background: var(--color-surface);
      min-width: 0;
    }
    .editor legend {
      font-weight: 700;
      padding: 0 var(--space-2);
    }
    .colors {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(11rem, 100%), 1fr));
      gap: var(--space-3);
    }
    .color-field,
    .grid label {
      display: grid;
      gap: var(--space-1);
      font-size: 0.92rem;
    }
    .color-inputs {
      display: flex;
      gap: var(--space-2);
      align-items: center;
    }
    .color-inputs input[type='color'] {
      width: 2.75rem;
      height: 2.75rem;
      padding: 0.15rem;
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-md);
      background: var(--color-surface-raised);
      flex-shrink: 0;
    }
    .hex {
      font-family: var(--font-mono);
      text-transform: uppercase;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(13rem, 100%), 1fr));
      gap: var(--space-3);
    }
    .check {
      display: flex !important;
      align-items: center;
      gap: var(--space-2);
    }
    .preview {
      border: 1px solid;
      padding: var(--space-4);
    }
    .preview-button {
      display: inline-block;
      padding: var(--space-2) var(--space-4);
      font-weight: 700;
    }
  `,
})
export class TokenEditorComponent {
  readonly title = input.required<string>();
  readonly idPrefix = input.required<string>();
  readonly tokens = input.required<RemoteThemeTokens>();
  readonly tokensChange = output<RemoteThemeTokens>();

  protected readonly colorKeys = COLOR_KEYS;
  protected readonly fonts = FONT_FAMILIES;
  protected readonly assetKeys = ASSET_KEYS;

  colorLabel(key: keyof ThemeColors): string {
    return COLOR_LABELS[key];
  }

  fontLabel(font: (typeof FONT_FAMILIES)[number]): string {
    return FONT_LABELS[font];
  }

  isHex(value: string): boolean {
    return /^#[0-9a-fA-F]{6}$/.test(value);
  }

  safeColor(value: string): string {
    return this.isHex(value) ? value : 'transparent';
  }

  colorValue(key: keyof ThemeColors): string {
    const value = this.tokens().colors[key];
    return this.isHex(value) ? value : '#000000';
  }

  report() {
    const tokens = this.tokens();
    const fallback = { ...tokens.colors };
    for (const key of COLOR_KEYS) {
      if (!this.isHex(fallback[key])) fallback[key] = '#000000';
    }
    return contrastReport({ ...tokens, colors: fallback });
  }

  failures(): string[] {
    return contrastFailures(this.report());
  }

  ratio(value: number): string {
    return `${value.toFixed(2).replace('.', ',')}:1`;
  }

  assetId(key: AssetKey): string {
    return this.tokens().assets.find((asset) => asset.key === key)?.assetId ?? '';
  }

  setColor(key: keyof ThemeColors, value: string): void {
    const tokens = this.tokens();
    this.tokensChange.emit({ ...tokens, colors: { ...tokens.colors, [key]: value } });
  }

  patchTypography(field: string, value: unknown): void {
    const tokens = this.tokens();
    this.tokensChange.emit({
      ...tokens,
      typography: { ...tokens.typography, [field]: value },
    });
  }

  patchSpacing(field: string, value: unknown): void {
    const tokens = this.tokens();
    this.tokensChange.emit({ ...tokens, spacing: { ...tokens.spacing, [field]: value } });
  }

  patchRadius(field: string, value: unknown): void {
    const tokens = this.tokens();
    this.tokensChange.emit({ ...tokens, radius: { ...tokens.radius, [field]: value } });
  }

  patchMotion(field: string, value: unknown): void {
    const tokens = this.tokens();
    this.tokensChange.emit({ ...tokens, motion: { ...tokens.motion, [field]: value } });
  }

  setAsset(key: AssetKey, value: string): void {
    const tokens = this.tokens();
    const rest = tokens.assets.filter((asset) => asset.key !== key);
    const trimmed = value.trim();
    this.tokensChange.emit({
      ...tokens,
      assets: trimmed ? [...rest, { key, assetId: trimmed }] : rest,
    });
  }
}
