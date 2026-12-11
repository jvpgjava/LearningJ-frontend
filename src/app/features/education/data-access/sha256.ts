/**
 * SHA-256 hexadecimal de um arquivo, exigido pelo backend para iniciar e
 * confirmar uploads (InitiateUploadRequest/CompleteUploadRequest pedem
 * checksumSha256 no formato [0-9a-f]{64}). Usa Web Crypto; exige contexto
 * seguro (https ou localhost).
 */
export async function sha256Hex(data: Blob): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('SHA-256 indisponível neste navegador (exige contexto seguro).');
  }
  const buffer = await data.arrayBuffer();
  const digest = await subtle.digest('SHA-256', buffer);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}
