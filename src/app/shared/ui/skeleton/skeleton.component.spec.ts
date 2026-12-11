import { TestBed } from '@angular/core/testing';
import { SkeletonComponent } from './skeleton.component';

describe('SkeletonComponent', () => {
  it('renderiza a quantidade de linhas pedida com status acessível', async () => {
    await TestBed.configureTestingModule({
      imports: [SkeletonComponent],
    }).compileComponents();
    const fixture = TestBed.createComponent(SkeletonComponent);
    fixture.componentRef.setInput('lines', 4);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.skeleton-line')).toHaveLength(4);
    expect(fixture.nativeElement.querySelector('[role="status"]')).toBeTruthy();
  });

  it('renderiza ao menos uma linha quando o valor é zero', async () => {
    await TestBed.configureTestingModule({
      imports: [SkeletonComponent],
    }).compileComponents();
    const fixture = TestBed.createComponent(SkeletonComponent);
    fixture.componentRef.setInput('lines', 0);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.skeleton-line')).toHaveLength(1);
  });
});
