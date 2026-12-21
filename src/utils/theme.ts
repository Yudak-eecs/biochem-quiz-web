const STORAGE_KEY = 'color-scheme';

function getMetaEl(): HTMLMetaElement | null {
  return document.querySelector('meta[name="color-scheme"]');
}

function getSystemScheme(): 'light' | 'dark' {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function getStoredScheme(): 'light' | 'dark' | null {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return v === 'light' || v === 'dark' ? v : null;
  } catch {
    return null;
  }
}

export function getRenderedScheme(): 'light' | 'dark' {
  return getStoredScheme() ?? getSystemScheme();
}

export function applyMetaScheme(value: 'light' | 'dark' | 'light dark'): void {
  const meta = getMetaEl();
  if (meta) meta.content = value;
}

export function toggleTheme(): 'light' | 'dark' {
  const current = getRenderedScheme();
  const target: 'light' | 'dark' = current === 'dark' ? 'light' : 'dark';
  const system = getSystemScheme();

  try {
    if (target === system) {
      localStorage.removeItem(STORAGE_KEY);
      applyMetaScheme('light dark');
    } else {
      localStorage.setItem(STORAGE_KEY, target);
      applyMetaScheme(target);
    }
  } catch {
    applyMetaScheme(target);
  }
  return target;
}

export function subscribeThemeStorage(): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY || e.key === null) {
      const next = getStoredScheme();
      applyMetaScheme(next ?? 'light dark');
    }
  };
  window.addEventListener('storage', onStorage);
  return () => window.removeEventListener('storage', onStorage);
}
