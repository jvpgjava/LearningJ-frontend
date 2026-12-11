import { sha256Hex } from './sha256';

describe('sha256Hex', () => {
  it('calcula o SHA-256 hexadecimal conhecido de "abc"', async () => {
    const file = new File(['abc'], 'abc.txt', { type: 'text/plain' });
    await expect(sha256Hex(file)).resolves.toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('calcula o SHA-256 de arquivo vazio', async () => {
    const file = new File([], 'vazio.txt', { type: 'text/plain' });
    await expect(sha256Hex(file)).resolves.toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    );
  });
});
