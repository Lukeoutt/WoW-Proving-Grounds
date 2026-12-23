import { swapSlots, type Preferences } from '../arena/bindings'

type Transfer = Pick<DataTransfer, 'effectAllowed' | 'dropEffect' | 'setData' | 'getData'>
export type Drag = { from: number, over?: number }
const format = 'application/x-starfall-slot'

// Keep ownership synchronous across drag events, even between HUD renders.
// Only a drop on the same action bar may change the order.
export function spellDrag(render: (state?: Drag) => void) {
  let state: Drag | undefined
  let suppressClick = false

  function cancel() {
    if (!state) return
    state = undefined
    render()
  }

  function escape(event: KeyboardEvent) {
    if (!state || event.code !== 'Escape') return
    // Let the browser end its native drag without sending Escape to the arena.
    event.stopPropagation()
    cancel()
  }

  return {
    cancel,
    listen() {
      const controller = new AbortController()
      const { signal } = controller
      window.addEventListener('keydown', escape, { capture: true, signal })
      window.addEventListener('blur', cancel, { signal })
      document.addEventListener('visibilitychange', cancel, { signal })
      return () => controller.abort()
    },
    pointerDown() { suppressClick = false },
    canClick(detail: number) { return !state && (!detail || !suppressClick) },
    start(from: number, transfer: Transfer) {
      transfer.effectAllowed = 'move'
      transfer.setData(format, String(from))
      suppressClick = true
      state = { from }
      render(state)
    },
    hover(over?: number) {
      if (!state) return false
      if (state.over !== over) {
        state = { ...state, over }
        render(state)
      }
      return true
    },
    drop(position: number, transfer: Transfer, settings: Preferences) {
      const source = state?.from
      cancel()
      if (source === undefined || transfer.getData(format) !== String(source)) return settings
      return swapSlots(settings, source, position)
    },
  }
}
