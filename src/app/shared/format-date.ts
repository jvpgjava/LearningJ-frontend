const TIME_ZONE = 'America/Sao_Paulo';

const dateTimeFormatter = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: TIME_ZONE,
});

const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'medium',
  timeZone: TIME_ZONE,
});

function parse(value: string | null | undefined): Date | null {
  if (!value) {
    return null;
  }
  // Data sem hora (LocalDate do backend) não pode voltar um dia no fuso local.
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00Z` : value;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Data e hora em pt-BR (ex.: "12 de dez. de 2026 às 08:30"), fuso de São Paulo. */
export function formatDateTimePtBr(value: string | null | undefined): string {
  const date = parse(value);
  return date ? dateTimeFormatter.format(date).replace(', ', ' às ') : '';
}

/** Só a data em pt-BR (ex.: "10 de dez. de 2026"), fuso de São Paulo. */
export function formatDatePtBr(value: string | null | undefined): string {
  const date = parse(value);
  return date ? dateFormatter.format(date) : '';
}
