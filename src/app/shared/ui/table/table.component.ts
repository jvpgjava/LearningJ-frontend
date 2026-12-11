import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

export interface TableColumn<T extends object> {
  key: Extract<keyof T, string>;
  label: string;
  sortable?: boolean;
}

@Component({
  selector: 'app-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="table-wrapper">
      <table class="table">
        <caption class="visually-hidden">
          {{
            caption()
          }}
        </caption>
        <thead>
          <tr>
            @for (column of columns(); track column.key) {
              <th scope="col" [attr.aria-sort]="ariaSort(column)">
                @if (column.sortable) {
                  <button
                    type="button"
                    class="sort-button"
                    (click)="toggleSort(column.key)"
                    [attr.aria-label]="'Ordenar por ' + column.label"
                  >
                    {{ column.label }} {{ sortIndicator(column.key) }}
                  </button>
                } @else {
                  {{ column.label }}
                }
              </th>
            }
          </tr>
        </thead>
        <tbody>
          @for (row of sortedRows(); track $index) {
            <tr>
              @for (column of columns(); track column.key) {
                <td>{{ cellValue(row, column.key) }}</td>
              }
            </tr>
          } @empty {
            <tr>
              <td [attr.colspan]="columns().length">{{ emptyMessage() }}</td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: `
    .table-wrapper {
      overflow-x: auto;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
    }

    .table {
      width: 100%;
      border-collapse: collapse;
      background: var(--color-surface-raised);
    }

    .table th,
    .table td {
      padding: 0.625rem 0.75rem;
      border-bottom: 1px solid var(--color-border);
      text-align: left;
    }

    .table tbody tr:last-child td {
      border-bottom: none;
    }

    .table tbody tr:hover {
      background: var(--color-surface);
    }

    .sort-button {
      padding: 0;
      border: none;
      background: none;
      color: inherit;
      font: inherit;
      font-weight: 700;
      cursor: pointer;
      text-decoration: underline;
      text-underline-offset: 3px;
    }
  `,
})
export class TableComponent<T extends object> {
  readonly rows = input.required<readonly T[]>();
  readonly columns = input.required<readonly TableColumn<T>[]>();
  readonly caption = input.required<string>();
  readonly emptyMessage = input('Nenhum item encontrado.');

  private readonly sortKey = signal<string | null>(null);
  private readonly sortDirection = signal<'asc' | 'desc'>('asc');

  readonly sortedRows = computed(() => {
    const rows = [...this.rows()];
    const key = this.sortKey();
    if (!key) {
      return rows;
    }
    const direction = this.sortDirection() === 'asc' ? 1 : -1;
    return rows.sort((a, b) => {
      const aValue = this.cellValue(a, key);
      const bValue = this.cellValue(b, key);
      if (aValue === bValue) {
        return 0;
      }
      return (aValue < bValue ? -1 : 1) * direction;
    });
  });

  cellValue(row: T, key: string): string | number {
    const value = row[key as keyof T];
    return typeof value === 'string' || typeof value === 'number' ? value : String(value);
  }

  toggleSort(key: string): void {
    if (this.sortKey() === key) {
      this.sortDirection.update((direction) => (direction === 'asc' ? 'desc' : 'asc'));
    } else {
      this.sortKey.set(key);
      this.sortDirection.set('asc');
    }
  }

  ariaSort(column: TableColumn<T>): 'ascending' | 'descending' | 'none' | null {
    if (!column.sortable) {
      return null;
    }
    if (this.sortKey() !== column.key) {
      return 'none';
    }
    return this.sortDirection() === 'asc' ? 'ascending' : 'descending';
  }

  sortIndicator(key: string): string {
    if (this.sortKey() !== key) {
      return '';
    }
    return this.sortDirection() === 'asc' ? '▲' : '▼';
  }
}
