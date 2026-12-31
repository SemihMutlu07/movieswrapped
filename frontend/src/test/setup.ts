import '@testing-library/jest-dom';
import { vi } from 'vitest';

vi.mock('next/image', async () => {
  const React = await import('react');
  return {
    default: ({
      src,
      alt,
    }: {
      src: string | { src?: string };
      alt?: string;
    }) => {
      const href = typeof src === 'string' ? src : src?.src ?? '';
      return React.createElement('img', { src: href, alt: alt ?? '' });
    },
  };
});

class MockIntersectionObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

Object.defineProperty(globalThis, 'IntersectionObserver', {
  writable: true,
  configurable: true,
  value: MockIntersectionObserver,
});

class MockResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

Object.defineProperty(globalThis, 'ResizeObserver', {
  writable: true,
  configurable: true,
  value: MockResizeObserver,
});

if (typeof window !== 'undefined' && !window.matchMedia) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
      dispatchEvent() {
        return false;
      },
    }),
  });
}

// Node 25+ defines a global localStorage accessor that can be non-functional
// without --localstorage-file under jsdom; provide a clean in-memory Storage.
if (
  typeof globalThis.localStorage === 'undefined' ||
  typeof globalThis.localStorage?.setItem !== 'function'
) {
  const store = new Map<string, string>();
  const memoryStorage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(String(key), String(value));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', {
    writable: true,
    configurable: true,
    value: memoryStorage,
  });
  if (typeof window !== 'undefined') {
    Object.defineProperty(window, 'localStorage', {
      writable: true,
      configurable: true,
      value: memoryStorage,
    });
  }
}
