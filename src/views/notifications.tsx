'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Award, Bell, BellRing, CheckCheck, Download, FlaskConical, Gift, Info, Megaphone, Send, Star, Target, Trash2 } from 'lucide-react';
import { setState } from '@/lib/store';
import { useSession } from '@/lib/session';
import { clearNotifications, markAllRead, markNotificationRead, notificationsFor, sendFamilyMessage, updatePrefs } from '@/lib/domain';
import { usePush } from '@/lib/push-client';
import { formatRelative } from '@/lib/utils';
import { Badge, Button, Card, EmptyState, Field, Input, SectionHeader, Switch, Tabs, Textarea } from '@/components/ui';
import { toast } from '@/lib/events';
import { NOTIFICATION_LABELS, type NotificationType } from '@/lib/types';

const TYPE_ICONS: Record<NotificationType, React.ReactNode> = {
  new_mission: <Target className="h-5 w-5" />,
  mission_done: <CheckCheck className="h-5 w-5" />,
  mission_reserved: <Target className="h-5 w-5" />,
  validation_needed: <BellRing className="h-5 w-5" />,
  mission_decision: <Info className="h-5 w-5" />,
  xp: <Star className="h-5 w-5" />,
  level_up: <Award className="h-5 w-5" />,
  reward_request: <Gift className="h-5 w-5" />,
  reward_decision: <Gift className="h-5 w-5" />,
  reminder: <Bell className="h-5 w-5" />,
  system: <Megaphone className="h-5 w-5" />,
};

const TYPE_TONES: Record<NotificationType, string> = {
  new_mission: 'fq-badge-violet',
  mission_done: 'fq-badge-teal',
  mission_reserved: 'fq-badge-violet',
  validation_needed: 'fq-badge-gold',
  mission_decision: 'fq-badge-sky',
  xp: 'fq-badge-gold',
  level_up: 'fq-badge-gold',
  reward_request: 'fq-badge-rose',
  reward_decision: 'fq-badge-rose',
  reminder: 'fq-badge-blue',
  system: 'fq-badge-gray',
};

interface InstallPrompt extends Event {
  prompt: () => Promise<void>;
}

export function NotificationsView({ canSend }: { canSend: boolean }) {
  const router = useRouter();
  const { state, account, isChild } = useSession();
  const [tab, setTab] = useState<'list' | 'push' | 'prefs' | 'send'>('list');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [installPrompt, setInstallPrompt] = useState<InstallPrompt | null>(null);
  const push = usePush(account?.id, account?.role, account?.memberships.map((m) => m.salonId) ?? []);
  const prefsRef = useRef(account?.prefs);
  prefsRef.current = account?.prefs;

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as InstallPrompt);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (!account) return null;
  const list = notificationsFor(state, account.id);
  const unread = list.filter((n) => !n.readBy.includes(account.id)).length;
  const base = isChild ? '/enfant' : account.role === 'educator' ? '/educateur' : '/parent';
  const demoPush = state.ui.demoPush;
  const prefs = account.prefs;

  const setPref = (next: typeof prefs) => {
    const res = updatePrefs(next);
    if (!res.ok) toast.error('Enregistrement impossible', res.error);
  };

  const tabs = [
    { id: 'list', label: 'Notifications', count: unread },
    { id: 'push', label: 'Notifications push' },
    { id: 'prefs', label: 'Préférences' },
    ...(canSend ? [{ id: 'send', label: 'Message au foyer' }] : []),
  ];

  return (
    <div>
      <SectionHeader
        eyebrow="Centre de notifications"
        title="Notifications"
        subtitle={isChild ? 'Tes messages, tes XP et les décisions de tes parents.' : 'Suis l’activité du foyer et configure les notifications push.'}
        action={
          tab === 'list' && list.length > 0 ? (
            <>
              <Button variant="secondary" size="sm" icon={<CheckCheck className="h-4 w-4" />} onClick={markAllRead} disabled={unread === 0}>
                Tout marquer comme lu
              </Button>
              <Button
                variant="ghost"
                size="sm"
                icon={<Trash2 className="h-4 w-4" />}
                onClick={() => {
                  clearNotifications();
                  toast.success('Notifications effacées');
                }}
              >
                Effacer
              </Button>
            </>
          ) : undefined
        }
      />

      <Tabs tabs={tabs} value={tab} onChange={(v) => setTab(v as typeof tab)} />

      {tab === 'list' && (
        <div className="mt-6">
          {list.length === 0 ? (
            <Card>
              <EmptyState illustration="bell" title="Aucune notification" description="Les nouvelles missions, validations, XP et récompenses apparaîtront ici." />
            </Card>
          ) : (
            <div className="space-y-3">
              {list.map((n) => {
                const isUnread = !n.readBy.includes(account.id);
                return (
                  <button
                    key={n.id}
                    onClick={() => {
                      markNotificationRead(n.id);
                      if (n.link) router.push(n.link.replace(/^\/(parent|educateur|enfant)/, base));
                    }}
                    className={`fq-card flex w-full items-start gap-4 p-4 text-left transition hover:border-[#cfd4e6] sm:p-5 ${isUnread ? 'border-[var(--violet)]/40 bg-[var(--violet-soft)]/30' : ''}`}
                  >
                    <span className={`fq-badge ${TYPE_TONES[n.type]} shrink-0 p-3`}>{TYPE_ICONS[n.type]}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="font-bold">{n.title}</span>
                        {isUnread && <span className="h-2 w-2 rounded-full bg-[var(--rose)]" />}
                      </span>
                      <span className="mt-0.5 block text-sm text-[var(--ink-soft)]">{n.body}</span>
                      <span className="mt-1 block text-xs text-[var(--ink-faint)]">
                        {NOTIFICATION_LABELS[n.type]} · {formatRelative(n.createdAt)}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'push' && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <Card className="p-6 sm:p-7">
            <h2 className="text-lg font-bold">Web Push</h2>
            <p className="mt-1 text-sm text-[var(--ink-soft)]">Les notifications sont envoyées par le relais serverless indépendant, avec des clés VAPID. Rien n’est simulé.</p>
            <div className="mt-5 space-y-2.5">
              {[
                { label: 'Navigateur compatible', ok: push.supported, text: push.supported ? 'Oui' : 'Non' },
                { label: 'Autorisation', ok: push.permission === 'granted', text: push.permission === 'granted' ? 'Accordée' : push.permission === 'denied' ? 'Bloquée dans le navigateur' : push.permission === 'unsupported' ? 'Non disponible' : 'Non demandée' },
                { label: 'Service d’envoi', ok: push.relayConfigured, text: push.relayConfigured ? `Configuré (clés VAPID ${push.relaySource === 'env' ? 'fournies' : 'générées'})` : 'Non configuré' },
                { label: 'Abonnement de ce navigateur', ok: push.subscribed, text: push.subscribed ? 'Abonné' : 'Non abonné' },
              ].map((row) => (
                <div key={row.label} className="fq-card-flat flex items-center justify-between gap-3 p-3.5">
                  <span className="text-sm font-semibold">{row.label}</span>
                  <Badge tone={row.ok ? 'green' : 'gray'}>{row.text}</Badge>
                </div>
              ))}
            </div>
            {push.lastTest && (
              <p className={`mt-4 rounded-2xl px-4 py-3 text-sm font-medium ${push.lastTest.ok ? 'bg-[#e3f6ec] text-[#17794f]' : 'bg-[#fdeaea] text-[#c22d32]'}`}>{push.lastTest.message}</p>
            )}
            <div className="mt-5 flex flex-wrap gap-2.5">
              {!push.subscribed ? (
                <Button loading={push.busy} onClick={push.enable} disabled={!push.supported || !push.relayConfigured}>
                  Activer les notifications push
                </Button>
              ) : (
                <>
                  <Button variant="secondary" loading={push.busy} onClick={push.test}>
                    Envoyer un push de test
                  </Button>
                  <Button variant="danger" loading={push.busy} onClick={push.disable}>
                    Désactiver
                  </Button>
                </>
              )}
            </div>
            {!push.relayConfigured && (
              <p className="mt-4 text-sm text-[var(--ink-soft)]">
                Le service d’envoi n’est pas configuré sur ce serveur : aucun push réel n’est envoyé. Tu peux utiliser le mode démonstration ci-contre pour présenter le fonctionnement.
              </p>
            )}
          </Card>

          <div className="space-y-6">
            <Card className="p-6 sm:p-7">
              <div className="mb-3 flex items-center gap-2">
                <FlaskConical className="h-5 w-5 text-[var(--violet)]" />
                <h2 className="text-lg font-bold">Mode démonstration</h2>
                <Badge tone="violet">DÉMO</Badge>
              </div>
              <Switch
                checked={demoPush}
                onChange={(value) => {
                  setState((d) => void (d.ui.demoPush = value));
                  toast.show(value ? 'Mode démonstration activé' : 'Mode démonstration désactivé', 'info', value ? 'Les notifications sont simulées localement, sans serveur.' : undefined);
                }}
                label="Simuler les notifications sur cet appareil"
                description="Affiche une notification locale à chaque événement. Ce n’est pas un push : aucun message ne provient du serveur."
              />
            </Card>

            <Card className="p-6 sm:p-7">
              <div className="mb-3 flex items-center gap-2">
                <Download className="h-5 w-5 text-[var(--teal)]" />
                <h2 className="text-lg font-bold">Installer l’application</h2>
              </div>
              <p className="text-sm text-[var(--ink-soft)]">FOYER QUEST est une PWA installable : ajoute-la à l’écran d’accueil pour recevoir les notifications.</p>
              {installPrompt ? (
                <Button
                  className="mt-4"
                  variant="teal"
                  onClick={() => {
                    void installPrompt.prompt();
                    setInstallPrompt(null);
                  }}
                >
                  Installer l’application
                </Button>
              ) : (
                <p className="mt-3 text-xs text-[var(--ink-faint)]">Utilise le menu du navigateur puis « Installer l’application » ou « Ajouter à l’écran d’accueil ».</p>
              )}
            </Card>
          </div>
        </div>
      )}

      {tab === 'prefs' && (
        <Card className="mt-6 p-6 sm:p-7">
          <h2 className="text-lg font-bold">Préférences individuelles</h2>
          <p className="mt-1 text-sm text-[var(--ink-soft)]">Choisis ce que tu veux recevoir, dans l’application et en push.</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="fq-card-flat p-4">
              <Switch checked={prefs.inApp} onChange={(v) => setPref({ ...prefs, inApp: v })} label="Notifications dans l’application" description="Centre de notifications." />
            </div>
            <div className="fq-card-flat p-4">
              <Switch checked={prefs.push} onChange={(v) => setPref({ ...prefs, push: v })} label="Notifications push" description="Sur les appareils abonnés." />
            </div>
          </div>
          <div className="mt-6 space-y-2.5">
            {(Object.keys(NOTIFICATION_LABELS) as NotificationType[]).map((type) => (
              <div key={type} className="fq-card-flat flex flex-wrap items-center gap-4 p-4">
                <span className={`fq-badge ${TYPE_TONES[type]} p-2.5`}>{TYPE_ICONS[type]}</span>
                <span className="min-w-[180px] flex-1 font-semibold">{NOTIFICATION_LABELS[type]}</span>
                <label className="flex items-center gap-2 text-sm text-[var(--ink-soft)]">
                  <input type="checkbox" checked={prefs.types[type]?.inApp ?? true} onChange={(e) => setPref({ ...prefs, types: { ...prefs.types, [type]: { inApp: e.target.checked, push: prefs.types[type]?.push ?? true } } })} className="h-4 w-4 accent-[var(--violet)]" />
                  Dans l’application
                </label>
                <label className="flex items-center gap-2 text-sm text-[var(--ink-soft)]">
                  <input type="checkbox" checked={prefs.types[type]?.push ?? true} onChange={(e) => setPref({ ...prefs, types: { ...prefs.types, [type]: { inApp: prefs.types[type]?.inApp ?? true, push: e.target.checked } } })} className="h-4 w-4 accent-[var(--violet)]" />
                  Push
                </label>
              </div>
            ))}
          </div>
        </Card>
      )}

      {tab === 'send' && canSend && (
        <Card className="mt-6 max-w-2xl p-6 sm:p-7">
          <h2 className="text-lg font-bold">Envoyer un message au foyer</h2>
          <p className="mt-1 text-sm text-[var(--ink-soft)]">Tous les membres de l’espace recevront une notification.</p>
          <form
            className="mt-5 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const res = sendFamilyMessage(title, body);
              if (!res.ok) return toast.error('Envoi impossible', res.error);
              toast.success('Message envoyé au foyer');
              setTitle('');
              setBody('');
            }}
          >
            <Field label="Titre" required>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Réunion de famille ce soir" required />
            </Field>
            <Field label="Message" required>
              <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="On se retrouve à 19 h dans le espace." required />
            </Field>
            <Button type="submit" icon={<Send className="h-4 w-4" />}>
              Envoyer
            </Button>
          </form>
        </Card>
      )}
    </div>
  );
}
