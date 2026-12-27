'use client';

import { useEffect, useState } from 'react';
import { useAppState } from './store';
import { educatorAccessFor } from './domain';
import type { EducatorPermissions } from './types';

export function useHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return hydrated;
}

export function useSession() {
  const state = useAppState();
  const session = state.session;
  const account = session ? state.accounts.find((a) => a.id === session.accountId) : undefined;
  const salon = session ? state.salons.find((s) => s.id === session.salonId) : undefined;
  const child = session?.childId ? state.children.find((c) => c.id === session.childId) : undefined;
  const children = state.children.filter((c) => c.salonId === session?.salonId);
  const access = session && session.role === 'educator' ? educatorAccessFor(state, session.accountId, session.salonId) : null;

  const can = (permission: keyof EducatorPermissions): boolean => {
    if (!session) return false;
    if (session.role === 'parent') return true;
    if (session.role === 'educator') return !!access && access.permissions[permission];
    return false;
  };

  return {
    state,
    session,
    account,
    salon,
    child,
    children,
    access,
    can,
    isParent: session?.role === 'parent',
    isChild: session?.role === 'child',
    isEducator: session?.role === 'educator',
  };
}
