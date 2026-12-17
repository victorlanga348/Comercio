import { useEffect, useState } from 'react'
import { FieldError } from './FieldError'

export interface ConfirmModalProps {
  open: boolean
  title: string
  description: string
  confirmLabel?: string
  danger?: boolean
  requireReason?: boolean
  reasonLabel?: string
  loading?: boolean
  onCancel: () => void
  onConfirm: (reason?: string) => void | Promise<void>
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = 'Confirmar',
  danger = false,
  requireReason = false,
  reasonLabel = 'Motivo / justificação (mínimo 5 caracteres)',
  loading = false,
  onCancel,
  onConfirm,
}: ConfirmModalProps) {
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string>()

  useEffect(() => {
    if (!open) {
      setReason('')
      setError(undefined)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !loading) {
        onCancel()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, loading, onCancel])

  if (!open) return null

  const handleConfirm = () => {
    if (requireReason) {
      const clean = reason.trim()
      if (clean.length < 5) {
        setError('Indique um motivo com pelo menos 5 caracteres.')
        return
      }
      setError(undefined)
      void onConfirm(clean)
      return
    }
    void onConfirm()
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget && !loading) onCancel()
      }}
    >
      <div
        className="modal-card stack"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
      >
        <div className="stack-sm">
          <h3 id="confirm-modal-title">{title}</h3>
          <p className="muted" style={{ margin: 0 }}>
            {description}
          </p>
        </div>

        {requireReason ? (
          <div className="field">
            <label htmlFor="confirm-modal-reason">{reasonLabel}</label>
            <textarea
              id="confirm-modal-reason"
              className={`textarea ${error ? 'input-invalid' : ''}`}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={500}
            />
            <FieldError message={error} />
          </div>
        ) : null}

        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn" onClick={onCancel} disabled={loading}>
            Cancelar
          </button>
          <button
            type="button"
            className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
            onClick={handleConfirm}
            disabled={loading}
          >
            {loading ? 'A processar...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
