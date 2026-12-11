import { TestBed } from '@angular/core/testing';
import { TableComponent, type TableColumn } from './table.component';

interface Row {
  nome: string;
  duracaoHoras: number;
}

const COLUMNS: readonly TableColumn<Row>[] = [
  { key: 'nome', label: 'Nome', sortable: true },
  { key: 'duracaoHoras', label: 'Duração (h)', sortable: true },
];

const ROWS: readonly Row[] = [
  { nome: 'Zebra', duracaoHoras: 10 },
  { nome: 'Alfa', duracaoHoras: 30 },
  { nome: 'Meio', duracaoHoras: 20 },
];

describe('TableComponent', () => {
  async function setup(rows: readonly Row[] = ROWS) {
    await TestBed.configureTestingModule({
      imports: [TableComponent<Row>],
    }).compileComponents();
    const fixture = TestBed.createComponent(TableComponent<Row>);
    fixture.componentRef.setInput('rows', rows);
    fixture.componentRef.setInput('columns', COLUMNS);
    fixture.componentRef.setInput('caption', 'Tabela de teste');
    fixture.detectChanges();
    return fixture;
  }

  it('renderiza as linhas na ordem original', async () => {
    const fixture = await setup();
    const cells = [...fixture.nativeElement.querySelectorAll('tbody tr td:first-child')].map(
      (cell) => (cell as HTMLElement).textContent,
    );
    expect(cells).toEqual(['Zebra', 'Alfa', 'Meio']);
  });

  it('ordena por coluna ao clicar no cabeçalho e inverte na segunda vez', async () => {
    const fixture = await setup();
    const button = fixture.nativeElement.querySelector('thead button') as HTMLButtonElement;
    button.click();
    fixture.detectChanges();
    let cells = [...fixture.nativeElement.querySelectorAll('tbody tr td:first-child')].map(
      (cell) => (cell as HTMLElement).textContent,
    );
    expect(cells).toEqual(['Alfa', 'Meio', 'Zebra']);
    button.click();
    fixture.detectChanges();
    cells = [...fixture.nativeElement.querySelectorAll('tbody tr td:first-child')].map(
      (cell) => (cell as HTMLElement).textContent,
    );
    expect(cells).toEqual(['Zebra', 'Meio', 'Alfa']);
    expect(button.closest('th')?.getAttribute('aria-sort')).toBe('descending');
  });

  it('exibe mensagem de vazio quando não há linhas', async () => {
    const fixture = await setup([]);
    expect(fixture.nativeElement.textContent).toContain('Nenhum item encontrado.');
  });
});
