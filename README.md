# Becks Lawn and Care LLC

Website for Becks Lawn and Care (Reno and Sparks, NV). Built with Vite and Three.js. No server or environment variables needed.

## Run it

    npm install
    npm run dev

## Deploy

Import the repo in Vercel and press Deploy. It detects Vite on its own (build `npm run build`, output `dist`).
After connecting a custom domain, set `SITE_URL` (for example `https://example.com`) so share previews use it.

## Where things are

| To change | Edit |
| --- | --- |
| Text, services, prices, reviews, months in the yard calendar | `index.html` |
| Phone number | `index.html` and `PHONE` in `src/main.js` |
| Colors and layout | top of `src/style.css` |
| The mowable lawn | `src/lawn.js` |
| Photos and videos | `public/media` |

The quote form opens a pre-written text message to the owner. It does not send email.
