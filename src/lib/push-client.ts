'use client';

// Client Web Push : enregistrement du service worker, abonnement VAPID,
// envoi via le relais serverless et MODE DÉMONSTRATION distinct (notifications locales).
import { useCallback, useEffect, useState } from 'react';
import { notificationRecipients, setNotificationHook } from './domain';
import { toast } from './events';
import type { AppNotification, AppState } from './types';

export interface PushState {
  supported: boolean;
  permission: NotificationPermission | 'unsupported';
  subscribed: boolean;
  relayConfigured: boolean;
  relaySource: string;
  busy: boolean;
  lastTest: { ok: boolean; message: string } | null;
}

let registration: ServiceWorkerRegistration | null = null;
let ackResolver: ((value: boolean) => void) | null = null;

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  if (registration) return registration;
  try {
    registration = await navigator.serviceWorker.register(`${process.env.NEXT_PUBLIC_BASE_PATH || ''}/sw.js`, { scope: `${process.env.NEXT_PUBLIC_BASE_PATH || ''}/` });
    return registration;
  } catch (e) {
    console.warn('[push] service worker indisponible', e);
    return null;
  }
}

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const normalized = (base64 + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(normalized);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}

export async function relayStatus(): Promise<{ configured: boolean; publicKey: string | null; source: string }> {
  try {
    const res = await fetch('/api/push/status', { cache: 'no-store' });
    const data = (await res.json()) as { configured?: boolean; publicKey?: string; source?: string };
    return { configured: !!data.configured && !!data.publicKey, publicKey: data.publicKey ?? null, source: data.source ?? 'none' };
  } catch {
    return { configured: false, publicKey: null, source: 'unreachable' };
  }
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  const reg = await registerServiceWorker();
  if (!reg) return null;
  try {
    return await reg.pushManager.getSubscription();
  } catch {
    return null;
  }
}

async function postSubscription(sub: PushSubscription, accountId: string, role: string, salonIds: string[]) {
  const res = await fetch('/api/push/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ subscription: sub.toJSON(), accountId, role, salonIds }),
  });
  return res.ok;
}

export async function subscribePush(accountId: string, role: string, salonIds: string[]): Promise<{ ok: boolean; error?: string }> {
  if (typeof window === 'undefined' || !('Notification' in window) || !('PushManager' in window)) return { ok: false, error: 'Ce navigateur ne prend pas en charge les notifications push.' };
  const relay = await relayStatus();
  if (!relay.configured || !relay.publicKey) return { ok: false, error: 'Le service d’envoi push n’est pas configuré sur ce serveur.' };
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return { ok: false, error: permission === 'denied' ? 'Les notifications sont bloquées dans les réglages du navigateur.' : 'Autorisation non accordée.' };
  const reg = await registerServiceWorker();
  if (!reg) return { ok: false, error: 'Service worker indisponible (contexte non sécurisé ?).' };
  try {
    const existing = await reg.pushManager.getSubscription();
    const sub = existing ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(relay.publicKey) as BufferSource }));
    const saved = await postSubscription(sub, accountId, role, salonIds);
    return saved ? { ok: true } : { ok: false, error: 'Le relais push a refusé l’abonnement.' };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Abonnement impossible.' };
  }
}

export async function unsubscribePush(): Promise<void> {
  const sub = await currentSubscription();
  if (!sub) return;
  try {
    await fetch('/api/push/unsubscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) });
  } catch {
    // Le retrait local reste prioritaire.
  }
  await sub.unsubscribe();
}

/** Met à jour le compte rattaché à l'abonnement de ce navigateur. */
export async function syncSubscription(accountId: string, role: string, salonIds: string[]) {
  const sub = await currentSubscription();
  if (!sub) return;
  try {
    await postSubscription(sub, accountId, role, salonIds);
  } catch {
    // Silencieux : la synchronisation sera retentée à la prochaine session.
  }
}

export async function syncReminders(salonId: string, reminders: { slot: string; time: string; title: string; body: string; enabled: boolean }[]) {
  try {
    await fetch('/api/push/reminders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ salonId, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, reminders }),
    });
  } catch {
    // Le relais est optionnel : les rappels locaux prennent le relais.
  }
}

function waitForAck(timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    ackResolver = resolve;
    setTimeout(() => {
      if (ackResolver === resolve) {
        ackResolver = null;
        resolve(false);
      }
    }, timeoutMs);
  });
}

export async function sendTestPush(accountId: string): Promise<{ ok: boolean; message: string }> {
  const relay = await relayStatus();
  if (!relay.configured) return { ok: false, message: 'Le service d’envoi push n’est pas configuré : aucun push réel n’a été envoyé.' };
  const ack = waitForAck(6000);
  try {
    const res = await fetch('/api/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'FOYER QUEST', body: 'Ton navigateur a bien reçu ce push de test.', url: '/', tag: 'fq-test', target: { accountIds: [accountId] } }),
    });
    const data = (await res.json()) as { ok?: boolean; sent?: number; failed?: number; targets?: number; error?: string };
    if (!data.targets) return { ok: false, message: 'Aucun abonnement push n’est enregistré pour ce compte sur le relais.' };
    if (!data.sent) return { ok: false, message: `Envoi refusé par le service push du navigateur${data.error ? ` (${data.error})` : ''}.` };
    const received = await ack;
    return received
      ? { ok: true, message: `Push envoyé (${data.sent} appareil${data.sent! > 1 ? 's' : ''}) et reçu par ce navigateur.` }
      : { ok: true, message: `Push accepté par le service du navigateur (${data.sent}), mais la réception n’a pas été confirmée ici.` };
  } catch {
    return { ok: false, message: 'Le relais push est injoignable.' };
  }
}

/** Mode démonstration : notification locale, sans aucun push serveur. */
export async function demoNotify(title: string, body: string, url?: string) {
  const reg = await registerServiceWorker();
  if (reg?.active && typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
    reg.active.postMessage({ type: 'fq-demo-notification', payload: { title: `[DÉMO] ${title}`, body, url, tag: 'fq-demo' } });
  }
  toast.show(`[DÉMO] ${title}`, 'info', body);
}

function dispatchNotification(n: AppNotification, state: AppState) {
  const recipients = notificationRecipients(state, n).filter((id) => {
    const account = state.accounts.find((a) => a.id === id);
    return !!account && account.prefs.push && account.prefs.types[n.type]?.push !== false;
  });
  if (recipients.length > 0) {
    void fetch('/api/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: n.title, body: n.body, url: n.link, tag: n.type, target: { accountIds: recipients } }),
    }).catch(() => undefined);
  }
  if (state.ui.demoPush) void demoNotify(n.title, n.body, n.link);
}

if (typeof window !== 'undefined') {
  setNotificationHook(dispatchNotification);
  void registerServiceWorker();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', (event) => {
      const data = (event.data ?? {}) as { type?: string; title?: string };
      if (data.type === 'fq-push-received') {
        if (ackResolver) {
          ackResolver(true);
          ackResolver = null;
        } else {
          toast.show('Notification push reçue', 'success', data.title);
        }
      }
    });
  }
}

export function usePush(accountId?: string, role?: string, salonIds: string[] = []) {
  const [state, setState] = useState<PushState>({
    supported: false,
    permission: 'unsupported',
    subscribed: false,
    relayConfigured: false,
    relaySource: 'unknown',
    busy: false,
    lastTest: null,
  });

  const refresh = useCallback(async () => {
    const supported = typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    if (!supported) {
      setState((s) => ({ ...s, supported: false, permission: 'unsupported' }));
      return;
    }
    const [relay, sub] = await Promise.all([relayStatus(), currentSubscription()]);
    setState((s) => ({ ...s, supported, permission: Notification.permission, subscribed: !!sub, relayConfigured: relay.configured, relaySource: relay.source }));
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh, accountId]);

  const enable = useCallback(async () => {
    if (!accountId || !role) return;
    setState((s) => ({ ...s, busy: true, lastTest: null }));
    const res = await subscribePush(accountId, role, salonIds);
    setState((s) => ({ ...s, busy: false }));
    if (res.ok) toast.success('Notifications push activées');
    else toast.error('Activation impossible', res.error);
    await refresh();
  }, [accountId, role, salonIds, refresh]);

  const disable = useCallback(async () => {
    setState((s) => ({ ...s, busy: true }));
    await unsubscribePush();
    setState((s) => ({ ...s, busy: false }));
    toast.show('Notifications push désactivées');
    await refresh();
  }, [refresh]);

  const test = useCallback(async () => {
    if (!accountId) return;
    setState((s) => ({ ...s, busy: true, lastTest: null }));
    const res = await sendTestPush(accountId);
    setState((s) => ({ ...s, busy: false, lastTest: res }));
    if (res.ok) toast.success('Push de test envoyé', res.message);
    else toast.error('Push de test non envoyé', res.message);
  }, [accountId]);

  return { ...state, refresh, enable, disable, test };
}
