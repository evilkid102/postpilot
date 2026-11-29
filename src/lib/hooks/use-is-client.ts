'use client'

import { useSyncExternalStore } from 'react'

const subscribe = () => () => {}

/**
 * False during SSR and hydration, true afterwards. Use it for anything that depends on the
 * viewer's time zone or locale, so server and client render the same first frame.
 */
export function useIsClient(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  )
}
