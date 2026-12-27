'use client';

import { usePathname } from 'next/navigation';
import { AppShell } from '@/components/shell';
import { ChildView, ParentView } from '@/views';

export default function FoyerQuestPage() {
  const section = (usePathname() ?? '').split('/').filter(Boolean);
  return (
    <AppShell section={section}>
      {section[0] === 'enfant' ? <ChildView section={section.slice(1)} /> : <ParentView section={section.slice(1)} />}
    </AppShell>
  );
}
