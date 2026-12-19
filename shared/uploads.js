export function validateFile(data, kind) {
  if (typeof data !== 'string') return false;
  const pdf = kind === 'pdf';
  const match = data.match(
    /^data:(application\/pdf|image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+=*)$/,
  );
  if (!match || match[2].length % 4 || /={3,}$/.test(match[2])) return false;
  const bytes =
    (match[2].length / 4) * 3 - (match[2].endsWith('==') ? 2 : match[2].endsWith('=') ? 1 : 0);
  if (bytes > (pdf ? 8 : 2) * 1024 * 1024) return false;
  try {
    const header = atob(match[2].slice(0, 32));
    return pdf
      ? match[1] === 'application/pdf' && header.startsWith('%PDF-')
      : (match[1] === 'image/png' && header.startsWith('\x89PNG')) ||
          (match[1] === 'image/jpeg' && header.startsWith('\xff\xd8\xff')) ||
          (match[1] === 'image/webp' && header.startsWith('RIFF') && header.slice(8, 12) === 'WEBP');
  } catch {
    return false;
  }
}
