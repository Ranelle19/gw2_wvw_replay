// Short messages at the top of the map.
import { createSignal } from 'solid-js';

const [toast, setToast] = createSignal<string | null>(null);
export { toast };

let timer = 0;

export function alertBox(message: string) {
  setToast(message);
  clearTimeout(timer);
  timer = setTimeout(() => setToast(null), 5000);
}

export const errorText = (e: unknown) => (e instanceof Error ? e.message || e.name : String(e));
