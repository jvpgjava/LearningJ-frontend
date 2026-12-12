import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { CertificatesPageComponent } from './certificates.page';
import { VerifyPageComponent } from './verify.page';
import type { CertificateResponse } from '../education/data-access/assessment.models';

const CERTIFICATE: CertificateResponse = {
  id: 'cert-1',
  userId: 'user-1',
  courseId: 'course-1',
  courseTitle: 'Angular do zero',
  courseSlug: 'angular-do-zero',
  code: 'ABC123DEF456',
  status: 'ACTIVE',
  shared: false,
  issuedAt: '2026-12-11T00:00:00Z',
  revokedAt: null,
};

async function tick(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

describe('CertificatesPageComponent', () => {
  let http: HttpTestingController;

  async function setup() {
    await TestBed.configureTestingModule({
      imports: [CertificatesPageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(CertificatesPageComponent);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => {
    http.verify();
  });

  it('lista certificados com código e alterna o compartilhamento opt-in', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/me/certificates').flush([CERTIFICATE]);
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const content = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(content).toContain('Angular do zero');
    expect(content).toContain('ABC123DEF456');
    expect(content).toContain('Ativar compartilhamento');

    const component = fixture.componentInstance;
    const shared = component.toggleShared(CERTIFICATE);
    const request = http.expectOne('/api/v1/me/certificates/cert-1/share');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ shared: true });
    request.flush({ ...CERTIFICATE, shared: true });
    await shared;
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Desativar compartilhamento',
    );
  });

  it('exibe estado vazio sem certificados', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/me/certificates').flush([]);
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Você ainda não tem certificados.',
    );
  });

  it('baixa o PDF do certificado e mostra erro quando o download falha', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/me/certificates').flush([CERTIFICATE]);
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    const component = fixture.componentInstance;
    const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:fake');
    const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const blob = new Blob(['%PDF-fake'], { type: 'application/pdf' });
    const downloaded = component.download(CERTIFICATE);
    http.expectOne('/api/v1/me/certificates/cert-1/download').flush(blob);
    await downloaded;
    expect(createObjectURL).toHaveBeenCalledWith(blob);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:fake');
    createObjectURL.mockRestore();
    revokeObjectURL.mockRestore();

    const failed = component.download(CERTIFICATE);
    http
      .expectOne('/api/v1/me/certificates/cert-1/download')
      .flush(new Blob(['erro']), { status: 500, statusText: 'Server Error' });
    await failed;
    expect(component.downloadingId()).toBeNull();
  });

  it('exibe erro quando os certificados não carregam e quando o compartilhamento falha', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/me/certificates').flush('erro', {
      status: 503,
      statusText: 'Unavailable',
    });
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Falha na requisição (HTTP 503).',
    );

    const component = fixture.componentInstance;
    const shared = component.toggleShared(CERTIFICATE);
    http
      .expectOne('/api/v1/me/certificates/cert-1/share')
      .flush({ title: 'Falha' }, { status: 403, statusText: 'Forbidden' });
    await shared;
    expect(component.certificates().length).toBe(0);
    expect(component.sharingId()).toBeNull();
  });

  it('interage pelo DOM: baixa o PDF e alterna o compartilhamento', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/me/certificates').flush([CERTIFICATE]);
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:fake');
    const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const buttons = [...el.querySelectorAll('button')];
    const byText = (label: string) =>
      buttons.find((button) => button.textContent?.trim() === label) as HTMLButtonElement;
    byText('Baixar PDF').click();
    const download = http.expectOne('/api/v1/me/certificates/cert-1/download');
    download.flush(new Blob(['%PDF-fake'], { type: 'application/pdf' }));
    await tick();
    expect(createObjectURL).toHaveBeenCalled();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:fake');
    createObjectURL.mockRestore();
    revokeObjectURL.mockRestore();

    byText('Ativar compartilhamento').click();
    const share = http.expectOne('/api/v1/me/certificates/cert-1/share');
    expect(share.request.body).toEqual({ shared: true });
    share.flush({ ...CERTIFICATE, shared: true });
    await tick();
    fixture.detectChanges();
    expect(el.textContent).toContain('Desativar compartilhamento');
  });
});

describe('VerifyPageComponent', () => {
  let http: HttpTestingController;

  async function setup(code: string | null = null) {
    await TestBed.configureTestingModule({
      imports: [VerifyPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { paramMap: convertToParamMap(code ? { code } : {}) },
          },
        },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(VerifyPageComponent);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => {
    http.verify();
  });

  it('verifica código válido com compartilhamento e mostra o curso', async () => {
    const fixture = await setup('ABC123DEF456');
    http.expectOne('/api/v1/certificates/verify/ABC123DEF456').flush({
      code: 'ABC123DEF456',
      valid: true,
      status: 'ACTIVE',
      courseTitle: 'Angular do zero',
      issuedAt: '2026-12-11T00:00:00Z',
      shared: true,
    });
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const content = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(content).toContain('Certificado válido.');
    expect(content).toContain('Angular do zero');
  });

  it('verifica código válido sem compartilhamento e omite o curso', async () => {
    const fixture = await setup();
    const component = fixture.componentInstance;
    const verified = component.verify('XYZ987654321');
    http.expectOne('/api/v1/certificates/verify/XYZ987654321').flush({
      code: 'XYZ987654321',
      valid: true,
      status: 'ACTIVE',
      courseTitle: null,
      issuedAt: '2026-12-11T00:00:00Z',
      shared: false,
    });
    await verified;
    fixture.detectChanges();
    const content = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(content).toContain('Certificado válido.');
    expect(content).toContain('não compartilhou o título do curso');
  });

  it('identifica certificado revogado e código inexistente', async () => {
    const fixture = await setup();
    const component = fixture.componentInstance;
    const revoked = component.verify('REVOGADO1234');
    http.expectOne('/api/v1/certificates/verify/REVOGADO1234').flush({
      code: 'REVOGADO1234',
      valid: false,
      status: 'REVOKED',
      courseTitle: null,
      issuedAt: '2026-12-11T00:00:00Z',
      shared: false,
    });
    await revoked;
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('foi revogado');

    const notFound = component.verify('INEXISTENTE1');
    http.expectOne('/api/v1/certificates/verify/INEXISTENTE1').flush({
      code: 'INEXISTENTE1',
      valid: false,
      status: 'NOT_FOUND',
      courseTitle: null,
      issuedAt: null,
      shared: false,
    });
    await notFound;
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Nenhum certificado encontrado',
    );
  });

  it('exibe erro quando a verificação falha', async () => {
    const fixture = await setup();
    const component = fixture.componentInstance;
    const failed = component.verify('ABC123DEF456');
    http.expectOne('/api/v1/certificates/verify/ABC123DEF456').flush('erro', {
      status: 503,
      statusText: 'Unavailable',
    });
    await failed;
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Falha na requisição (HTTP 503).',
    );
  });

  it('exige o código antes de verificar', async () => {
    const fixture = await setup();
    const component = fixture.componentInstance;
    await component.verify('');
    expect(component.error()).toBe('Informe o código de verificação.');
    http.expectNone('/api/v1/certificates/verify/');
  });

  it('envia o código digitado pelo formulário', async () => {
    const fixture = await setup();
    const component = fixture.componentInstance;
    component.codeInput = 'ABC123DEF456';
    fixture.detectChanges();
    const form = fixture.nativeElement.querySelector(
      'form[aria-label="Verificação de certificado"]',
    ) as HTMLFormElement;
    form.requestSubmit();
    http.expectOne('/api/v1/certificates/verify/ABC123DEF456').flush({
      code: 'ABC123DEF456',
      valid: true,
      status: 'ACTIVE',
      courseTitle: 'Angular do zero',
      issuedAt: '2026-12-11T00:00:00Z',
      shared: true,
    });
    await tick();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Certificado válido.');
  });
});
