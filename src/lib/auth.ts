const SESSION_KEY = 'mmviuga_active_shareholder_id';

export function getSavedShareholderId(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(SESSION_KEY);
}

export function setSavedShareholderId(id: string): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(SESSION_KEY, id);
}

export function clearSavedShareholderId(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(SESSION_KEY);
}