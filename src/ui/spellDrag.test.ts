import { afterEach, expect, test, vi } from 'vitest'
import { standard } from '../arena/bindings'
import { spellDrag } from './spellDrag'

afterEach(() => vi.unstubAllGlobals())

function setup() {
  const page = new EventTarget()
  const doc = new EventTarget()
  vi.stubGlobal('window', page)
  vi.stubGlobal('document', doc)
  const render = vi.fn()
  const drag = spellDrag(render)
  const dispose = drag.listen()
  const content = new Map<string, string>()
  const transfer = {
    effectAllowed: 'none' as DataTransfer['effectAllowed'],
    dropEffect: 'none' as DataTransfer['dropEffect'],
    setData: (type: string, value: string) => content.set(type, value),
    getData: (type: string) => content.get(type) ?? '',
  }
  return { drag, transfer, page, doc, dispose, render, content }
}

test('drops move a spell once, leave keys alone and suppress the trailing pointer click', () => {
  const { drag, transfer, render, dispose } = setup()
  drag.pointerDown()
  expect(drag.canClick(1)).toBe(true)
  drag.start(0, transfer)
  expect(transfer.effectAllowed).toBe('move')
  expect(drag.canClick(1)).toBe(false)
  expect(drag.hover(4)).toBe(true)
  expect(render).toHaveBeenLastCalledWith({ from: 0, over: 4 })
  drag.hover(4)
  expect(render).toHaveBeenCalledTimes(2)
  const next = drag.drop(4, transfer, standard)
  expect(next.order).toEqual([4, 1, 2, 3, 0])
  expect(next.keys).toBe(standard.keys)
  expect(drag.canClick(1)).toBe(false)
  expect(drag.canClick(0)).toBe(true)
  expect(drag.drop(4, transfer, next)).toBe(next)
  drag.pointerDown()
  expect(drag.canClick(1)).toBe(true)
  dispose()
})

test.each(['escape', 'blur', 'visibilitychange', 'dragend'])('%s cancels an active drag and ignores late drops', reason => {
  const { drag, transfer, page, doc, dispose } = setup()
  drag.start(1, transfer)
  drag.hover(3)
  if (reason === 'escape') {
    const event = Object.assign(new Event('keydown'), { code: 'Escape' })
    const stop = vi.spyOn(event, 'stopPropagation')
    page.dispatchEvent(event)
    expect(stop).toHaveBeenCalledOnce()
  } else if (reason === 'blur') page.dispatchEvent(new Event('blur'))
  else if (reason === 'visibilitychange') doc.dispatchEvent(new Event('visibilitychange'))
  else drag.cancel()
  expect(drag.hover(1)).toBe(false)
  expect(drag.drop(3, transfer, standard)).toBe(standard)
  expect(drag.canClick(1)).toBe(false)
  drag.pointerDown()
  expect(drag.canClick(1)).toBe(true)
  dispose()
})

test('foreign data, duplicate drops and self-drops cannot change the bar', () => {
  const { drag, transfer, dispose, content } = setup()
  expect(drag.hover(4)).toBe(false)
  expect(drag.drop(4, transfer, standard)).toBe(standard)
  drag.start(2, transfer)
  expect(drag.drop(2, transfer, standard)).toBe(standard)
  drag.start(2, transfer)
  content.clear()
  expect(drag.drop(0, transfer, standard)).toBe(standard)
  dispose()
})
