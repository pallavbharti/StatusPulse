# StatusPulse

Uptime monitoring + alerting service. Websites ko har minute check karta hai, down hone pe Discord pe alert bhejta hai, aur public status page dikhata hai.

## Local setup
```bash
docker compose -f compose.dev.yaml up -d   # Postgres + Redis
cd backend
cp .env.example .env
npm install
npm run dev          # API
npm run dev:worker   # Worker (dusre terminal mein)
```
