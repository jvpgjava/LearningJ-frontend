import { HttpErrorResponse } from '@angular/common/http';
import { friendlyProblemMessage, problemCode, problemMessage } from './problem-details';

describe('problemMessage', () => {
  it('informa indisponibilidade em erro de rede', () => {
    expect(problemMessage(new HttpErrorResponse({ status: 0 }))).toContain('Serviço indisponível');
  });

  it('prefere o detail do Problem Details', () => {
    const error = new HttpErrorResponse({
      status: 403,
      error: { type: 'about:blank', title: 'Proibido', status: 403, detail: 'Sem acesso.' },
    });
    expect(problemMessage(error)).toBe('Sem acesso.');
  });

  it('usa o title quando não há detail', () => {
    const error = new HttpErrorResponse({
      status: 400,
      error: { title: 'Dados inválidos', status: 400 },
    });
    expect(problemMessage(error)).toBe('Dados inválidos');
  });

  it('traduz 401, 403 e 404 sem corpo útil', () => {
    expect(problemMessage(new HttpErrorResponse({ status: 401 }))).toContain('sessão expirou');
    expect(problemMessage(new HttpErrorResponse({ status: 403 }))).toContain('permissão');
    expect(problemMessage(new HttpErrorResponse({ status: 404 }))).toContain('não encontrado');
  });

  it('traduz erro genérico sem vazar detalhes internos', () => {
    expect(problemMessage(new Error('boom'))).toBe('Ocorreu um erro inesperado.');
  });
  it('friendlyProblemMessage traduz codes conhecidos da F05', () => {
    const disabled = new HttpErrorResponse({
      status: 503,
      error: { title: 'Disabled', status: 503, code: 'challenge_execution_disabled' },
    });
    expect(problemCode(disabled)).toBe('challenge_execution_disabled');
    expect(friendlyProblemMessage(disabled)).toContain('gate R04');
    const quota = new HttpErrorResponse({
      status: 429,
      error: { title: 'Quota', status: 429, code: 'quota_exceeded' },
    });
    expect(friendlyProblemMessage(quota)).toContain('Limite diário de IA');
    expect(friendlyProblemMessage(new HttpErrorResponse({ status: 404 }))).toContain('gateway');
  });
});
