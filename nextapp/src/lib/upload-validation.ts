const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

const signatures: Record<string, (bytes: Uint8Array) => boolean> = {
  "application/pdf": (b) =>
    b.length >= 5 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 && b[4] === 0x2d,
  "image/jpeg": (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  "image/png": (b) =>
    b.length >= 8 &&
    b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 &&
    b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a,
  "image/webp": (b) =>
    b.length >= 12 &&
    String.fromCharCode(...b.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...b.slice(8, 12)) === "WEBP",
};

export function validateDocumentUpload(contentType: string, size: number, bytes: Uint8Array): string | null {
  if (!Number.isSafeInteger(size) || size <= 0 || size > MAX_UPLOAD_BYTES || bytes.length !== size) {
    return "Arquivo vazio, inválido ou acima do limite de 10 MB.";
  }
  const signature = signatures[contentType];
  if (!signature) return "Tipo de arquivo não permitido.";
  if (!signature(bytes)) return "O conteúdo do arquivo não corresponde ao tipo informado.";
  return null;
}
