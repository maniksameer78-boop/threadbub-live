import { useEffect, useRef, useState } from 'react'

export default function OtpVerification({
  target = '',
  onVerified,
  onCancel,
  t = (text) => text,
}) {
  const [email, setEmail] = useState(target)
  const [otp, setOtp] = useState('')
  const [step, setStep] = useState('EMAIL')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const otpInputRef = useRef(null)

  useEffect(() => {
    if (step === 'OTP') {
      otpInputRef.current?.focus()
    }
  }, [step])

  const handleSendOtp = async (event) => {
    event.preventDefault()
    setError('')

    const cleanEmail = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError(t('Please enter a valid email address.'))
      return
    }

    setLoading(true)
    const controller = new AbortController()
    const timeoutId = window.setTimeout(() => controller.abort(), 25000)
    try {
      const response = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail }),
        signal: controller.signal,
      })
      const data = await response.json()
      if (!response.ok) {
        throw new Error(t(data.message || 'Could not send verification code.'))
      }
      setEmail(cleanEmail)
      setStep('OTP')
    } catch (requestError) {
      setError(requestError.name === 'AbortError'
        ? t('Email delivery timed out. Check the email provider settings.')
        : t(requestError.message || 'Could not send verification code.'))
    } finally {
      window.clearTimeout(timeoutId)
      setLoading(false)
    }
  }

  const handleVerifyOtp = async (event) => {
    event.preventDefault()
    setError('')

    const cleanOtp = otp.trim()
    if (!/^\d{6}$/.test(cleanOtp)) {
      setError(t('Enter the 6-digit verification code.'))
      return
    }

    setLoading(true)
    try {
      const response = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase(), otp: cleanOtp }),
      })
      const data = await response.json()
      if (!response.ok || !data.token) {
        throw new Error(t(data.message || 'Invalid or expired verification code.'))
      }
      onVerified?.(data)
    } catch (requestError) {
      setError(t(requestError.message || 'Could not verify the code.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
      <h2 className="text-xl font-bold text-slate-900">{t('Email verification')}</h2>
      {step === 'EMAIL' ? (
        <form onSubmit={handleSendOtp}>
          <label htmlFor="otp-email" className="mt-4 block text-sm font-medium text-slate-700">
            {t('Email address')}
          </label>
          <input
            id="otp-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm"
            required
          />
          <button
            type="submit"
            disabled={loading}
            className="mt-4 w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {loading ? t('Sending code...') : t('Send verification code')}
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp}>
          <p className="mt-3 text-sm text-slate-600">
            {t('Enter the 6-digit code sent to')} <strong>{email}</strong>.
          </p>
          <label htmlFor="otp-code" className="sr-only">{t('Verification code')}</label>
          <input
            id="otp-code"
            ref={otpInputRef}
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            enterKeyHint="done"
            pattern="[0-9]{6}"
            maxLength={6}
            value={otp}
            onChange={(event) => setOtp(event.target.value.replace(/\D/g, ''))}
            onPaste={(event) => {
              event.preventDefault()
              const pastedOtp = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
              setOtp(pastedOtp)
              setError('')
            }}
            placeholder={t('6-digit code')}
            className="mt-4 w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm tracking-[0.3em]"
            required
          />
          <div className="mt-4 flex gap-2">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {loading ? t('Verifying...') : t('Verify code')}
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setError('')
                setOtp('')
                setStep('EMAIL')
              }}
              className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-semibold disabled:opacity-50"
            >
              {t('Change')}
            </button>
          </div>
        </form>
      )}
      {error && <p role="alert" className="mt-3 text-sm font-medium text-rose-600">{error}</p>}
      <button
        type="button"
        disabled={loading}
        onClick={onCancel}
        className="mt-4 w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold disabled:opacity-50"
      >
        {t('Cancel')}
      </button>
    </section>
  )
}
