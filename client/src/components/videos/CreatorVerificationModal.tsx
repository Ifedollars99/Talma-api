import { useEffect, useState } from 'react'
import { useAuth } from '../../lib/auth'
import { ApiError } from '../../lib/apiClient'
import { useCompleteCreatorWhatsApp } from '../../hooks/useCreators'
import {
  isWhatsAppGroupUrl,
  normalizeWhatsAppUrl,
  WHATSAPP_LINK_ERROR,
} from '../../lib/whatsapp'
import Modal from '../ui/Modal'

interface CreatorVerificationModalProps {
  open: boolean
  onClose: () => void
  onVerified?: () => void
}

type Step = 'form' | 'success'

/**
 * Educator verification is a single step: add a WhatsApp group or community
 * link. A valid link approves the account immediately, which unlocks uploads
 * and shows the educator badge on the profile.
 */
export default function CreatorVerificationModal({
  open,
  onClose,
  onVerified,
}: CreatorVerificationModalProps) {
  const { user, refreshUser } = useAuth()
  const completeWhatsApp = useCompleteCreatorWhatsApp()

  const [step, setStep] = useState<Step>('form')
  const [whatsappUrl, setWhatsappUrl] = useState(user?.whatsappUrl ?? '')
  const [error, setError] = useState<string | null>(null)
  const [updated, setUpdated] = useState(false)

  useEffect(() => {
    if (!open) return
    setStep('form')
    setWhatsappUrl(user?.whatsappUrl ?? '')
    setError(null)
    setUpdated(false)
    // Reset only when the modal opens. A background user refresh must not wipe
    // the link the user is currently typing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const finish = () => {
    setError(null)
    if (!isWhatsAppGroupUrl(whatsappUrl)) {
      setError(WHATSAPP_LINK_ERROR)
      return
    }
    const wasApproved = user?.creatorStatus === 'approved'
    completeWhatsApp.mutate(
      { whatsappUrl: normalizeWhatsAppUrl(whatsappUrl) },
      {
        onSuccess: async () => {
          await refreshUser()
          setUpdated(wasApproved)
          setStep('success')
          onVerified?.()
        },
        onError: (caught) => {
          setError(
            caught instanceof ApiError
              ? caught.message
              : 'We could not save your WhatsApp link. Please try again.',
          )
        },
      },
    )
  }

  const pending = completeWhatsApp.isPending
  const alreadyVerified = user?.creatorStatus === 'approved'

  const close = () => {
    if (pending) return
    onClose()
  }

  const labelClass = 'block text-sm font-medium text-[#4d554d] mb-1.5'
  const fieldClass =
    'w-full rounded-xl border border-[#e6e9e6] px-4 py-2.5 text-[#0a0a0a] focus:outline-none focus:ring-2 focus:ring-[#f5c842]'

  return (
    <Modal
      open={open}
      onClose={close}
      closeOnBackdrop={!pending}
      className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
      labelledBy="creator-verification-title"
    >
      {step === 'success' ? (
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#f5c842] text-[#0a0a0a]">
            <i className="bi bi-patch-check-fill text-3xl" />
          </div>
          <h3
            id="creator-verification-title"
            className="font-heading text-2xl font-semibold text-[#0a0a0a]"
          >
            {updated ? 'WhatsApp link updated' : 'Welcome to being an educator!'}
          </h3>
          <p className="mt-2 text-sm text-[#4d554d]">
            {updated
              ? 'Your new WhatsApp group link is now live on Home. Students will see it on your educator card.'
              : "You're verified. Your WhatsApp community is now live on Home, and you can upload videos and media straight away."}
          </p>
          <button
            type="button"
            onClick={close}
            className="mt-6 w-full rounded-xl bg-[#0a0a0a] px-5 py-2.5 font-semibold text-white"
          >
            {updated ? 'Done' : 'Start teaching'}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-[#fdf5d7] text-[#8a6d00]">
              <i className="bi bi-whatsapp text-2xl" />
            </div>
            <h3
              id="creator-verification-title"
              className="font-heading text-2xl font-semibold text-[#0a0a0a]"
            >
              {alreadyVerified ? 'Update your WhatsApp link' : 'Verify with WhatsApp'}
            </h3>
            <p className="mt-2 text-sm text-[#4d554d]">
              {alreadyVerified
                ? 'Your educator account is verified. Save a new group link to update the WhatsApp community students see on Home.'
                : 'Add a WhatsApp group or community link. Students will use it to join your lessons, and your educator account is verified as soon as you save it.'}
            </p>
          </div>

          {alreadyVerified && (
            <div className="rounded-xl border border-[#f5c842]/50 bg-[#fdf5d7] px-4 py-3 text-sm text-[#6b5400]">
              <i className="bi bi-patch-check-fill me-2" />
              Your account is already verified. Saving a new link only updates your Home card.
            </div>
          )}

          <div>
            <label htmlFor="creator-whatsapp" className={labelClass}>
              WhatsApp group or community link
            </label>
            <input
              id="creator-whatsapp"
              value={whatsappUrl}
              onChange={(event) => setWhatsappUrl(event.target.value)}
              type="url"
              autoComplete="url"
              placeholder="https://chat.whatsapp.com/…"
              className={fieldClass}
            />
            <p className="mt-1 text-xs text-[#7b857b]">
              Students will see this link on your Home card so they can join your community.
            </p>
          </div>

          {error && (
            <div className="rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm text-[#991b1b]">
              {error}
            </div>
          )}

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={close}
              disabled={pending}
              className="flex-1 rounded-xl border border-[#e6e9e6] px-4 py-2.5 font-semibold text-[#4d554d] disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={finish}
              disabled={pending}
              className="flex-1 rounded-xl bg-[#f5c842] px-4 py-2.5 font-semibold text-[#0a0a0a] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pending
                ? 'Saving…'
                : alreadyVerified
                  ? 'Save WhatsApp link'
                  : 'Verify and continue'}
            </button>
          </div>
        </div>
      )}
    </Modal>
  )
}
