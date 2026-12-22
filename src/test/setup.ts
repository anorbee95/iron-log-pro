import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';
import { cleanup, configure } from '@testing-library/react';
import { afterEach } from 'vitest';

const isDom = typeof window !== 'undefined';

// UI tests run on fake IndexedDB; under parallel CI load a 1 s wait for async UI updates is too tight.
configure({ asyncUtilTimeout: 5000 });

afterEach(() => {
  if (!isDom) return;
  cleanup();
  localStorage.clear();
});

if (isDom && !window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({ matches: false, media: query, onchange: null, addEventListener: () => {}, removeEventListener: () => {},
       addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false }) as MediaQueryList;
}
