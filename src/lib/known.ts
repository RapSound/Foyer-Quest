/** Comptes mémorisés et membres masqués : propres à cet appareil, sans effet sur les accès. */
export interface Known { email: string; name: string; role: 'parent' | 'child' | 'educator' }

function read<T>(key: string): T[] {
  try { return JSON.parse(localStorage.getItem(key) ?? '[]'); } catch { return []; }
}
function write(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* stockage bloqué */ }
}
export const knownAccounts = () => read<Known>('fq-known-accounts');
export const forgetAccount = (email: string) => write('fq-known-accounts', knownAccounts().filter((k) => k.email !== email));
export const rememberAccount = (k: Known) => write('fq-known-accounts', [...knownAccounts().filter((x) => x.email !== k.email), k]);
export const hiddenMembers = () => read<string>('fq-hidden-members');
export const saveHiddenMembers = (ids: string[]) => write('fq-hidden-members', ids);
