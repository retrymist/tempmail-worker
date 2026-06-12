# Temp Mail Worker — yukaareum.com

Self-hosted temp mail via Cloudflare Workers + KV.

## API Endpoints

| Endpoint | Description |
|----------|-------------|
| `GET /` | Health check |
| `GET /random` | Generate random email address |
| `GET /inbox/{prefix}` | Get all emails for prefix@yukaareum.com |
| `GET /otp/{prefix}` | Get latest OTP code only |

## Deploy Steps

### 1. Create KV Namespace
Cloudflare Dashboard → yukaareum.com → Workers & Pages → KV → Create namespace → name: `TEMP_MAIL`

### 2. Update wrangler.toml
Replace `REPLACE_WITH_YOUR_KV_NAMESPACE_ID` with actual ID from step 1.

### 3. Deploy via Wrangler CLI
```bash
npm install -g wrangler
wrangler login
cd ~/projects/tempmail-worker
wrangler deploy
```

### 4. Connect Email Routing to Worker
Cloudflare Dashboard → Email → Email Routing → Routes → Catch-all → Worker → select `tempmail-yukaareum`

## Usage

```bash
# Generate random email
curl https://tempmail-yukaareum.workers.dev/random
# → {"email":"abc123xyz456@yukaareum.com"}

# Use that email for Xiaomi signup
# Wait for OTP email to arrive...

# Check OTP
curl https://tempmail-yukaareum.workers.dev/otp/abc123xyz456
# → {"email":"abc123xyz456@yukaareum.com","otp":"847291","subject":"Your verification code","receivedAt":"2026-06-10T15:30:00Z"}

# Check full inbox
curl https://tempmail-yukaareum.workers.dev/inbox/abc123xyz456
```
