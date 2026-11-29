'use client'

import { useCallback, useSyncExternalStore } from 'react'

const CHANGE_EVENT = 'pp-storage-change'

function subscribe(onChange: () => void): () => void {
  window.addEventListener('storage', onChange)
  window.addEventListener(CHANGE_EVENT, onChange)
  return () => {
    window.removeEventListener('storage', onChange)
    window.removeEventListener(CHANGE_EVENT, onChange)
  }
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

/**
 * Reads a localStorage value as external state (no setState-in-effect, no hydration mismatch:
 * the server snapshot is `serverValue`). Writes notify every subscriber in this tab.
 */
export function useStoredValue(
  key: string,
  serverValue: string | null = null,
): [string | null, (value: string | null) => void] {
  const value = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => serverValue,
  )
  const write = useCallback(
    (next: string | null) => {
      try {
        if (next === null) localStorage.removeItem(key)
        else localStorage.setItem(key, next)
      } catch {
        // Storage unavailable (private mode or quota). The UI still works for this view.
      }
      window.dispatchEvent(new Event(CHANGE_EVENT))
    },
    [key],
  )
  return [value, write]
}
