# VoiceTrust AI

Browser-based voice analysis that tells human voices from AI-generated ones. Audio is analysed locally in the browser, with a built-in dataset of 1,000 labelled clips (500 human, 500 AI) and accuracy figures read from the trained model.

## Development

Requires Node.js 20+.

```sh
npm install
npm run dev
```

## Scripts

- `npm run dev` — start the dev server
- `npm run build` — production build (set `NITRO_PRESET=vercel` for Vercel)
- `npm test` — run the unit tests
- `npm run lint` — lint the project

## Login and history across browsers

Scan history is saved per user in your own Supabase project, so it shows up in any browser after signing in. Without these steps the app still works, with history kept in the current browser only.

1. Create a free project at [supabase.com](https://supabase.com).
2. In the SQL Editor, run `supabase-setup.sql`.
3. Copy `.env.example` to `.env` and fill in the project URL and the anon/publishable key (Project Settings → API).
4. On Vercel, add the same two variables under Settings → Environment Variables, then redeploy.
5. For quick testing, you can turn off "Confirm email" under Authentication → Providers → Email.
