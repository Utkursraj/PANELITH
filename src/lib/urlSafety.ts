/**
 * Shared URL validation & sanitization helpers to block unsafe URI schemes
 * (e.g. javascript:, data:, vbscript:) across links, avatars, and catalog entries.
 */

export function sanitizeHttpUrl(raw: string | null | undefined): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function sanitizeMediaUrl(raw: string | null | undefined): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';

  // Allow safe internal cover proxy & bundled asset paths only
  if (
    (trimmed.startsWith('/api/media/cover?') || trimmed.startsWith('/src/assets/')) &&
    !trimmed.startsWith('//')
  ) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function isValidHttpOrEmpty(raw: string | null | undefined): boolean {
  if (!raw || !raw.trim()) return true;
  return sanitizeHttpUrl(raw) !== '';
}
