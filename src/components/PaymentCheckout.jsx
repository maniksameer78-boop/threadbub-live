import { useState } from 'react'

const loadRazorpayScript = () => new Promise((resolve, reject) => {
  if (window.Razorpay) {
    resolve()
    return
  }

  const existingScript = document.getElementById('razorpay-checkout-script')
  if (existingScript) {
    existingScript.addEventListener('load', () => resolve(), { once: true })
    existingScript.addEventListener(
      'error',
      () => reject(new Error('Razorpay checkout could not be loaded.')),
      { once: true },
    )
    return
  }

  const script = document.createElement('script')
  script.id = 'razorpay-checkout-script'
  script.src = 'https://checkout.razorpay.com/v1/checkout.js'
  script.async = true
  script.onload = () => resolve()
  script.onerror = () => {
    script.remove()
    reject(new Error('Razorpay checkout could not be loaded.'))
  }
  document.body.appendChild(script)
})

const readApiJson = async (response, t) => {
  const body = await response.text()
  let data

  try {
    data = JSON.parse(body)
  } catch {
    if (body.trimStart().startsWith('<')) {
      throw new Error(
        t('The API returned an HTML page instead of JSON. Restart the app with npm run dev and confirm the API server is running.'),
      )
    }
    throw new Error(t(`The API returned an invalid response (HTTP ${response.status}).`))
  }

  if (!response.ok) {
    const message = data && typeof data === 'object' && typeof data.message === 'string'
      ? data.message
      : t('The API request failed.')
    throw new Error(message)
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error(t(`The API returned an invalid response (HTTP ${response.status}).`))
  }

  return data
}

export default function PaymentCheckout({
  amountInRupees,
  items,
  customer,
  onSuccess,
  onCancel,
  t = (text) => text,
}) {
  const [loading, setLoading] = useState(false)
  const [statusMessage, setStatusMessage] = useState('')
  const [error, setError] = useState('')

  const handlePay = async () => {
    setError('')
    setStatusMessage('')
    setLoading(true)

    try {
      const customerToken = localStorage.getItem('customer_token')
      if (!customerToken) throw new Error(t('Please verify your email before paying.'))

      const orderResponse = await fetch('/api/create-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${customerToken}`,
        },
        body: JSON.stringify({
          items: items.map(({ id, qty, color, size, image }) => ({
            productId: id,
            qty,
            color,
            size,
            image,
          })),
          shippingAddress: customer?.address || '',
        }),
      })
      const orderData = await readApiJson(orderResponse, t)

      await loadRazorpayScript()
      if (!window.Razorpay) throw new Error(t('Razorpay checkout could not be loaded.'))

      const checkout = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency || 'INR',
        name: 'THREADBUB',
        description: t('Order payment'),
        order_id: orderData.orderId,
        prefill: {
          name: customer?.name || '',
          email: customer?.email || '',
          contact: customer?.phone || '',
        },
        handler: async (paymentResponse) => {
          setLoading(true)
          setStatusMessage(t('Verifying payment...'))
          setError('')
          try {
            const verifyResponse = await fetch('/api/verify-payment', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${customerToken}`,
              },
              body: JSON.stringify({
                razorpay_order_id: paymentResponse.razorpay_order_id,
                razorpay_payment_id: paymentResponse.razorpay_payment_id,
                razorpay_signature: paymentResponse.razorpay_signature,
              }),
            })
            const verifyData = await readApiJson(verifyResponse, t)
            if (!verifyResponse.ok || !verifyData.verified || !verifyData.order) {
              throw new Error(verifyData.message || t('Payment verification failed.'))
            }

            setStatusMessage(t('Payment verified successfully!'))
            setLoading(false)
            onSuccess?.(verifyData.order)
          } catch (verificationError) {
            setError(t(verificationError.message || 'Payment verification failed.'))
            setLoading(false)
          }
        },
        modal: {
          ondismiss: () => setLoading(false),
        },
      })

      checkout.on('payment.failed', (failure) => {
        setError(
          t(failure.error?.description || 'Payment failed. Please try again.'),
        )
        setLoading(false)
      })
      checkout.open()
    } catch (paymentError) {
      setError(t(paymentError.message || 'Could not start payment.'))
      setLoading(false)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between rounded-xl bg-slate-50 p-4">
        <span className="font-medium">{t('Total Amount')}</span>
        <span className="text-lg font-bold">
          ₹{Number(amountInRupees || 0).toLocaleString('en-IN')}
        </span>
      </div>
      <button
        type="button"
        onClick={handlePay}
        disabled={loading || !items?.length}
        className="w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white disabled:opacity-50"
      >
        {loading ? t('Processing...') : t('Pay securely with Razorpay')}
      </button>
      {statusMessage && (
        <p role="status" className="text-sm text-emerald-700">{statusMessage}</p>
      )}
      {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
      <button
        type="button"
        onClick={onCancel}
        disabled={loading}
        className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold disabled:opacity-50"
      >
        {t('Back')}
      </button>
    </div>
  )
}
