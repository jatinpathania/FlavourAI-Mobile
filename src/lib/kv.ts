import Storage from 'expo-sqlite/kv-store';

/**
 * Raw string key-value storage on the device (SQLite-backed).
 * Reads are synchronous so screens get stored data on their first render;
 * writes are async. `kv.web.ts` swaps in localStorage on web.
 * Use `@/lib/store` instead of this directly.
 */
export const kv = {
  getSync: (key: string): string | null => Storage.getItemSync(key),
  set: (key: string, value: string): Promise<void> => Storage.setItemAsync(key, value),
  remove: async (key: string): Promise<void> => {
    await Storage.removeItemAsync(key);
  },
};
