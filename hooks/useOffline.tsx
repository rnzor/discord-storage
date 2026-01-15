import { useState, useEffect, useCallback, useSyncExternalStore } from 'react';
import { useActivityStore } from '../store/activityStore';

function getOnlineStatus(): boolean {
  return navigator.onLine;
}

const onlineSubscribers = new Set<(online: boolean) => void>();

function subscribeOnline(callback: (online: boolean) => void): () => void {
  onlineSubscribers.add(callback);
  return () => {
    onlineSubscribers.delete(callback);
  };
}

function getSnapshot(): boolean {
  return navigator.onLine;
}

let isOnlineValue = navigator.onLine;

window.addEventListener('online', () => {
  isOnlineValue = true;
  onlineSubscribers.forEach(cb => cb(true));
});

window.addEventListener('offline', () => {
  isOnlineValue = false;
  onlineSubscribers.forEach(cb => cb(false));
});

export function useIsOnline(): boolean {
  return useSyncExternalStore(subscribeOnline, getSnapshot, getSnapshot);
}

let wasOfflineValue = false;

export function wasOffline(): boolean {
  return wasOfflineValue;
}

export function setWasOffline(value: boolean): void {
  wasOfflineValue = value;
}
