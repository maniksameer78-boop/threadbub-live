import express from 'express'
import 'dotenv/config'
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import nodemailer from 'nodemailer'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import initSqlJs from 'sql.js'

const SQL = await initSqlJs()

class DatabaseSync {
  constructor(filename) {
    this.filename = filename
    const data = existsSync(filename) ? readFileSync(filename) : undefined
    this.database = new SQL.Database(data ? new Uint8Array(data) : undefined)
    this.inTransaction = false
  }
  save() {
    writeFileSync(this.filename, Buffer.from(this.database.export()))
  }
  exec(source) {
    const normalized = source.trim().toUpperCase()
    if (/^BEGIN(?:\s+IMMEDIATE|\s+DEFERRED)?(?:\s*;)?$/.test(normalized)) {
      if (!this.inTransaction) {
        this.database.exec('BEGIN')
        this.inTransaction = true
      }
    } else if (/^COMMIT(?:\s*;)?$/.test(normalized)) {
      if (this.inTransaction) {
        this.database.exec('COMMIT')
        this.inTransaction = false
      }
    } else if (/^ROLLBACK(?:\s*;)?$/.test(normalized)) {
      if (this.inTransaction) {
        this.database.exec('ROLLBACK')
        this.inTransaction = false
      }
    } else {
      this.database.exec(source)
    }
    this.save()
  }
  prepare(source) {
    const database = this.database
    const filename = this.filename
    return {
      run(...parameters) {
        const statement = database.prepare(source)
        statement.bind(parameters)
        while (statement.step()) {}
        statement.free()
        const changes = database.getRowsModified()
        const row = database.exec('SELECT last_insert_rowid() AS id')
        const lastInsertRowid = row[0]?.values[0]?.[0] ?? 0
        writeFileSync(filename, Buffer.from(database.export()))
        return { changes, lastInsertRowid }
      },
      get(...parameters) {
        const statement = database.prepare(source)
        statement.bind(parameters)
        const found = statement.step()
        const result = found ? statement.getAsObject() : undefined
        statement.free()
        return result
      },
      all(...parameters) {
        const statement = database.prepare(source)
        statement.bind(parameters)
        const rows = []
        while (statement.step()) rows.push(statement.getAsObject())
        statement.free()
        return rows
      },
    }
  }
}

const app = express()
const port = Number(process.env.PORT) || 5000
const directory = dirname(fileURLToPath(import.meta.url))
const distDirectory = join(directory, 'dist')
const databaseDirectory = process.env.DATA_DIR || directory
if (!existsSync(databaseDirectory)) {
  mkdirSync(databaseDirectory, { recursive: true })
}
const database = new DatabaseSync(join(databaseDirectory, 'website.db'))
const OTP_EXPIRY_MS = 5 * 60 * 1000
const OTP_ATTEMPT_LIMIT = 3
const OTP_RESEND_LIMIT = 5
const OTP_LOCKOUT_MS = 60 * 60 * 1000
const DEFAULT_PAYMENT_PRODUCTS = {
  '1': {
    name: 'Oversized Heavyweight Hoodie',
    price: 1599,
    sizes: ['S', 'M', 'L', 'XL'],
    variants: [{ color: 'Midnight Black' }, { color: 'Sage Green' }],
  },
  '2': {
    name: 'Urban Fleece Street Hoodie',
    price: 1699,
    sizes: ['S', 'M', 'L', 'XL'],
    variants: [{ color: 'Sage Green' }, { color: 'Ivory Cream' }],
  },
}

database.exec(`
  CREATE TABLE IF NOT EXISTS app_status (
    id INTEGER PRIMARY KEY,
    message TEXT NOT NULL
  )
`)

database.prepare(`
  INSERT OR IGNORE INTO app_status (id, message)
  VALUES (1, 'SQLite database connected')
`).run()

database.exec(`
  CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    payload TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_code TEXT NOT NULL UNIQUE,
    payload TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS admin_credentials (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    username TEXT NOT NULL,
    passkey TEXT NOT NULL,
    api_key TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS customer_accounts (
    email TEXT PRIMARY KEY,
    email_verified_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS customer_otp_challenges (
    email TEXT PRIMARY KEY,
    otp_hash TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    resend_count INTEGER NOT NULL DEFAULT 0,
    locked_until INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS razorpay_payment_orders (
    razorpay_order_id TEXT PRIMARY KEY,
    customer_email TEXT NOT NULL,
    amount INTEGER NOT NULL,
    currency TEXT NOT NULL,
    items_json TEXT NOT NULL,
    shipping_address TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'created',
    payment_id TEXT UNIQUE,
    order_id INTEGER,
    created_at TEXT NOT NULL
  );
`)

database.prepare(`
  INSERT OR IGNORE INTO admin_credentials (id, username, passkey, api_key)
  VALUES (1, ?, ?, ?)
`).run(
  process.env.ADMIN_USERNAME || 'sameer1',
  process.env.ADMIN_PASSKEY || '',
  process.env.ADMIN_API_KEY || '',
)

database.exec(`
  CREATE TABLE IF NOT EXISTS store_information (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    about_us TEXT NOT NULL DEFAULT '',
    contact_details TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL
  )
`)
database.prepare(`
  INSERT OR IGNORE INTO store_information (id, about_us, contact_details, updated_at)
  VALUES (1, '', '', ?)
`).run(new Date().toISOString())


app.post(
  '/api/webhooks/razorpay',
  express.raw({ type: 'application/json', limit: '1mb' }),
  (request, response) => {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET
    if (!webhookSecret) {
      response.status(503).json({ message: 'Webhook secret not configured.' })
      return
    }

    const signature = String(request.headers['x-razorpay-signature'] || '')
    const rawBody = request.body
    if (!Buffer.isBuffer(rawBody) || !/^[a-f0-9]{64}$/i.test(signature)) {
      response.status(400).json({ message: 'Invalid webhook request.' })
      return
    }

    const expectedSignature = createHmac('sha256', webhookSecret)
      .update(rawBody)
      .digest()
    const suppliedSignature = Buffer.from(signature, 'hex')
    if (
      suppliedSignature.length !== expectedSignature.length ||
      !timingSafeEqual(suppliedSignature, expectedSignature)
    ) {
      response.status(400).json({ message: 'Invalid webhook signature.' })
      return
    }

    let event
    try {
      event = JSON.parse(rawBody.toString('utf8'))
    } catch {
      response.status(400).json({ message: 'Invalid webhook JSON.' })
      return
    }

    if (event?.event !== 'payment.captured') {
      response.json({ received: true })
      return
    }

    const payment = event.payload?.payment?.entity
    const razorpayOrderId = String(payment?.order_id || '')
    const paymentId = String(payment?.id || '')
    if (
      !/^order_[A-Za-z0-9]+$/.test(razorpayOrderId) ||
      !/^pay_[A-Za-z0-9]+$/.test(paymentId) ||
      payment.status !== 'captured'
    ) {
      response.status(400).json({ message: 'Invalid captured payment event.' })
      return
    }

    const paymentOrder = database.prepare(`
      SELECT customer_email, amount, currency, items_json, shipping_address,
             status, payment_id, order_id
      FROM razorpay_payment_orders WHERE razorpay_order_id = ?
    `).get(razorpayOrderId)
    if (!paymentOrder) {
      response.status(404).json({ message: 'Payment order was not found.' })
      return
    }
    if (
      payment.amount !== paymentOrder.amount ||
      payment.currency !== paymentOrder.currency
    ) {
      console.error('Razorpay webhook amount or currency did not match the stored order.')
      response.status(400).json({ message: 'Payment does not match the stored order.' })
      return
    }

    database.exec('BEGIN IMMEDIATE')
    try {
      const currentPaymentOrder = database.prepare(`
        SELECT customer_email, amount, currency, items_json, shipping_address,
               status, payment_id, order_id
        FROM razorpay_payment_orders WHERE razorpay_order_id = ?
      `).get(razorpayOrderId)

      if (currentPaymentOrder.status === 'created') {
        const createdAt = new Date().toISOString()
        const orderCode = `HD-${Date.now()}-${randomInt(1000, 10000)}`
        const order = {
          orderCode,
          customerEmail: currentPaymentOrder.customer_email,
          shippingAddress: currentPaymentOrder.shipping_address,
          items: JSON.parse(currentPaymentOrder.items_json),
          total: currentPaymentOrder.amount / 100,
          paymentMethod: 'Razorpay',
          paymentConfirmed: true,
          paymentId,
          status: 'Confirmed',
          createdAt,
        }
        const result = database.prepare(`
          INSERT INTO orders (order_code, payload, created_at) VALUES (?, ?, ?)
        `).run(orderCode, JSON.stringify(order), createdAt)
        const updatedPayment = database.prepare(`
          UPDATE razorpay_payment_orders
          SET status = 'verified', payment_id = ?, order_id = ?
          WHERE razorpay_order_id = ? AND status = 'created'
        `).run(paymentId, Number(result.lastInsertRowid), razorpayOrderId)
        if (updatedPayment.changes !== 1) {
          throw new Error('Razorpay payment order was concurrently processed.')
        }
      } else if (currentPaymentOrder.status === 'verified') {
        if (currentPaymentOrder.payment_id !== paymentId || !currentPaymentOrder.order_id) {
          console.warn('Ignoring a captured payment that does not match the verified payment.')
        } else {
          const savedOrder = database.prepare(
            'SELECT payload FROM orders WHERE id = ?',
          ).get(currentPaymentOrder.order_id)
          if (!savedOrder) {
            throw new Error('Verified Razorpay payment is missing its order record.')
          }
          const order = {
            ...JSON.parse(savedOrder.payload),
            paymentConfirmed: true,
            paymentId,
            status: 'Confirmed',
          }
          database.prepare('UPDATE orders SET payload = ? WHERE id = ?')
            .run(JSON.stringify(order), currentPaymentOrder.order_id)
        }
      }

      database.exec('COMMIT')
      response.json({ received: true })
    } catch (error) {
      database.exec('ROLLBACK')
      console.error('Razorpay webhook order update failed:', error.message)
      response.status(500).json({ message: 'Could not process Razorpay webhook.' })
    }
  },
)

app.use(express.json())

const createAdminToken = () => {
  const encode = (value) =>
    Buffer.from(JSON.stringify(value)).toString('base64url')
  const header = encode({ alg: 'HS256', typ: 'JWT' })
  const payload = encode({
    role: 'admin',
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 8,
  })
  const signature = createHmac('sha256', process.env.JWT_SECRET)
    .update(`${header}.${payload}`)
    .digest('base64url')
  return `${header}.${payload}.${signature}`
}

const createCustomerToken = (email) => {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const header = encode({ alg: 'HS256', typ: 'JWT' })
  const payload = encode({
    role: 'customer',
    email,
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 30,
  })
  const signature = createHmac('sha256', process.env.JWT_SECRET)
    .update(`${header}.${payload}`)
    .digest('base64url')
  return `${header}.${payload}.${signature}`
}

const hashOtp = (email, otp) =>
  createHmac('sha256', process.env.OTP_HASH_SECRET || process.env.JWT_SECRET)
    .update(`${email}:${otp}`)
    .digest('hex')

const readTokenPayload = (request) => {
  const token = request.headers.authorization?.replace(/^Bearer\s+/i, '')
  if (!token || !process.env.JWT_SECRET) return null

  const [header, encodedPayload, signature] = token.split('.')
  if (!header || !encodedPayload || !signature) return null
  const expected = createHmac('sha256', process.env.JWT_SECRET)
    .update(`${header}.${encodedPayload}`)
    .digest('base64url')
  const actualBytes = Buffer.from(signature)
  const expectedBytes = Buffer.from(expected)
  if (
    actualBytes.length !== expectedBytes.length ||
    !timingSafeEqual(actualBytes, expectedBytes)
  ) return null

  try {
    const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString())
    return payload.exp > Math.floor(Date.now() / 1000) ? payload : null
  } catch {
    return null
  }
}

const requireAdmin = (request, response) => {
  if (readTokenPayload(request)?.role === 'admin') return true
  response.status(401).json({ message: 'Admin login required.' })
  return false
}

const requireCustomer = (request, response) => {
  const payload = readTokenPayload(request)
  if (payload?.role === 'customer' && payload.email) return payload
  response.status(401).json({ message: 'Email verification required.' })
  return null
}

const priceOrderItems = (items) => {
  if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
    throw new Error('A valid list of order items is required.')
  }

  let amount = 0
  const pricedItems = items.map((item) => {
    const productId = String(item?.productId ?? '')
    const quantity = Number(item?.qty)
    if (!productId || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 50) {
      throw new Error('Each item needs a valid product and quantity.')
    }

    const savedProduct = database.prepare(
      'SELECT payload FROM products WHERE id = ?',
    ).get(productId)
    const product = savedProduct
      ? JSON.parse(savedProduct.payload)
      : DEFAULT_PAYMENT_PRODUCTS[productId]
    const priceInPaise = Math.round(Number(product?.price) * 100)
    if (
      !product ||
      typeof product.name !== 'string' ||
      !Number.isSafeInteger(priceInPaise) ||
      priceInPaise < 100
    ) {
      throw new Error(`Product ${productId} is unavailable for online payment.`)
    }

    const variants = Array.isArray(product.variants) ? product.variants : []
    const selectedVariant = variants.find((variant) => variant.color === item.color)
    if (variants.length && !selectedVariant) {
      throw new Error(`Selected color is unavailable for ${product.name}.`)
    }
    const sizes = Array.isArray(product.sizes) ? product.sizes : []
    const size = String(item.size || '')
    if (sizes.length && !sizes.includes(size)) {
      throw new Error(`Selected size is unavailable for ${product.name}.`)
    }

    const photos = Array.isArray(selectedVariant?.photos) ? selectedVariant.photos : []
    const image = photos.includes(item.image) ? item.image : (photos[0] || '')
    amount += priceInPaise * quantity
    return {
      id: productId,
      name: product.name,
      price: priceInPaise / 100,
      color: selectedVariant?.color || '',
      size,
      image,
      qty: quantity,
    }
  })

  if (!Number.isSafeInteger(amount) || amount < 100) {
    throw new Error('The payment amount is invalid.')
  }
  return { items: pricedItems, amount }
}

app.post('/api/admin/login', (request, response) => {
  const credentials = database.prepare(
    'SELECT username, passkey FROM admin_credentials WHERE id = 1',
  ).get()
  const passkey = String(request.body?.passkey || '').trim()
  const username = String(request.body?.username || '').trim()

  if (!credentials?.passkey) {
    response.status(500).json({ message: 'Set ADMIN_PASSKEY in the .env file.' })
    return
  }

  if (!process.env.JWT_SECRET) {
    response.status(500).json({ message: 'JWT_SECRET environment variable missing' })
    return
  }

  if (
    username !== credentials.username ||
    passkey !== credentials.passkey
  ) {
    response.status(401).json({ message: 'Incorrect admin credentials.' })
    return
  }

  response.json({ token: createAdminToken() })
})

app.post('/api/auth/send-otp', async (request, response) => {
  const email = String(request.body?.email || '').trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    response.status(400).json({ message: 'Please enter a valid email address.' })
    return
  }
  if (!process.env.JWT_SECRET) {
    response.status(503).json({ message: 'JWT_SECRET is not configured.' })
    return
  }
  const brevoApiKey = process.env.BREVO_API_KEY?.trim()
  const brevoFromEmail = process.env.BREVO_FROM_EMAIL?.trim()
  const hasBrevo = Boolean(brevoApiKey)
  const hasResend = Boolean(process.env.RESEND_API_KEY)
  const hasSmtp = Boolean(
    process.env.SMTP_HOST &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASS,
  )
  if (hasBrevo && !brevoFromEmail) {
    response.status(503).json({
      message: 'BREVO_FROM_EMAIL is required when BREVO_API_KEY is set.',
    })
    return
  }
  if (!hasBrevo && !hasResend && !hasSmtp) {
    response.status(503).json({ message: 'Email delivery is not configured.' })
    return
  }
  const now = Date.now()
  const otp = String(randomInt(100000, 1000000))
  const otpHash = hashOtp(email, otp)
  const updatedAt = new Date(now).toISOString()
  const saveChallenge = database.prepare(`
    INSERT INTO customer_otp_challenges (
      email, otp_hash, expires_at, attempts, resend_count, locked_until, updated_at
    ) VALUES (?, ?, ?, 0, 0, 0, ?)
    ON CONFLICT(email) DO UPDATE SET
      otp_hash = excluded.otp_hash,
      expires_at = excluded.expires_at,
      attempts = 0,
      resend_count = CASE
        WHEN customer_otp_challenges.expires_at > ?
          AND customer_otp_challenges.locked_until = 0
          THEN customer_otp_challenges.resend_count + 1
        ELSE 0
      END,
      locked_until = 0,
      updated_at = excluded.updated_at
    WHERE customer_otp_challenges.locked_until <= ?
      AND (
        customer_otp_challenges.expires_at <= ?
        OR customer_otp_challenges.locked_until > 0
        OR (
          customer_otp_challenges.attempts < ?
          AND customer_otp_challenges.resend_count < ?
        )
      )
  `).run(
    email,
    otpHash,
    now + OTP_EXPIRY_MS,
    updatedAt,
    now,
    now,
    now,
    OTP_ATTEMPT_LIMIT,
    OTP_RESEND_LIMIT,
  )

  if (saveChallenge.changes === 0) {
    const challenge = database.prepare(`
      SELECT attempts, resend_count, locked_until FROM customer_otp_challenges WHERE email = ?
    `).get(email)
    if (challenge?.locked_until > now) {
      response.status(429).json({
        code: 'OTP_LOCKED',
        message: 'Login is temporarily locked after too many incorrect OTP attempts.',
        retryAfterSeconds: Math.ceil((challenge.locked_until - now) / 1000),
      })
      return
    }
    if (challenge?.attempts >= OTP_ATTEMPT_LIMIT) {
      response.status(429).json({
        code: 'OTP_LOCKED',
        message: 'Login is temporarily locked after too many incorrect OTP attempts.',
      })
      return
    }
    response.status(429).json({
      code: 'OTP_RESEND_LIMIT',
      message: 'OTP resend limit reached. Please wait until this OTP expires.',
      resendsRemaining: 0,
    })
    return
  }

  const emailSubject = 'THREADBUB email verification OTP'
  const emailText = `Your THREADBUB verification code is ${otp}. It expires in 5 minutes.`
  const emailHtml = `
    <div style="font-family:Arial,sans-serif">
      <h2>THREADBUB email verification</h2>
      <p>Use this verification code:</p>
      <p style="font-size:28px;font-weight:bold;letter-spacing:6px">${otp}</p>
      <p>This code expires in 5 minutes.</p>
    </div>
  `

  let deliveryProvider = 'smtp'
  try {
    if (hasBrevo) {
      deliveryProvider = 'Brevo'
      const brevoResponse = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': brevoApiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sender: {
            email: brevoFromEmail,
            name: process.env.BREVO_FROM_NAME?.trim() || 'THREADBUB',
          },
          to: [{ email }],
          subject: emailSubject,
          textContent: emailText,
          htmlContent: emailHtml,
        }),
        signal: AbortSignal.timeout(10000),
      })
      if (!brevoResponse.ok) {
        const brevoError = await brevoResponse.json().catch(() => null)
        throw new Error(
          brevoError?.message || `Brevo rejected the email (${brevoResponse.status}).`,
        )
      }
    } else if (hasResend) {
      deliveryProvider = 'Resend'
      const resendResponse = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: process.env.RESEND_FROM || 'THREADBUB <onboarding@resend.dev>',
          to: [email],
          subject: emailSubject,
          text: emailText,
          html: emailHtml,
        }),
      })
      if (!resendResponse.ok) {
        const resendError = await resendResponse.json().catch(() => null)
        throw new Error(resendError?.message || `Resend rejected the email (${resendResponse.status}).`)
      }
    } else {
      deliveryProvider = 'SMTP'
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT) || 587,
        secure: process.env.SMTP_SECURE === 'true',
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
        connectionTimeout: 15000,
        greetingTimeout: 15000,
        socketTimeout: 15000,
      })
      await transporter.sendMail({
        from: process.env.EMAIL_FROM || process.env.SMTP_FROM || process.env.SMTP_USER,
        to: email,
        subject: emailSubject,
        text: emailText,
        html: emailHtml,
      })
    }
  } catch (error) {
    console.error('Could not send OTP email:', error.message)
    database.prepare(`
      DELETE FROM customer_otp_challenges WHERE email = ? AND otp_hash = ?
    `).run(email, otpHash)
    const authenticationFailed =
      error.code === 'EAUTH' || error.responseCode === 535
    response.status(502).json({
      message: deliveryProvider === 'Brevo'
        ? 'Brevo could not send the email. Check the API key and verified sender address in Render.'
        : authenticationFailed
        ? 'Gmail rejected the sender login. Check that SMTP_USER is the full Gmail address and SMTP_PASS is an App Password for that same account.'
        : 'Could not send OTP email.',
    })
    return
  }

  const challenge = database.prepare(`
    SELECT resend_count FROM customer_otp_challenges WHERE email = ?
  `).get(email)
  response.json({
    sent: true,
    resendsRemaining: Math.max(0, OTP_RESEND_LIMIT - challenge.resend_count),
  })
})

app.post('/api/auth/verify-otp', (request, response) => {
  const email = String(request.body?.email || '').trim().toLowerCase()
  const otp = String(request.body?.otp || '').trim()
  if (!process.env.JWT_SECRET) {
    response.status(503).json({ message: 'JWT_SECRET is not configured.' })
    return
  }

  const record = database.prepare(`
    SELECT otp_hash, expires_at, attempts, locked_until
    FROM customer_otp_challenges WHERE email = ?
  `).get(email)

  if (record?.locked_until > Date.now()) {
    response.status(429).json({
      code: 'OTP_LOCKED',
      message: 'Login is temporarily locked after too many incorrect OTP attempts.',
      retryAfterSeconds: Math.ceil((record.locked_until - Date.now()) / 1000),
    })
    return
  }

  if (!record || record.expires_at <= Date.now()) {
    database.prepare(`
      DELETE FROM customer_otp_challenges WHERE email = ? AND expires_at <= ?
    `).run(email, Date.now())
    response.status(400).json({
      code: 'OTP_EXPIRED',
      message: 'OTP expired. Please request a new one.',
    })
    return
  }
  if (record.attempts >= OTP_ATTEMPT_LIMIT) {
    response.status(429).json({
      code: 'OTP_LOCKED',
      message: 'Login is temporarily locked after too many incorrect OTP attempts.',
    })
    return
  }

  const suppliedHash = /^\d{6}$/.test(otp) ? Buffer.from(hashOtp(email, otp), 'hex') : null
  const savedHash = Buffer.from(record.otp_hash, 'hex')
  const isValidOtp = suppliedHash
    && suppliedHash.length === savedHash.length
    && timingSafeEqual(suppliedHash, savedHash)

  if (!isValidOtp) {
    const attempts = record.attempts + 1
    const lockedUntil = attempts >= OTP_ATTEMPT_LIMIT ? Date.now() + OTP_LOCKOUT_MS : 0
    database.prepare(`
      UPDATE customer_otp_challenges SET attempts = ?, locked_until = ?
      WHERE email = ? AND otp_hash = ?
    `).run(attempts, lockedUntil, email, record.otp_hash)
    if (attempts >= OTP_ATTEMPT_LIMIT) {
      response.status(429).json({
        code: 'OTP_LOCKED',
        message: 'Login is temporarily locked after too many incorrect OTP attempts.',
        attemptsRemaining: 0,
        retryAfterSeconds: Math.ceil(OTP_LOCKOUT_MS / 1000),
      })
      return
    }
    response.status(400).json({
      code: 'OTP_INVALID',
      message: 'Invalid OTP.',
      attemptsRemaining: OTP_ATTEMPT_LIMIT - attempts,
    })
    return
  }

  const verifiedAt = new Date().toISOString()
  database.exec('BEGIN IMMEDIATE')
  try {
    const consumedChallenge = database.prepare(`
      DELETE FROM customer_otp_challenges
      WHERE email = ? AND otp_hash = ? AND expires_at > ? AND attempts < ?
    `).run(email, record.otp_hash, Date.now(), OTP_ATTEMPT_LIMIT)
    if (consumedChallenge.changes === 0) {
      database.exec('ROLLBACK')
      response.status(400).json({
        code: 'OTP_EXPIRED',
        message: 'OTP expired. Please request a new one.',
      })
      return
    }
    database.prepare(`
      INSERT OR IGNORE INTO customer_accounts (email, email_verified_at, created_at)
      VALUES (?, ?, ?)
    `).run(email, verifiedAt, verifiedAt)
    database.exec('COMMIT')
  } catch (error) {
    database.exec('ROLLBACK')
    throw error
  }

  response.json({ token: createCustomerToken(email), email })
})

app.get('/api/products', (_request, response) => {
  const rows = database.prepare(
    'SELECT id, payload FROM products ORDER BY created_at DESC',
  ).all()
  response.json(rows.map(({ id, payload }) => ({
    ...JSON.parse(payload),
    id,
    _id: id,
  })))

})

app.get('/api/store-info', (_request, response) => {
  const storeInfo = database.prepare(`
    SELECT about_us AS aboutUs, contact_details AS contactDetails
    FROM store_information WHERE id = 1
  `).get()
  response.json(storeInfo || { aboutUs: '', contactDetails: '' })
})

app.post('/api/products', (request, response) => {
  if (!requireAdmin(request, response)) return
  const product = request.body
  if (
    !product ||
    typeof product.name !== 'string' ||
    !product.name.trim() ||
    !Number.isFinite(Number(product.price)) ||
    !Array.isArray(product.variants)
  ) {
    response.status(400).json({ message: 'Valid product name, price, and variants are required.' })
    return
  }

  const id = String(product.id || Date.now())
  const createdAt = new Date().toISOString()
  const savedProduct = { ...product, id, createdAt }
  database.prepare(
    'INSERT INTO products (id, payload, created_at) VALUES (?, ?, ?)',
  ).run(id, JSON.stringify(savedProduct), createdAt)
  response.status(201).json({ ...savedProduct, _id: id })
})

app.patch('/api/products/:id', (request, response) => {
  if (!requireAdmin(request, response)) return
  const product = request.body
  if (
    !product ||
    typeof product.name !== 'string' ||
    !product.name.trim() ||
    !Number.isFinite(Number(product.price)) ||
    !Array.isArray(product.variants)
  ) {
    response.status(400).json({ message: 'Valid product name, price, and variants are required.' })
    return
  }

  const id = String(request.params.id)
  const existing = database.prepare('SELECT payload FROM products WHERE id = ?').get(id)
  const previous = existing ? JSON.parse(existing.payload) : null
  const updated = {
    ...product,
    id,
    createdAt: previous?.createdAt || new Date().toISOString(),
  }
  if (existing) {
    database.prepare('UPDATE products SET payload = ? WHERE id = ?')
      .run(JSON.stringify(updated), id)
  } else {
    database.prepare(
      'INSERT INTO products (id, payload, created_at) VALUES (?, ?, ?)',
    ).run(id, JSON.stringify(updated), updated.createdAt)
  }
  response.json({ ...updated, _id: id })
})

app.post('/api/create-order', async (request, response) => {
  const customer = requireCustomer(request, response)
  if (!customer) return

  const keyId = process.env.RAZORPAY_KEY_ID
  const keySecret = process.env.RAZORPAY_KEY_SECRET
  if (!keyId || !keySecret) {
    response.status(503).json({ message: 'Razorpay is not configured.' })
    return
  }

  let pricedOrder
  try {
    pricedOrder = priceOrderItems(request.body?.items)
  } catch (error) {
    response.status(400).json({ message: error.message })
    return
  }

  const receipt = `pay_${Date.now()}_${randomInt(1000, 10000)}`
  let gatewayOrder
  try {
    const gatewayResponse = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: pricedOrder.amount,
        currency: 'INR',
        receipt,
        notes: { customerEmail: customer.email },
      }),
    })
    const data = await gatewayResponse.json()
    if (!gatewayResponse.ok) {
      console.error('Razorpay order creation failed:', data.error?.description || gatewayResponse.status)
      response.status(502).json({ message: 'Could not create Razorpay payment order.' })
      return
    }
    if (
      typeof data.id !== 'string' ||
      data.amount !== pricedOrder.amount ||
      data.currency !== 'INR'
    ) {
      console.error('Razorpay returned an unexpected order response.')
      response.status(502).json({ message: 'Razorpay returned an invalid payment order.' })
      return
    }
    gatewayOrder = data
  } catch (error) {
    console.error('Could not reach Razorpay:', error.message)
    response.status(502).json({ message: 'Could not reach Razorpay.' })
    return
  }

  const shippingAddress = String(request.body?.shippingAddress || '')
  const createdAt = new Date().toISOString()
  database.prepare(`
    INSERT INTO razorpay_payment_orders (
      razorpay_order_id, customer_email, amount, currency, items_json,
      shipping_address, status, created_at
    ) VALUES (?, ?, ?, 'INR', ?, ?, 'created', ?)
  `).run(
    gatewayOrder.id,
    customer.email,
    pricedOrder.amount,
    JSON.stringify(pricedOrder.items),
    shippingAddress,
    createdAt,
  )

  response.json({
    orderId: gatewayOrder.id,
    amount: gatewayOrder.amount,
    currency: gatewayOrder.currency,
    keyId,
  })
})

app.post('/api/verify-payment', (request, response) => {
  const customer = requireCustomer(request, response)
  if (!customer) return

  const orderId = String(request.body?.razorpay_order_id || '')
  const paymentId = String(request.body?.razorpay_payment_id || '')
  const signature = String(request.body?.razorpay_signature || '')
  if (
    !/^order_[A-Za-z0-9]+$/.test(orderId) ||
    !/^pay_[A-Za-z0-9]+$/.test(paymentId) ||
    !/^[a-f0-9]{64}$/i.test(signature)
  ) {
    response.status(400).json({ message: 'Invalid Razorpay payment details.' })
    return
  }
  const keySecret = process.env.RAZORPAY_KEY_SECRET
  if (!keySecret) {
    response.status(503).json({ message: 'Razorpay is not configured.' })
    return
  }

  const paymentOrder = database.prepare(`
    SELECT customer_email, amount, currency, items_json, shipping_address,
           status, payment_id, order_id
    FROM razorpay_payment_orders WHERE razorpay_order_id = ?
  `).get(orderId)
  if (!paymentOrder) {
    response.status(404).json({ message: 'Payment order was not found.' })
    return
  }
  if (paymentOrder.customer_email !== customer.email) {
    response.status(403).json({ message: 'This payment order belongs to another customer.' })
    return
  }

  const expectedSignature = createHmac('sha256', keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest()
  const suppliedSignature = Buffer.from(signature, 'hex')
  if (
    suppliedSignature.length !== expectedSignature.length ||
    !timingSafeEqual(suppliedSignature, expectedSignature)
  ) {
    response.status(400).json({ message: 'Razorpay payment signature is invalid.' })
    return
  }

  if (paymentOrder.status === 'verified') {
    if (paymentOrder.payment_id !== paymentId) {
      response.status(409).json({ message: 'This payment order has already been completed.' })
      return
    }
    const savedOrder = database.prepare(
      'SELECT id, payload FROM orders WHERE id = ?',
    ).get(paymentOrder.order_id)
    if (!savedOrder) {
      response.status(500).json({ message: 'Verified payment order is missing its order record.' })
      return
    }
    response.json({
      verified: true,
      order: { ...JSON.parse(savedOrder.payload), _id: String(savedOrder.id) },
    })
    return
  }
  if (paymentOrder.status !== 'created') {
    response.status(409).json({ message: 'This payment order cannot be verified.' })
    return
  }

  const createdAt = new Date().toISOString()
  const orderCode = `HD-${Date.now()}-${randomInt(1000, 10000)}`
  const order = {
    orderCode,
    customerEmail: customer.email,
    shippingAddress: paymentOrder.shipping_address,
    items: JSON.parse(paymentOrder.items_json),
    total: paymentOrder.amount / 100,
    paymentMethod: 'Razorpay',
    paymentConfirmed: true,
    paymentId,
    status: 'Pending',
    createdAt,
  }

  database.exec('BEGIN IMMEDIATE')
  try {
    const result = database.prepare(`
      INSERT INTO orders (order_code, payload, created_at) VALUES (?, ?, ?)
    `).run(orderCode, JSON.stringify(order), createdAt)
    const updatedPayment = database.prepare(`
      UPDATE razorpay_payment_orders
      SET status = 'verified', payment_id = ?, order_id = ?
      WHERE razorpay_order_id = ? AND status = 'created'
    `).run(paymentId, Number(result.lastInsertRowid), orderId)
    if (updatedPayment.changes !== 1) {
      throw new Error('Payment order was already processed.')
    }
    database.exec('COMMIT')
    response.json({
      verified: true,
      order: { ...order, _id: String(result.lastInsertRowid) },
    })
  } catch (error) {
    database.exec('ROLLBACK')
    if (error.message === 'Payment order was already processed.') {
      response.status(409).json({ message: error.message })
      return
    }
    throw error
  }
})

app.post('/api/orders', (request, response) => {
  const customer = requireCustomer(request, response)
  if (!customer) return
  const { items, shippingAddress = '', paymentMethod = 'COD' } = request.body || {}
  if (!Array.isArray(items) || items.length === 0) {
    response.status(400).json({ message: 'At least one order item is required.' })
    return
  }
  if (!['COD', 'Cash on Delivery'].includes(paymentMethod)) {
    response.status(400).json({ message: 'Online payments must be verified via Razorpay.' })
    return
  }

  const total = items.reduce(
    (sum, item) => sum + Number(item.price || 0) * Number(item.qty || 0),
    0,
  )
  const orderCode = `HD-${Date.now()}`
  const createdAt = new Date().toISOString()
  const order = {
    orderCode,
    customerEmail: customer.email,
    shippingAddress: String(shippingAddress),
    items,
    total,
    paymentMethod,
    paymentConfirmed: false,
    status: 'Pending',
    createdAt,
  }
  const result = database.prepare(
    'INSERT INTO orders (order_code, payload, created_at) VALUES (?, ?, ?)',
  ).run(orderCode, JSON.stringify(order), createdAt)
  response.status(201).json({ ...order, _id: String(result.lastInsertRowid) })
})

app.get('/api/admin/orders', (request, response) => {
  if (!requireAdmin(request, response)) return
  const rows = database.prepare(
    'SELECT id, payload FROM orders ORDER BY created_at DESC',
  ).all()
  response.json(rows.map(({ id, payload }) => ({
    ...JSON.parse(payload),
    _id: String(id),
  })))
})

app.patch('/api/admin/orders/:id', (request, response) => {
  if (!requireAdmin(request, response)) return
  const status = String(request.body?.status || '')
  if (!['Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'].includes(status)) {
    response.status(400).json({ message: 'Invalid order status.' })
    return
  }

  const row = database.prepare(
    'SELECT payload FROM orders WHERE id = ?',
  ).get(Number(request.params.id))
  if (!row) {
    response.status(404).json({ message: 'Order not found.' })
    return
  }
  const existingOrder = JSON.parse(row.payload)
  if (existingOrder.status === 'Cancelled') {
    response.status(409).json({ message: 'Cancelled orders cannot be edited.' })
    return
  }
  const order = { ...existingOrder, status }
  database.prepare('UPDATE orders SET payload = ? WHERE id = ?')
    .run(JSON.stringify(order), Number(request.params.id))
  response.json(order)
})

app.patch('/api/customer/orders/:id/cancel', (request, response) => {
  const customer = requireCustomer(request, response)
  if (!customer) return
  const row = database.prepare('SELECT payload FROM orders WHERE id = ?')
    .get(Number(request.params.id))
  if (!row) {
    response.status(404).json({ message: 'Order not found.' })
    return
  }
  const order = JSON.parse(row.payload)
  if (order.customerEmail !== customer.email) {
    response.status(403).json({ message: 'You cannot cancel this order.' })
    return
  }
  if (['Delivered', 'Cancelled'].includes(order.status)) {
    response.status(400).json({ message: 'This order cannot be cancelled.' })
    return
  }
  const cancelled = { ...order, status: 'Cancelled' }
  database.prepare('UPDATE orders SET payload = ? WHERE id = ?')
    .run(JSON.stringify(cancelled), Number(request.params.id))
  response.json(cancelled)
})

app.patch('/api/admin/credentials', (request, response) => {
  if (!requireAdmin(request, response)) return
  const username = String(request.body?.username || '').trim()
  const passkey = String(request.body?.passkey || '').trim()
  if (!username && !passkey) {
    response.status(400).json({ message: 'Enter a new username or password.' })
    return
  }
  const current = database.prepare(
    'SELECT username, passkey FROM admin_credentials WHERE id = 1',
  ).get()
  if (!current) {
    response.status(500).json({ message: 'Admin credentials are not configured.' })
    return
  }
  database.prepare(`
    UPDATE admin_credentials
    SET username = ?, passkey = ?
    WHERE id = 1
  `).run(username || current.username, passkey || current.passkey)
  response.json({ message: 'Credentials updated successfully.' })
})

app.patch('/api/admin/store-info', (request, response) => {
  if (!requireAdmin(request, response)) return
  const aboutUs = request.body?.aboutUs
  const contactDetails = request.body?.contactDetails
  if (
    typeof aboutUs !== 'string' ||
    typeof contactDetails !== 'string' ||
    aboutUs.length > 5000 ||
    contactDetails.length > 5000
  ) {
    response.status(400).json({ message: 'Store information must be text with at most 5000 characters per field.' })
    return
  }
  database.prepare(`
    UPDATE store_information
    SET about_us = ?, contact_details = ?, updated_at = ?
    WHERE id = 1
  `).run(aboutUs.trim(), contactDetails.trim(), new Date().toISOString())
  response.json({ aboutUs: aboutUs.trim(), contactDetails: contactDetails.trim() })
})

app.get('/api/status', (_request, response) => {
  const status = database.prepare(
    'SELECT message FROM app_status WHERE id = 1',
  ).get()

  response.json(status)
})

if (existsSync(join(distDirectory, 'index.html'))) {
  app.use(express.static(distDirectory))
  app.use((request, response, next) => {
    if (request.method !== 'GET' || request.path.startsWith('/api/')) {
      next()
      return
    }
    response.sendFile(join(distDirectory, 'index.html'))
  })
}

app.listen(port, () => {
  console.log(`Website and API running at http://localhost:${port}`)
  if (!existsSync(join(distDirectory, 'index.html'))) {
    console.warn('Frontend build not found. Run npm run build before npm start.')
  }
})
