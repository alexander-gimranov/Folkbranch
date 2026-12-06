'use client'
import { useState } from 'react'
import { useApp } from '@/lib/client'
import type { Layout } from '@/lib/graph/layout'

/**
 * Moving a card sideways: by its caption with the main button, or by anywhere on it with the right button.
 * A press becomes a move only after a few pixels, so a click still opens the card and a right click still opens its menu.
 * `ended` hears whether the press became a move, once the button is let go.
 */
export function useCardMove(layout: Layout, pins: Record<string, number>, zoom: () => number, pin: (id: string, x: number | null) => Promise<void>) {
  const app = useApp()
  const { t } = app
  const [moving, setMoving] = useState<{ id: string; dx: number } | null>(null)
  const startMove = (e: React.PointerEvent, id: string, ended?: (moved: boolean) => void) => {
    if (!app.canEdit || (e.button !== 0 && e.button !== 2) || e.pointerType === 'touch') return
    const from = e.clientX, fromY = e.clientY
    let active = false
    const move = (ev: PointerEvent) => {
      if (!active && Math.hypot(ev.clientX - from, ev.clientY - fromY) < 6) return
      active = true
      setMoving({ id, dx: (ev.clientX - from) / zoom() })
    }
    const up = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      ended?.(active)
      if (!active) return
      setMoving(null)
      // The click that follows this release must not open the card.
      const swallow = (c: Event) => { c.stopPropagation(); c.preventDefault() }
      window.addEventListener('click', swallow, { capture: true, once: true })
      setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 200)
      if (ev.type === 'pointercancel') return
      const card = layout.cards.get(id)
      if (!card) return
      const before = pins[id] ?? null
      pin(id, card.x + (ev.clientX - from) / zoom())
        .then(() => app.notify(t('The card moved. The family links did not change'), [{ label: t('Undo'), run: () => { void pin(id, before) } }]))
        .catch((err: Error) => app.notify(`${t('Could not save')}: ${err.message}`))
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }
  return { moving, startMove }
}
