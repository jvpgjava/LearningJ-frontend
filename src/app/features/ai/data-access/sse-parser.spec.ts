import { SseParser } from './sse-parser';

describe('SseParser', () => {
  it('parseia eventos nomeados com JSON', () => {
    const parser = new SseParser();
    const events = parser.push(
      'event: metadata\ndata: {"fallback":true}\n\nevent: delta\ndata: {"text":"oi"}\n\n',
    );
    expect(events).toEqual([
      { event: 'metadata', data: '{"fallback":true}', id: null },
      { event: 'delta', data: '{"text":"oi"}', id: null },
    ]);
  });

  it('recompõe eventos divididos entre chunks de rede', () => {
    const parser = new SseParser();
    expect(parser.push('event: del')).toEqual([]);
    expect(parser.push('ta\ndata: {"text":"a')).toEqual([]);
    expect(parser.push('b"}\n')).toEqual([]);
    expect(parser.push('\n')).toEqual([{ event: 'delta', data: '{"text":"ab"}', id: null }]);
  });

  it('aceita CRLF, comentários, id e múltiplas linhas data', () => {
    const parser = new SseParser();
    const events = parser.push(
      ': ping\r\nid: 7\r\nevent: delta\r\ndata: linha1\r\ndata:linha2\r\n\r\n',
    );
    expect(events).toEqual([{ event: 'delta', data: 'linha1\nlinha2', id: '7' }]);
  });

  it('evento sem nome vira message e flush emite o pendente', () => {
    const parser = new SseParser();
    expect(parser.push('data: solto')).toEqual([]);
    expect(parser.flush()).toEqual([{ event: 'message', data: 'solto', id: null }]);
    expect(parser.flush()).toEqual([]);
  });

  it('ignora campos desconhecidos e blocos sem data', () => {
    const parser = new SseParser();
    expect(parser.push('retry: 1000\n\nevent: delta\n\n')).toEqual([]);
  });
});
