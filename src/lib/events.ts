// Bus d'événements UI : toasts et célébrations (XP, niveaux, récompenses).
// Découple la logique métier des composants d'affichage.

export type ToastTone = 'success' | 'error' | 'info' | 'gold';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
}

export type Celebration =
  | { kind: 'xp'; amount: number; label: string }
  | { kind: 'level'; level: number; name: string }
  | { kind: 'reward'; name: string }
  | { kind: 'mission'; name: string }
  | { kind: 'badge'; name: string };

type Listener<T> = (value: T) => void;

function channel<T>() {
  const listeners = new Set<Listener<T>>();
  return {
    emit(value: T) {
      listeners.forEach((l) => l(value));
    },
    on(listener: Listener<T>) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

const toastChannel = channel<ToastItem>();
const celebrateChannel = channel<Celebration>();

export const toast = {
  show(title: string, tone: ToastTone = 'info', description?: string) {
    toastChannel.emit({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, title, description, tone });
  },
  success(title: string, description?: string) {
    toast.show(title, 'success', description);
  },
  error(title: string, description?: string) {
    if ([title, description].some((s) => s?.startsWith('Demande envoyée'))) {
      toast.show('Demande envoyée', 'info', 'Un parent doit ouvrir l’application pour la prendre en compte.');
      return;
    }
    toast.show(title, 'error', description);
  },
  gold(title: string, description?: string) {
    toast.show(title, 'gold', description);
  },
  on: toastChannel.on,
};

export const celebrate = {
  badge: (name: string) => celebrateChannel.emit({ kind: 'badge', name }),
  xp(amount: number, label: string) {
    celebrateChannel.emit({ kind: 'xp', amount, label });
  },
  level(level: number, name: string) {
    celebrateChannel.emit({ kind: 'level', level, name });
  },
  reward(name: string) {
    celebrateChannel.emit({ kind: 'reward', name });
  },
  mission(name: string) {
    celebrateChannel.emit({ kind: 'mission', name });
  },
  on: celebrateChannel.on,
};
