Converd is a Next.js app with Supabase auth + persisted user settings.

## Getting Started

1) Install dependencies:

```bash
npm install
```

2) Copy environment variables:

```bash
cp .env.example .env.local
```

3) In Supabase, run `supabase/schema.sql` in the SQL editor.

Or run the automated setup (migrations + secrets + edge function deploy):

```bash
OPENAI_API_KEY="sk-..." bash supabase/setup.sh
```

4) Start the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Security notes

- `SUPABASE_ANON_KEY` is safe for client auth use, but in this app it is only read on the server.
- Never expose `SUPABASE_SERVICE_ROLE_KEY` to the browser.
- Keep all secrets in `.env.local` (do not commit them).

## Data model

User-specific dashboard/onboarding/profile state is persisted in `public.user_settings` (JSONB) and keyed by authenticated `auth.users.id`.
