import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, toArray } from 'rxjs';
import { MaterialApiService } from './material-api.service';

const UPLOAD_URL =
  'https://storage.example/courses/course-1/materials/mat-1/aula.pdf?token=123.abc';

const MATERIAL = {
  id: 'mat-1',
  courseId: 'course-1',
  fileName: 'aula.pdf',
  sizeBytes: 3,
  mimeType: 'application/pdf',
  license: null,
  indexEligible: false,
  status: 'QUARANTINED',
  createdAt: '2026-12-11T00:00:00Z',
};

describe('MaterialApiService', () => {
  let service: MaterialApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(MaterialApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  /**
   * O SHA-256 é assíncrono: o POST só é emitido após sua resolução. Como
   * http.match consome a requisição da lista aberta, o pedido encontrado
   * aqui já é a referência usada para o flush.
   */
  async function waitForUploadRequest(): Promise<TestRequest> {
    for (let i = 0; i < 100; i++) {
      const pending = http.match('/api/v1/materials/uploads');
      if (pending.length > 0) {
        return pending[0];
      }
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    return http.expectOne('/api/v1/materials/uploads');
  }

  it('inicia o upload com o SHA-256 do arquivo e os campos reais', async () => {
    const file = new File(['abc'], 'aula.pdf', { type: 'application/pdf' });
    const initiated = firstValueFrom(service.initiateUpload('course-1', file));
    const request = await waitForUploadRequest();
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      courseId: 'course-1',
      fileName: 'aula.pdf',
      sizeBytes: 3,
      mimeType: 'application/pdf',
      checksumSha256: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
      license: null,
      indexEligible: false,
    });
    request.flush({
      materialId: 'mat-1',
      storageKey: 'courses/course-1/materials/mat-1/aula.pdf',
      uploadUrl: UPLOAD_URL,
      expiresAt: '2026-12-11T00:30:00Z',
    });
    await expect(initiated).resolves.toMatchObject({ materialId: 'mat-1' });
  });

  it('orquestra o upload completo: hashing, PUT assinado, complete e done', async () => {
    const file = new File(['abc'], 'aula.pdf', { type: 'application/pdf' });
    const eventsPromise = firstValueFrom(service.uploadMaterial('course-1', file).pipe(toArray()));
    const initiate = await waitForUploadRequest();
    initiate.flush({
      materialId: 'mat-1',
      storageKey: 'courses/course-1/materials/mat-1/aula.pdf',
      uploadUrl: UPLOAD_URL,
      expiresAt: '2026-12-11T00:30:00Z',
    });
    const put = http.expectOne(UPLOAD_URL);
    expect(put.request.method).toBe('PUT');
    expect(put.request.headers.get('Content-Type')).toBe('application/pdf');
    // flush (e não event) entrega a resposta E completa o observable do PUT.
    put.flush(null);
    const complete = http.expectOne('/api/v1/materials/mat-1/complete');
    expect(complete.request.method).toBe('POST');
    expect(complete.request.body).toEqual({
      checksumSha256: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
      sizeBytes: 3,
    });
    complete.flush(MATERIAL);
    const events = await eventsPromise;
    expect(events[0]).toEqual({ kind: 'hashing' });
    expect(events).toContainEqual({ kind: 'confirming' });
    expect(events[events.length - 1]).toEqual({ kind: 'done', material: MATERIAL });
  });

  it('revoga, atualiza, lista e pede download com os payloads reais', async () => {
    const revoked = firstValueFrom(service.revokeMaterial('mat-1'));
    http.expectOne('/api/v1/materials/mat-1/revoke').flush({ ...MATERIAL, status: 'REVOKED' });
    await expect(revoked).resolves.toMatchObject({ status: 'REVOKED' });

    const updated = firstValueFrom(
      service.updateMaterial('mat-1', { license: 'CC BY 4.0', indexEligible: true }),
    );
    const updateRequest = http.expectOne('/api/v1/materials/mat-1');
    expect(updateRequest.request.method).toBe('PATCH');
    expect(updateRequest.request.body).toEqual({ license: 'CC BY 4.0', indexEligible: true });
    updateRequest.flush({ ...MATERIAL, license: 'CC BY 4.0', indexEligible: true });
    await expect(updated).resolves.toMatchObject({ license: 'CC BY 4.0' });

    const list = firstValueFrom(service.listCourseMaterials('course-1'));
    http.expectOne('/api/v1/creator/courses/course-1/materials').flush([MATERIAL]);
    await expect(list).resolves.toEqual([MATERIAL]);

    const download = firstValueFrom(service.requestDownload('mat-1'));
    http.expectOne('/api/v1/materials/mat-1/download').flush({
      downloadUrl: '/api/v1/materials/mat-1/file?token=123.abc',
      expiresAt: '2026-12-11T00:15:00Z',
    });
    await expect(download).resolves.toMatchObject({
      downloadUrl: '/api/v1/materials/mat-1/file?token=123.abc',
    });
  });
});
