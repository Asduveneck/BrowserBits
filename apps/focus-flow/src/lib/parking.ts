import type { ParkingAction, ParkingItem, Task } from '../types'

export function applyParkingAction(
  items: ParkingItem[],
  tasks: Task[],
  action: ParkingAction,
  newId: string,
): { parkingItems: ParkingItem[]; tasks?: Task[] } {
  if (action.type === 'PARKING_ADD') {
    const text = action.text.trim()
    return { parkingItems: text ? [...items, { id: newId, text }] : items }
  }
  if (action.type === 'PARKING_EDIT') {
    return {
      parkingItems: items.map((item) =>
        item.id === action.id ? { ...item, text: action.text } : item,
      ),
    }
  }
  const item = items.find((entry) => entry.id === action.id)
  if (!item || (action.type === 'PARKING_PROMOTE' && !item.text.trim())) {
    return { parkingItems: items }
  }
  const parkingItems = items.filter((entry) => entry.id !== action.id)
  return action.type === 'PARKING_PROMOTE'
    ? {
        parkingItems,
        tasks: [...tasks, { id: newId, text: item.text.trim(), depth: 0, checked: false }],
      }
    : { parkingItems }
}
