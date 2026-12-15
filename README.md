# Gift Exchange

Family gift exchange for Secret Santa and white elephant wishlists. SvelteKit, Tailwind, and Convex. Sign-in is a magic link sent with Resend.

## Run

```sh
npx convex dev
npm run dev
```

`npx convex dev` syncs functions to the dev deployment in `.env.local` and writes `PUBLIC_CONVEX_URL` so the browser can connect. This repo is linked to the `white-elephant` project on team `slim-nate`. Restart the Svelte dev server after that URL changes.

On the Convex deployment, set:

```sh
npx convex env set RESEND_API_KEY your_key
npx convex env set SENDER_EMAIL noreply@yourdomain.com
npx convex env set SENDER_NAME "Gift Exchange"
npx convex env set SITE_URL http://localhost:5173
```

`SENDER_EMAIL` has to be on a domain you verified in Resend. Magic links only work in the browser that requested them.

## What it does

- Create a Secret Santa or white elephant exchange, share a reusable or one-time invite, and join from the link.
- Public wishlists, interest tags, and short gift ideas.
- Secret Santa draw: no self-matches, honors exclusions, avoids last year's pairs, and prefers a single cycle. Each person only sees their own match.
- Mark a gift as purchased. The organizer can see who has bought, without seeing the pairs.
