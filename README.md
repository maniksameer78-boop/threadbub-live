# React + Vite

## Run the website

Run the frontend and backend together on one origin:

```powershell
npm start
```

This builds the React frontend and starts Express on `http://localhost:5000`. The website and all `/api` routes are served from the same host and port. Hosting platforms can start the app with `npm start` and configure `PORT` automatically.

## Render deployment

The repository includes a `render.yaml` blueprint. In Render, create a new Blueprint and select this repository. Set `SMTP_*` and Razorpay environment variables in the Render dashboard before enabling customer login or live payments.

The Render free web-service plan has ephemeral storage. SQLite data is stored in `website.db` and can be lost when the service redeploys or restarts. For persistent store data, upgrade to a paid web service and add a Render Disk mounted at `/var/data`, then set `DATA_DIR=/var/data`.

## Customer email OTP login

Copy `.env.example` values into `.env`. For local development, configure your Gmail account as the SMTP sender; customers enter their own email address and receive the OTP there:

```dotenv
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-sender-gmail@gmail.com
SMTP_PASS=your_16_char_google_app_password
EMAIL_FROM="Your Store <your-sender-gmail@gmail.com>"
```

Use a Google **App Password**, not the normal Gmail password. `SMTP_USER` is the sender account; the OTP is sent to the customer's submitted email address. Restart the terminal launcher after changing `.env`.

For Render, set the same `SMTP_*` values in the service's Environment settings. The hosting provider must allow outbound SMTP connections on the configured port; a connection timeout must be resolved by the host or network configuration, not by the OTP form.

If Gmail SMTP times out on Render, configure Resend's email API instead by setting `RESEND_API_KEY` and `RESEND_FROM` in the Render service's Environment settings. `RESEND_FROM` must use a sender address on a domain verified in Resend. When `RESEND_API_KEY` is set, OTP emails use Resend over HTTPS instead of SMTP. Keep the API key private and never add it to frontend variables or commit it to the repository.

Customer email verification uses a cryptographically generated 6-digit OTP. The backend stores only an HMAC hash in SQLite and expires the OTP after 5 minutes. Each active OTP allows up to 5 resends. Three incorrect OTP attempts lock that email from login for 1 hour; the lockout is stored in SQLite and cannot be bypassed by requesting another OTP. A successful verification creates the customer account and logs the customer in. Set `OTP_HASH_SECRET` to a separate long random secret; if omitted, `JWT_SECRET` is used for OTP hashing.

## Razorpay payments

Set the Razorpay credentials in `.env` and restart the backend:

```dotenv
RAZORPAY_KEY_ID=your_razorpay_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret
```

Use Razorpay test credentials while testing. The backend calculates the order amount from its product catalog, creates the Razorpay order, and verifies the returned payment signature before saving a paid order. Keep the key secret on the server; do not use a `VITE_` variable for it.

For automatic confirmation, configure a Razorpay webhook for `payment.captured` pointing to `https://your-domain/api/webhooks/razorpay`. Put the webhook secret generated in the Razorpay Dashboard in `RAZORPAY_WEBHOOK_SECRET` in `.env` (it is separate from the API key secret), then restart the backend. The endpoint checks the signature over the raw request body and confirms only a matching stored order, amount, and currency. A local `localhost` URL is not reachable by Razorpay.

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.
