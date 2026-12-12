export interface SseEvent {
  event: string;
  data: string;
  id: string | null;
}

/**
 * Parser incremental de Server-Sent Events (text/event-stream): aceita
 * chunks parciais de rede, linhas CRLF ou LF, comentários (`: ...`),
 * múltiplas linhas `data:` e campos `event:`/`id:`. Linhas desconhecidas
 * são ignoradas, como manda a especificação.
 */
export class SseParser {
  private buffer = '';
  private eventName = '';
  private dataLines: string[] = [];
  private lastId: string | null = null;

  push(chunk: string): SseEvent[] {
    this.buffer += chunk;
    const events: SseEvent[] = [];
    let newlineIndex = this.buffer.indexOf('\n');
    while (newlineIndex >= 0) {
      const rawLine = this.buffer.slice(0, newlineIndex);
      this.buffer = this.buffer.slice(newlineIndex + 1);
      const line = rawLine.endsWith('\r') ? rawLine.slice(0, -1) : rawLine;
      const event = this.consumeLine(line);
      if (event) {
        events.push(event);
      }
      newlineIndex = this.buffer.indexOf('\n');
    }
    return events;
  }

  /** Emite o evento pendente ao fim do stream, se houver dados acumulados. */
  flush(): SseEvent[] {
    const events: SseEvent[] = [];
    if (this.buffer.length > 0) {
      const line = this.buffer.endsWith('\r') ? this.buffer.slice(0, -1) : this.buffer;
      this.buffer = '';
      const event = this.consumeLine(line);
      if (event) {
        events.push(event);
      }
    }
    const pending = this.dispatch();
    if (pending) {
      events.push(pending);
    }
    return events;
  }

  private consumeLine(line: string): SseEvent | null {
    if (line === '') {
      return this.dispatch();
    }
    if (line.startsWith(':')) {
      return null;
    }
    const colon = line.indexOf(':');
    const field = colon >= 0 ? line.slice(0, colon) : line;
    let value = colon >= 0 ? line.slice(colon + 1) : '';
    if (value.startsWith(' ')) {
      value = value.slice(1);
    }
    if (field === 'data') {
      this.dataLines.push(value);
    } else if (field === 'event') {
      this.eventName = value;
    } else if (field === 'id' && !value.includes('\0')) {
      this.lastId = value;
    }
    return null;
  }

  private dispatch(): SseEvent | null {
    if (this.dataLines.length === 0) {
      this.eventName = '';
      return null;
    }
    const event: SseEvent = {
      event: this.eventName || 'message',
      data: this.dataLines.join('\n'),
      id: this.lastId,
    };
    this.eventName = '';
    this.dataLines = [];
    return event;
  }
}
