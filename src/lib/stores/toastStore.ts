//src/lib/stores/toastStore.ts
import { writable } from 'svelte/store';

export interface Toast {
  id: string;
  message: string;
  type: 'info' | 'success' | 'error';
  createdAt: number;
}

const { subscribe, update } = writable<Toast[]>([]);

export const toasts = { subscribe };

export function addToast(message: string, type: Toast['type'] = 'info') {
  const id = crypto.randomUUID();
  const toast: Toast = { id, message, type, createdAt: Date.now() };

  update(all => [...all, toast]);

  setTimeout(() => {
    update(all => all.filter(t => t.id !== id));
  }, 5000);
}
