'use client';

import { PendingPill } from '@/components/to-validate';
import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Award, Bell, CalendarDays, ChevronDown, Compass, Gift, GraduationCap, Home, LogOut, Settings, Star, Target, Trophy, User, Users } from 'lucide-react';
import { setState } from '@/lib/store';
import { useHydrated, useSession } from '@/lib/session';
import { demoLogin, findInvite, joinWithCode, runDailyMaintenance, runReminders, switchSalon, unreadCount } from '@/lib/domain';
import { levelProgress } from '@/lib/levels';
import { ROLE_LABELS, type ID } from '@/lib/types';
import { toast } from '@/lib/events';
import { syncReminders, syncSubscription } from '@/lib/push-client';
import { AvatarView, DEFAULT_AVATAR } from './avatar';
import { Logo, LogoMark } from './illustrations';
import { CelebrationLayer, Toaster } from './overlays';
import { Badge, Button, ConfirmDialog, Input, Modal, ProgressBar } from './ui';
import { IntroScreen, OnboardingScreen } from './intro';
import { ESPACE_PROMPT_KEY } from './auth';
import { CloudAuth } from './cloud-auth';
import { cloudLogout, startCloud, useCloudStatus } from '@/lib/cloud';

type IconType = React.ComponentType<{ className?: string }>;

interface NavItem {
  id: string;
  label: string;
  short: string;
  icon: IconType;
}

const PARENT_NAV: NavItem[] = [
  { id: '', label: 'Accueil', short: 'Accueil', icon: Home },
  { id: 'enfants', label: 'Enfants', short: 'Enfants', icon: Users },
  { id: 'missions', label: 'Missions', short: 'Missions', icon: Target },
  { id: 'calendrier', label: 'Calendrier', short: 'Agenda', icon: CalendarDays },
  { id: 'recompenses', label: 'Récompenses', short: 'Boutique', icon: Gift },
  { id: 'badges', label: 'Badges', short: 'Badges', icon: Award },
  { id: 'salons', label: 'Espaces', short: 'Espaces', icon: Home },
  { id: 'educateurs', label: 'Éducateurs', short: 'Éducateurs', icon: GraduationCap },
  { id: 'notifications', label: 'Notifications', short: 'Notifs', icon: Bell },
  { id: 'parametres', label: 'Paramètres', short: 'Réglages', icon: Settings },
];

const CHILD_NAV: NavItem[] = [
  { id: '', label: 'Accueil', short: 'Accueil', icon: Compass },
  { id: 'missions', label: 'Mes missions', short: 'Missions', icon: Target },
  { id: 'personnage', label: 'Mon personnage', short: 'Personnage', icon: User },
  { id: 'boutique', label: 'Boutique', short: 'Boutique', icon: Gift },
  { id: 'notifications', label: 'Notifications', short: 'Notifs', icon: Bell },
];

function Splash() {
  return (
    <div className="fq-intro-bg flex min-h-dvh flex-col items-center justify-center gap-6">
      <LogoMark size={96} className="fq-float" />
      <p className="text-sm font-semibold text-[var(--ink-soft)]">Chargement de ton foyer…</p>
    </div>
  );
}

/** Reprend l'icône du menu en tête de chaque écran. */
function ScreenIcon({ items, path }: { items: NavItem[]; path: string }) {
  const section = path.split('/').filter(Boolean).pop() ?? '';
  const Icon = items.find((i) => i.id && i.id === section)?.icon;
  if (!Icon) return null;
  return <span aria-hidden className="fq-screen-icon"><Icon className="h-7 w-7" /></span>;
}

function NotificationBell({ href }: { href: string }) {
  const { state, account } = useSession();
  if (!account) return null;
  const unread = unreadCount(state, account.id);
  return (
    <Link href={href} className="fq-btn fq-btn-secondary fq-btn-icon relative" aria-label={`Notifications${unread ? ` (${unread} non lues)` : ''}`}>
      <Bell className="h-5 w-5" />
      {unread > 0 && <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--rose)] px-1 text-[11px] font-bold text-white">{unread > 9 ? '9+' : unread}</span>}
    </Link>
  );
}

function ProfileMenu() {
  const { state, account, salon } = useSession();
  const [open, setOpen] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [joinFound, setJoinFound] = useState<ReturnType<typeof findInvite>>(null);
  if (!account || !salon) return null;
  const switchTo = (id: ID) => {
    const res = demoLogin(id);
    if (res.ok) {
      setOpen(false);
      toast.success('Profil changé', `Tu es maintenant ${state.accounts.find((a) => a.id === id)?.firstName}.`);
    } else toast.error('Changement impossible', res.error);
  };
  return (
    <>
      <button onClick={() => setOpen(true)} className="fq-btn fq-btn-secondary px-2.5 py-1.5" aria-label="Mon profil">
        <AvatarView config={account.avatar ?? DEFAULT_AVATAR} size={34} />
        <span className="hidden sm:inline">{account.firstName}</span>
        <ChevronDown className="h-4 w-4 text-[var(--ink-faint)]" />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Mon profil" subtitle={`${ROLE_LABELS[account.role]} · ${salon.name}`}>
        <div className="space-y-6">
          <div className="flex items-center gap-4">
            <AvatarView config={account.avatar ?? DEFAULT_AVATAR} size={76} ring />
            <div className="min-w-0">
              <p className="text-lg font-bold">{account.firstName}</p>
              <p className="truncate text-sm text-[var(--ink-soft)]">{account.email}</p>
            </div>
          </div>
          <div>
            <p className="fq-label">Changer de profil sur cet appareil</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {state.accounts.map((a) => (
                <button
                  key={a.id}
                  onClick={() => switchTo(a.id)}
                  className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition ${a.id === account.id ? 'border-[var(--violet)] bg-[var(--violet-soft)]' : 'border-[var(--line)] hover:border-[#cfd4e6]'}`}
                >
                  <AvatarView config={a.avatar ?? DEFAULT_AVATAR} size={40} />
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{a.firstName}</p>
                    <p className="text-xs text-[var(--ink-soft)]">
                      {ROLE_LABELS[a.role]}
                      {a.demo ? ' · démo' : ''}
                    </p>
                  </div>
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs text-[var(--ink-faint)]">
              Les données sont enregistrées sur cet appareil uniquement. Changer de profil ne synchronise rien avec un autre appareil.
            </p>
          </div>
          <div>
            <p className="fq-label">Rejoindre un autre espace avec un code</p>
            <div className="flex gap-2">
              <Input
                value={joinCode}
                onChange={(e) => {
                  setJoinCode(e.target.value.toUpperCase());
                  setJoinFound(null);
                }}
                placeholder="VACANCES-ENF"
                aria-label="Code d’invitation"
              />
              <Button
                variant="secondary"
                onClick={() => {
                  const found = findInvite(state, joinCode);
                  setJoinFound(found);
                  if (!found) toast.error('Code introuvable', 'Vérifie le code donné par un parent.');
                }}
              >
                Vérifier
              </Button>
            </div>
            {joinFound && (
              <div className="fq-card-flat mt-3 flex flex-wrap items-center justify-between gap-3 p-3.5">
                <div>
                  <p className="font-bold">{joinFound.salon.name}</p>
                  <p className="text-xs text-[var(--ink-soft)]">Rôle autorisé : {ROLE_LABELS[joinFound.role]}</p>
                </div>
                <Button
                  size="sm"
                  onClick={() => {
                    const res = joinWithCode(joinCode);
                    if (res.ok) {
                      toast.success(`Tu as rejoint « ${res.value.name} »`);
                      setJoinCode('');
                      setJoinFound(null);
                      setOpen(false);
                    } else toast.error('Impossible de rejoindre', res.error);
                  }}
                >
                  Confirmer
                </Button>
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button
              variant="danger"
              icon={<LogOut className="h-4 w-4" />}
              onClick={() => {
                void cloudLogout();
                setOpen(false);
              }}
            >
              Se déconnecter
            </Button>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Fermer
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}

function SalonSwitcher({ compact }: { compact?: boolean }) {
  const { state, account, salon, isChild } = useSession();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<ID | null>(null);
  if (!account || !salon) return null;
  const memberships = account.memberships
    .map((m) => ({ role: m.role, salon: state.salons.find((s) => s.id === m.salonId) }))
    .filter((m): m is { role: typeof m.role; salon: NonNullable<typeof m.salon> } => !!m.salon);
  const pendingSalon = state.salons.find((s) => s.id === pending);

  const doSwitch = (id: ID) => {
    const res = switchSalon(id);
    if (res.ok) toast.success('Espace changé', state.salons.find((s) => s.id === id)?.name);
    else toast.error('Changement impossible', res.error);
    setOpen(false);
    setPending(null);
  };
  const choose = (id: ID) => {
    if (id === salon.id) return setOpen(false);
    if (isChild) return setPending(id);
    return doSwitch(id);
  };

  return (
    <>
      {compact ? (
        <button onClick={() => setOpen(true)} className="fq-btn fq-btn-secondary fq-btn-icon" aria-label="Changer de espace" title={`Espace : ${salon.name}`}>
          <Home className="h-5 w-5" />
        </button>
      ) : (
        <button onClick={() => setOpen(true)} className="flex w-full items-center gap-3 rounded-2xl border border-[var(--line)] bg-white px-3.5 py-3 text-left transition hover:border-[#cfd4e6]">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--violet-soft)] text-[var(--violet)]">
            <Home className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold">{salon.name}</span>
            <span className="block text-xs text-[var(--ink-soft)]">
              {memberships.length} salon{memberships.length > 1 ? 's' : ''}
            </span>
          </span>
          <ChevronDown className="h-4 w-4 text-[var(--ink-faint)]" />
        </button>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="Changer de espace" subtitle="Chaque espace a ses propres missions, XP et récompenses.">
        <div className="space-y-2.5">
          {memberships.map((m) => (
            <button
              key={m.salon.id}
              onClick={() => choose(m.salon.id)}
              className={`flex w-full items-center gap-3 rounded-2xl border p-4 text-left transition ${m.salon.id === salon.id ? 'border-[var(--violet)] bg-[var(--violet-soft)]' : 'border-[var(--line)] hover:border-[#cfd4e6]'}`}
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[var(--blue)] shadow-sm">
                <Home className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold">{m.salon.name}</span>
                <span className="text-sm text-[var(--ink-soft)]">{ROLE_LABELS[m.role]}</span>
              </span>
              {m.salon.id === salon.id && <Badge tone="violet">Actuel</Badge>}
            </button>
          ))}
          {!isChild && (
            <div className="pt-3">
              <Link href={`/${account.role === 'educator' ? 'educateur' : 'parent'}/salons`} onClick={() => setOpen(false)} className="fq-btn fq-btn-secondary w-full">
                Gérer ou rejoindre un salon
              </Link>
            </div>
          )}
        </div>
      </Modal>
      <ConfirmDialog
        open={!!pending}
        title="Changer de espace ?"
        description={`Tu es sûr de vouloir passer de « ${salon.name} » à « ${pendingSalon?.name ?? ''} » ? Les missions et les XP sont différents dans chaque espace.`}
        confirmLabel="Oui, changer de espace"
        onConfirm={() => pending && doSwitch(pending)}
        onClose={() => setPending(null)}
      />
    </>
  );
}

function MobileNav({ nav, base, pathname }: { nav: NavItem[]; base: string; pathname: string }) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--line)] bg-white/95 px-2 py-2 backdrop-blur lg:hidden">
      <div className="fq-no-scrollbar flex gap-1 overflow-x-auto">
        {nav.map((item) => {
          const href = item.id ? `${base}/${item.id}` : base;
          const active = pathname === href;
          const Icon = item.icon;
          return (
            <Link key={item.id || 'home'} href={href} className={`flex min-w-[68px] flex-1 flex-col items-center gap-1 rounded-2xl px-2 py-2 text-[11px] font-semibold transition ${active ? 'bg-[var(--blue)] text-white' : 'text-[var(--ink-soft)]'}`}>
              <Icon className="h-5 w-5" />
              {item.short}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function ParentLayout({ base, children }: { base: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const { account, salon, can, isEducator } = useSession();
  const nav = useMemo(() => {
    if (!isEducator) return PARENT_NAV;
    return PARENT_NAV.filter((item) => {
      if (item.id === 'educateurs') return false;
      if (item.id === 'enfants') return can('viewChildren');
      if (item.id === 'recompenses') return can('manageRewards');
      if (item.id === 'badges') return can('manageChildren');
      return true;
    });
  }, [isEducator, can]);
  if (!account || !salon) return null;

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[290px_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 border-r border-[var(--line)] bg-white/85 px-5 py-7 lg:flex">
        <Link href={base} className="px-2">
          <Logo size={40} />
        </Link>
        <nav className="fq-scroll flex-1 space-y-1 overflow-y-auto">
          {nav.map((item) => {
            const href = item.id ? `${base}/${item.id}` : base;
            const Icon = item.icon;
            const active = pathname === href;
            return (
              <Link key={item.id || 'home'} href={href} className={`fq-nav-item ${active ? 'fq-nav-item-active' : ''}`}>
                <Icon className="h-5 w-5" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="rounded-2xl bg-[var(--muted)] p-4">
          <p className="text-sm font-bold">{account.firstName}</p>
          <p className="text-xs text-[var(--ink-soft)]">{ROLE_LABELS[account.role]}</p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col pb-24 lg:pb-0">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[var(--line)] bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
          <Link href={base}>
            <Logo size={34} />
          </Link>
          <div className="flex items-center gap-2">
            <NotificationBell href={`${base}/notifications`} />
            <ProfileMenu />
          </div>
        </header>
        <div className="hidden items-center justify-end gap-3 px-10 pt-6 lg:flex">
          <NotificationBell href={`${base}/notifications`} />
          <ProfileMenu />
        </div>
        <main key={pathname} className="fq-airy fq-page mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-8 sm:py-8 lg:px-10">
          <ScreenIcon items={PARENT_NAV} path={pathname} />
          <PendingPill path={pathname} />
          {children}
        </main>
      </div>
      <MobileNav nav={nav} base={base} pathname={pathname} />
    </div>
  );
}

function ChildLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { account, salon, child } = useSession();
  if (!account || !salon || !child) return null;
  const lp = levelProgress(child.xpTotal);
  const showLeaderboard = salon.settings.leaderboard && child.restrictions.canSeeLeaderboard;
  const nav: NavItem[] = showLeaderboard ? [...CHILD_NAV, { id: 'classement', label: 'Classement', short: 'Classement', icon: Trophy }] : CHILD_NAV;

  return (
    <div className="kids pb-28 md:pb-12">
      <header className="sticky top-0 z-30 border-b-2 border-[var(--line)] bg-white/92 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3 sm:px-6">
          <Link href="/enfant" className="flex min-w-0 items-center gap-3">
            <AvatarView config={child.avatar} size={54} ring />
            <div className="min-w-0 max-[419px]:hidden">
              <p className="truncate text-lg leading-tight font-bold">{child.firstName}</p>
              <p className="truncate text-xs font-semibold text-[var(--ink-soft)]">
                Niveau {lp.level} · {lp.title}
              </p>
            </div>
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <div className="mr-2 hidden w-44 flex-col gap-1 sm:flex">
              <div className="flex justify-between text-[11px] font-semibold text-[var(--ink-soft)]">
                <span>
                  {lp.current} / {lp.needed} XP
                </span>
                <span>Niveau {lp.level + 1}</span>
              </div>
              <ProgressBar value={lp.current} max={lp.needed} />
            </div>
            <span className="fq-badge fq-badge-gold px-3 py-1.5 text-sm whitespace-nowrap">
              <Star className="h-4 w-4 fill-[var(--gold)] text-[var(--gold)]" />
              {child.xpBalance} XP
            </span>
            <NotificationBell href="/enfant/notifications" />
            <ProfileMenu />
          </div>
        </div>
        <nav className="hidden justify-center gap-2 px-4 pb-3 md:flex">
          {nav.map((item) => {
            const href = item.id ? `/enfant/${item.id}` : '/enfant';
            const Icon = item.icon;
            const active = pathname === href;
            return (
              <Link key={item.id || 'home'} href={href} className={`fq-tab flex items-center gap-2 ${active ? 'fq-tab-active' : 'hover:text-[var(--ink)]'}`}>
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>
      <main key={pathname} className="fq-kid fq-page mx-auto max-w-5xl px-5 py-10 sm:px-6 sm:py-10">
        <ScreenIcon items={CHILD_NAV} path={pathname} />
        {children}
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-[var(--line)] bg-white/95 px-2 py-2 backdrop-blur md:hidden">
        <div className="fq-no-scrollbar flex gap-1 overflow-x-auto">
          {nav.map((item) => {
            const href = item.id ? `/enfant/${item.id}` : '/enfant';
            const Icon = item.icon;
            const active = pathname === href;
            return (
              <Link key={item.id || 'home'} href={href} className={`flex min-w-[64px] flex-1 flex-col items-center gap-1 rounded-2xl px-2 py-2 text-[11px] font-semibold transition ${active ? 'bg-[var(--violet)] text-white shadow-md' : 'text-[var(--ink-soft)]'}`}>
                <Icon className="h-6 w-6" />
                {item.short}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export function AppShell({ section, children }: { section: string[]; children: React.ReactNode }) {
  const router = useRouter();
  const hydrated = useHydrated();
  const { state, session, account, salon, isChild, isEducator } = useSession();
  const cloud = useCloudStatus();
  useEffect(() => startCloud(), []);
  const root = section[0];
  const expected = isChild ? 'enfant' : isEducator ? 'educateur' : 'parent';

  useEffect(() => {
    if (hydrated && session) runDailyMaintenance();
  }, [hydrated, session?.accountId, session?.salonId]);

  useEffect(() => {
    if (!hydrated || !session || !account) return;
    void syncSubscription(account.id, session.role, account.memberships.map((m) => m.salonId));
  }, [hydrated, account, session]);

  useEffect(() => {
    if (!hydrated || !salon) return;
    const r = salon.settings.reminders;
    void syncReminders(salon.id, [
      { slot: 'morning', time: r.morning, title: 'Rappel du matin', body: 'Découvre les missions du jour et lance ton aventure !', enabled: r.enabled },
      { slot: 'afternoon', time: r.afternoon, title: 'Rappel de l’après-midi', body: 'Il reste des missions à terminer avant ce soir.', enabled: r.enabled },
      { slot: 'evening', time: r.evening, title: 'Rappel du soir', body: 'Vérifie tes missions avant d’aller dormir.', enabled: r.enabled },
    ]);
  }, [hydrated, salon]);

  useEffect(() => {
    const timer = setInterval(() => {
      const label = runReminders();
      if (label) toast.show(label, 'info', 'Rappel ajouté aux notifications des enfants.');
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (hydrated && session && root !== expected) router.replace(`/${expected}`);
  }, [hydrated, session, root, expected, router]);

  let content: React.ReactNode;
  if (!hydrated) content = <Splash />;
  else if (cloud !== 'ready' || !session || !account || !salon) content = <CloudAuth />;
  else if (root !== expected) content = <Splash />;
  else if (isChild) content = <ChildLayout>{children}</ChildLayout>;
  else content = <ParentLayout base={`/${expected}`}>{children}</ParentLayout>;

  return (
    <>
      {content}
      <Toaster />
      <CelebrationLayer />
    </>
  );
}
