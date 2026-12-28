'use client';

import React from 'react';
import { ParentHome } from './parent-home';
import { ParentChildDetail, ParentChildren } from './parent-children';
import { ParentMissions } from './parent-missions';
import { ParentCalendar } from './parent-calendar';
import { ParentRewards } from './parent-rewards';
import { ParentBadges } from './parent-badges';
import { ParentSalons } from './parent-salons';
import { ParentEducators } from './parent-educators';
import { ParentSettings } from './parent-settings';
import { NotificationsView } from './notifications';
import { ChildHome } from './child-home';
import { ChildMissions } from './child-missions';
import { ChildCharacter, ChildLeaderboard } from './child-character';
import { ChildShop } from './child-shop';
import { useSession } from '@/lib/session';

export function ParentView({ section }: { section: string[] }) {
  const { isEducator, can } = useSession();
  const [page, id] = section;
  switch (page) {
    case undefined:
      return <ParentHome />;
    case 'enfants':
      if (isEducator && !can('viewChildren')) return <ParentHome />;
      return id ? <ParentChildDetail id={id} /> : <ParentChildren />;
    case 'missions':
      return <ParentMissions />;
    case 'calendrier':
      return <ParentCalendar />;
    case 'recompenses':
      if (isEducator && !can('manageRewards')) return <ParentHome />;
      return <ParentRewards />;
    case 'badges':
      if (isEducator && !can('manageChildren')) return <ParentHome />;
      return <ParentBadges />;
    case 'salons':
    case 'espaces':
      return <ParentSalons />;
    case 'educateurs':
      if (isEducator) return <ParentHome />;
      return <ParentEducators />;
    case 'notifications':
      return <NotificationsView canSend={can('sendNotifications')} />;
    case 'parametres':
      return <ParentSettings />;
    default:
      return <ParentHome />;
  }
}

export function ChildView({ section }: { section: string[] }) {
  const [page] = section;
  switch (page) {
    case undefined:
      return <ChildHome />;
    case 'missions':
      return <ChildMissions />;
    case 'personnage':
      return <ChildCharacter />;
    case 'boutique':
      return <ChildShop />;
    case 'classement':
      return <ChildLeaderboard />;
    case 'notifications':
      return <NotificationsView canSend={false} />;
    default:
      return <ChildHome />;
  }
}
