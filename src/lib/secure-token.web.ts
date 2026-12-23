// SecureStore has no web build. The web preview is a development aid only, so the
// token goes in localStorage there (same key the web app uses).
const TOKEN_KEY = 'token';

const storage = (): Storage | null => (typeof localStorage === 'undefined' ? null : localStorage);

export const tokenStore = {
  get: async (): Promise<string | null> => storage()?.getItem(TOKEN_KEY) ?? null,
  set: async (token: string): Promise<void> => {
    storage()?.setItem(TOKEN_KEY, token);
  },
  clear: async (): Promise<void> => {
    storage()?.removeItem(TOKEN_KEY);
  },
};
