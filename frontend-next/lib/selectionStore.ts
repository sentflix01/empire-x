/**
 * Which section is chosen in Studio's Live preview, kept outside React state
 * (Step 7, typing speed): each section frame listens for its own key only, so
 * choosing another section redraws two frames rather than all of them.
 */
export interface SelectionStore {
  get: () => string | null;
  set: (key: string | null) => void;
  subscribe: (listener: () => void) => () => void;
}

export function createSelectionStore(initial: string | null = null): SelectionStore {
  let current = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => current,
    set: (key) => {
      if (key === current) return;
      current = key;
      listeners.forEach((l) => l());
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}
