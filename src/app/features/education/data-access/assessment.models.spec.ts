import { attemptDeadlineMs, formatRemainingMs, remainingMs } from './assessment.models';

describe('timer da tentativa (sincronizado com o servidor)', () => {
  it('calcula o prazo a partir do startedAt do servidor e da duração do quiz', () => {
    expect(attemptDeadlineMs('2026-12-11T10:00:00Z', 30)).toBe(Date.parse('2026-12-11T10:30:00Z'));
    expect(attemptDeadlineMs('2026-12-11T10:00:00Z', null)).toBeNull();
  });

  it('o restante nunca é negativo e some quando o prazo passa', () => {
    const deadline = Date.parse('2026-12-11T10:30:00Z');
    expect(remainingMs(deadline, Date.parse('2026-12-11T10:15:00Z'))).toBe(15 * 60_000);
    expect(remainingMs(deadline, Date.parse('2026-12-11T10:30:00Z'))).toBe(0);
    expect(remainingMs(deadline, Date.parse('2026-12-11T11:00:00Z'))).toBe(0);
    expect(remainingMs(null, Date.now())).toBeNull();
  });

  it('formata o restante como MM:SS ou H:MM:SS', () => {
    expect(formatRemainingMs(90_000)).toBe('01:30');
    expect(formatRemainingMs(5_000)).toBe('00:05');
    expect(formatRemainingMs(3_661_000)).toBe('1:01:01');
    expect(formatRemainingMs(0)).toBe('00:00');
  });
});
