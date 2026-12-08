import { useRef, useState } from 'react'
import { createWorker } from 'tesseract.js'
import { parseReceipt } from '../utils/parseReceipt.mjs'

function formatCents(cents) {
  return '$' + (cents / 100).toFixed(2)
}

export default function ReceiptScanner({ cameraRef, onBusyChange, onImport }) {
  const photos = useRef(null)
  const scanning = useRef(false)
  const [busy, setBusy] = useState(false)
  const [review, setReview] = useState(null)
  const [error, setError] = useState('')

  async function scan(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || scanning.current) return

    scanning.current = true
    setBusy(true)
    onBusyChange(true)
    setReview(null)
    setError('')
    let worker

    try {
      const base = new URL(import.meta.env.BASE_URL, window.location.href)
      const assets = new URL('ocr/', base)
      worker = await createWorker('eng', 1, {
        workerPath: new URL('worker.min.js', assets).href,
        corePath: new URL('core/', assets).href,
        langPath: new URL('lang/', assets).href,
        workerBlobURL: false,
      })
      const { data: { text } } = await worker.recognize(file)
      const receipt = parseReceipt(text)
      if (receipt.items.length === 0) {
        setError('No items could be read. Try a sharper photo or enter the items manually.')
        return
      }
      setReview(receipt)
    } catch (err) {
      console.error('Receipt scan failed', err)
      setError('Could not scan this photo. Try a clear JPG or PNG. If you are offline, open the latest app online once to prepare scanning.')
    } finally {
      try {
        await worker?.terminate()
      } finally {
        scanning.current = false
        setBusy(false)
        onBusyChange(false)
      }
    }
  }

  function applyReceipt() {
    if (onImport(review) !== false) setReview(null)
  }

  return (
    <section className="sb-card sb-stack">
      <div className="sb-section-heading">
        <h2 className="black-word">Scan Receipt</h2>

        <button
          type="button"
          className="sb-secondary"
          disabled={busy}
          onClick={() => photos.current?.click()}
        >
          Choose Photo
        </button>
      </div>

      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={scan}
        hidden
      />

      <input
        ref={photos}
        type="file"
        accept="image/*"
        onChange={scan}
        hidden
      />
      {busy && <p role="status">Reading receipt…</p>}
      {error && <p role="alert" className="sb-error">{error}</p>}
      {review && (
        <div className="sb-stack">
          <strong>Review scanned items</strong>
          <ul className="sb-results">
            {review.items.map((item, index) => (
              <li key={index}><span>{item.name}</span><strong>{formatCents(item.cents)}</strong></li>
            ))}
          </ul>
          <p>Tax {review.taxCents === null ? '—' : formatCents(review.taxCents)} · Tip {review.tipCents === null ? '—' : formatCents(review.tipCents)}</p>
          {review.warnings.map((warning) => <p key={warning} className="sb-hint">{warning}</p>)}
          <p className="sb-hint">After import, edit any incorrect values and select the people sharing each item.</p>
          <button type="button" className="sb-primary" onClick={applyReceipt}>Apply to Bill</button>
        </div>
      )}
    </section>
  )
}
