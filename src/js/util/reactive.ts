import { createSignal } from 'solid-js';

/**
 * Turns properties into signals: Solid components update when one is assigned. Changes inside a value go unnoticed,
 * so assign a new object or array afterwards. Everyone else reads and writes them as plain properties.
 */
export function reactive<T extends object>(target: T, keys: (keyof T)[]): T {
  for (const key of keys) {
    let value = target[key];
    const [track, notify] = createSignal<unknown>(value);
    Object.defineProperty(target, key, {
      enumerable: true,
      get() {
        track();
        // not the signal's own value: that only changes after the current task
        return value;
      },
      set(v) {
        value = v;
        notify(() => v);
      },
    });
  }
  return target;
}
