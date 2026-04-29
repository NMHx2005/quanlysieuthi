/** Escape string for safe use inside RegExp constructor (literal match). */
export function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
