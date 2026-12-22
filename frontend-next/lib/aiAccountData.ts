/** Per-device choice: may the AI assistant use my own shop, orders and sales? (audit NB-585) */
const KEY = 'nod_ai_account_data';
// Used when the browser blocks storage, so switching off still works until the page closes.
let inMemory: boolean | null = null;

export function accountDataAllowed(): boolean {
  if (inMemory !== null) return inMemory;
  try { return window.localStorage.getItem(KEY) !== 'off'; } catch { return true; }
}

export function setAccountDataAllowed(allowed: boolean): void {
  inMemory = allowed;
  try { window.localStorage.setItem(KEY, allowed ? 'on' : 'off'); } catch { /* storage blocked */ }
}
