import { useEffect, useRef, useState } from "react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const INK = "#111827"

/**
 * A pad to sign on with a mouse, pen or finger. `onSave` gets a PNG with a
 * transparent background, cropped to the ink so it sits neatly on a page.
 */
export function SignaturePad({
  onSave,
  disabled,
  className,
}: {
  onSave: (png: Blob) => Promise<void>
  disabled?: boolean
  className?: string
}) {
  const { t } = useTranslation()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const last = useRef<{ x: number; y: number } | null>(null)
  const [empty, setEmpty] = useState(true)
  const [saving, setSaving] = useState(false)

  // Match the drawing surface to the screen's pixel density so lines stay
  // sharp; resizing clears the pad.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const fit = () => {
      const ratio = window.devicePixelRatio || 1
      const { width, height } = canvas.getBoundingClientRect()
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      const ctx = canvas.getContext("2d")
      if (!ctx) return
      ctx.scale(ratio, ratio)
      ctx.lineCap = "round"
      ctx.lineJoin = "round"
      ctx.strokeStyle = INK
      ctx.lineWidth = 2.2
      setEmpty(true)
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [])

  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }

  function start(e: React.PointerEvent<HTMLCanvasElement>) {
    if (disabled || saving) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const p = point(e)
    last.current = p
    const ctx = e.currentTarget.getContext("2d")
    if (!ctx) return
    // A tap leaves a dot.
    ctx.beginPath()
    ctx.arc(p.x, p.y, ctx.lineWidth / 2, 0, Math.PI * 2)
    ctx.fillStyle = INK
    ctx.fill()
    setEmpty(false)
  }

  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    const from = last.current
    if (!from) return
    const ctx = e.currentTarget.getContext("2d")
    if (!ctx) return
    const to = point(e)
    // A curve through the midpoint smooths the line between samples.
    const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }
    ctx.beginPath()
    ctx.moveTo(from.x, from.y)
    ctx.quadraticCurveTo(from.x, from.y, mid.x, mid.y)
    ctx.lineTo(to.x, to.y)
    ctx.stroke()
    last.current = to
  }

  function end() {
    last.current = null
  }

  function clear() {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx) return
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.restore()
    setEmpty(true)
  }

  async function save() {
    const canvas = canvasRef.current
    if (!canvas) return
    const blob = await cropToInk(canvas)
    if (!blob) return
    setSaving(true)
    try {
      await onSave(blob)
      clear()
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={cn("space-y-2", className)}>
      <div className="relative rounded-md border bg-white">
        <canvas
          ref={canvasRef}
          aria-label={t("signature.pad_label")}
          className="block h-44 w-full cursor-crosshair touch-none"
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
        />
        <div className="pointer-events-none absolute inset-x-6 bottom-10 border-b border-dashed border-gray-300" />
        {empty && (
          <span className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-sm text-gray-400">
            {t("signature.pad_hint")}
          </span>
        )}
      </div>
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={clear}
          disabled={empty || saving}
        >
          {t("signature.clear")}
        </Button>
        <Button
          type="button"
          onClick={() => void save()}
          disabled={empty || saving || disabled}
        >
          {saving ? t("actions.saving") : t("signature.save")}
        </Button>
      </div>
    </div>
  )
}

/** Copies the inked area (plus a margin) to a new canvas and returns a PNG. */
function cropToInk(canvas: HTMLCanvasElement): Promise<Blob | null> {
  const ctx = canvas.getContext("2d")
  if (!ctx) return Promise.resolve(null)
  const { width, height } = canvas
  const pixels = ctx.getImageData(0, 0, width, height).data
  let top = height
  let left = width
  let right = -1
  let bottom = -1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (pixels[(y * width + x) * 4 + 3] > 0) {
        if (x < left) left = x
        if (x > right) right = x
        if (y < top) top = y
        if (y > bottom) bottom = y
      }
    }
  }
  if (right < 0) return Promise.resolve(null)
  const margin = Math.round(8 * (window.devicePixelRatio || 1))
  left = Math.max(0, left - margin)
  top = Math.max(0, top - margin)
  right = Math.min(width - 1, right + margin)
  bottom = Math.min(height - 1, bottom + margin)
  const out = document.createElement("canvas")
  out.width = right - left + 1
  out.height = bottom - top + 1
  out
    .getContext("2d")
    ?.drawImage(
      canvas,
      left,
      top,
      out.width,
      out.height,
      0,
      0,
      out.width,
      out.height
    )
  return new Promise((resolve) => out.toBlob(resolve, "image/png"))
}
