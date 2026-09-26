import { useEffect, useState } from 'react'
import type { ParkingAction, ParkingItem } from '../types'

export async function saveParking(action: ParkingAction) {
  const response = (await chrome.runtime.sendMessage(action)) as { ok: boolean } | undefined
  if (!response?.ok) throw new Error('Could not save. Please try again.')
}

export function useParking() {
  const [items, setItems] = useState<ParkingItem[]>([])
  const [error, setError] = useState('')
  useEffect(() => {
    const load = () => {
      void chrome.storage.local.get('parkingItems').then((saved) => {
        setItems((saved.parkingItems as ParkingItem[] | undefined) ?? [])
      })
    }
    const changed = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'local' && changes.parkingItems) load()
    }
    chrome.storage.onChanged.addListener(changed)
    load()
    return () => chrome.storage.onChanged.removeListener(changed)
  }, [])
  async function mutate(action: ParkingAction) {
    try {
      await saveParking(action)
      setError('')
      return true
    } catch {
      setError('Could not save. Please try again.')
      return false
    }
  }
  return { items, error, mutate }
}
