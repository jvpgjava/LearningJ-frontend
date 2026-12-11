import { TestBed } from '@angular/core/testing';
import { DialogComponent } from './dialog.component';

describe('DialogComponent', () => {
  async function setup() {
    await TestBed.configureTestingModule({
      imports: [DialogComponent],
    }).compileComponents();
    const fixture = TestBed.createComponent(DialogComponent);
    fixture.componentRef.setInput('title', 'Diálogo de teste');
    fixture.detectChanges();
    return { fixture, component: fixture.componentInstance };
  }

  it('abre e fecha o diálogo', async () => {
    const { fixture, component } = await setup();
    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
    component.open();
    expect(dialog.hasAttribute('open')).toBe(true);
    component.close();
    expect(dialog.hasAttribute('open')).toBe(false);
  });

  it('emite closed ao fechar pelo evento nativo', async () => {
    const { fixture, component } = await setup();
    let emitted = 0;
    component.closed.subscribe(() => emitted++);
    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
    component.open();
    dialog.dispatchEvent(new Event('close'));
    expect(emitted).toBe(1);
  });

  it('fecha ao clicar no backdrop', async () => {
    const { fixture, component } = await setup();
    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
    component.open();
    dialog.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(dialog.hasAttribute('open')).toBe(false);
  });
});
