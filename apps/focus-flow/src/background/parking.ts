// Parking-lot capture: items persist on their own and can be promoted to tasks.
import type { ParkingAction, ParkingItem } from '../types'
import { applyParkingAction } from '../lib/parking'
import { applyTasks, getTasks } from './activity'

export const PARKING_COMMAND = 'capture-parking'

export async function applyParkingMessage(action: ParkingAction) {
  const saved = await chrome.storage.local.get('parkingItems')
  const next = applyParkingAction(
    (saved.parkingItems as ParkingItem[] | undefined) ?? [],
    getTasks(),
    action,
    crypto.randomUUID(),
  )
  if (next.tasks) await applyTasks(next.tasks)
  await chrome.storage.local.set(next.tasks ? { ...next, tasks: getTasks() } : next)
}

export async function openParkingCapture() {
  const saved = await chrome.storage.local.get('parkingShortcutEnabled')
  if (saved.parkingShortcutEnabled !== true) return
  await chrome.windows.create({
    url: chrome.runtime.getURL('index.html?capture=parking'),
    type: 'popup',
    width: 400,
    height: 230,
  })
}
