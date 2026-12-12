import { formatDatePtBr, formatDateTimePtBr } from './format-date';

describe('formatadores de data pt-BR', () => {
  it('formata data e hora convertendo UTC para America/Sao_Paulo', () => {
    expect(formatDateTimePtBr('2026-12-12T11:30:00Z')).toBe('12 de dez. de 2026 às 08:30');
  });

  it('formata só a data em pt-BR', () => {
    expect(formatDatePtBr('2026-12-10T10:00:00Z')).toBe('10 de dez. de 2026');
  });

  it('não vaza ISO cru nem quebra com valores ausentes ou inválidos', () => {
    expect(formatDateTimePtBr(null)).toBe('');
    expect(formatDateTimePtBr(undefined)).toBe('');
    expect(formatDateTimePtBr('')).toBe('');
    expect(formatDatePtBr('não é data')).toBe('');
  });
});
