# Emy Relationship Assistant

React/Vite app for the Emy relationship assistant.

Main modes:

- Sparks: ready-to-send message suggestions
- Insight: conversation and situation analysis
- Mind: free conversation with Emy

## Local Setup

1. Install dependencies:

```bash
npm install
```

2. Create `.env.local`:

```bash
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
VITE_SUPABASE_UPLOAD_BUCKET=emy-uploads
```

3. Run locally:

```bash
npm run dev
```

## Supabase Backend

Required frontend variables:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Optional frontend variable:

- `VITE_SUPABASE_UPLOAD_BUCKET`, defaults to `emy-uploads`

Required Supabase Edge Function secrets:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `OPENAI_API_KEY`, used only by `emy-chat` inside Supabase Edge Functions

Optional Edge Function secrets:

- `ALLOW_UNVERIFIED_PURCHASES=true`, local/sandbox only for `process-purchase`

## Migrations

Apply the migrations in `supabase/migrations`.

For the existing Emy Supabase project, `20260606000200_safe_existing_supabase_schema.sql` is the incremental schema baseline. The current migration pass adds:

- `20260607000100_enable_supabase_auth_storage_policies.sql`

That migration enables RLS policies for authenticated access to own `profiles` and `emy_memories`, and creates the `emy-uploads` storage bucket plus upload policies.

## Edge Functions

Created functions:

- `supabase/functions/emy-chat/index.ts`
- `supabase/functions/process-purchase/index.ts`

`emy-chat` authenticates the Supabase user, preserves the current app payload, handles memory CRUD compatibility actions, and calls the OpenAI API directly with `OPENAI_API_KEY`.

`process-purchase` authenticates the Supabase user and writes to `purchases`. It only updates `profiles` when `ALLOW_UNVERIFIED_PURCHASES=true`; real Google Play Billing validation must be finished before production profile updates are enabled.

## Notes

Supabase Auth email confirmation/OTP behavior depends on the project email templates. The app calls Supabase `signUp`, `verifyOtp`, `resend`, and `resetPasswordForEmail`; configure the Supabase Auth email templates to send the 6-digit signup token if the current verification screen should remain code-based.
