/** Chave de idempotência por tentativa de envio (header Idempotency-Key). */
export function newIdempotencyKey(): string {
  const cryptoObject = globalThis.crypto;
  if (cryptoObject && typeof cryptoObject.randomUUID === 'function') {
    return cryptoObject.randomUUID();
  }
  return `idem-${Date.now()}-${Math.floor(Math.random() * 1_000_000_000)}`;
}
