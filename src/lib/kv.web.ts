// Web build of `kv.ts`: localStorage, so expo-sqlite's wasm setup isn't needed on web.
// Server rendering has no localStorage; reads then return null and writes do nothing.

const storage = (): Storage | null => (typeof localStorage === 'undefined' ? null : localStorage);

export const kv = {
  getSync: (key: string): string | null => {
    try {
      return storage()?.getItem(key) ?? null;
    } catch {
      return null;
    }
  },
  set: async (key: string, value: string): Promise<void> => {
    storage()?.setItem(key, value);
  },
  remove: async (key: string): Promise<void> => {
    storage()?.removeItem(key);
  },
};
