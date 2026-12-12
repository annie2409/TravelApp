// src/lib/maps.ts
import { Loader } from '@googlemaps/js-api-loader';

const AUTH_FAIL_STORAGE_KEY = 'ws_gmaps_auth_failed';

let authFailed = false;
let authHookInstalled = false;
const authFailureListeners = new Set<() => void>();

function notifyAuthFailureListeners(): void {
  authFailureListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // Ignore listener errors
    }
  });
}

function readStoredAuthFailure(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(AUTH_FAIL_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeStoredAuthFailure(failed: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (failed) {
      window.sessionStorage.setItem(AUTH_FAIL_STORAGE_KEY, '1');
    } else {
      window.sessionStorage.removeItem(AUTH_FAIL_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function installAuthFailureHook(): void {
  if (authHookInstalled || typeof window === 'undefined') return;
  authHookInstalled = true;
  if (readStoredAuthFailure()) {
    authFailed = true;
  }
  const win = window as Window & { gm_authFailure?: () => void };
  const previous = win.gm_authFailure;
  win.gm_authFailure = () => {
    authFailed = true;
    writeStoredAuthFailure(true);
    notifyAuthFailureListeners();
    previous?.();
  };
}

installAuthFailureHook();

export function onGoogleMapsAuthFailure(listener: () => void): () => void {
  authFailureListeners.add(listener);
  return () => {
    authFailureListeners.delete(listener);
  };
}

export function isGoogleMapsAuthFailed(): boolean {
  if (authFailed) return true;
  if (readStoredAuthFailure()) {
    authFailed = true;
    return true;
  }
  return false;
}

export function markGoogleMapsAuthFailed(): void {
  authFailed = true;
  writeStoredAuthFailure(true);
  notifyAuthFailureListeners();
}

export function resetGoogleMapsAuthStateForTests(): void {
  authFailed = false;
  writeStoredAuthFailure(false);
}

export const googleMapsLoader = new Loader({
  apiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || '',
  version: 'weekly',
  libraries: ['places', 'geometry'],
  retries: 0,
});
