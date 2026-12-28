# SBWF

Supreme Brotherhood World Forum is a static, mobile-first community website deployed with GitHub Pages.

## Features

- Worldwide public community, recognition and safety programme pages
- Android-installable PWA shell with offline caching
- Public radio station directory and browser audio playback
- On-device AI presenter script studio using browser speech synthesis
- Regional public-news feeds with source links
- Optional Icecast public-stats metadata for selected radio mounts
- Member forum, profile, reports and moderation demos
- Owner/administrator review console
- Card exchange information landing page
- Responsive navigation and mobile layout

## Run locally

```bash
python3 -m http.server 4173
```

Open `http://localhost:4173`.

## Production security

The repository is intentionally designed as a static demonstration. Browser storage, demo PINs and invite codes are not secure authentication or financial infrastructure.

Before accepting real members or sensitive reports:

- Use a server-side identity provider with MFA and role-based access control.
- Store private submissions and audit records in an encrypted server/database system.
- Set secure, HttpOnly, SameSite cookies and HTTPS-only policies.
- Perform server-side authorization on every moderation, finance and administration endpoint.
- Keep API responses out of service-worker caches, even when authenticated.
- Use verified Stripe or a licensed payment provider for funds; never store payment credentials in this repository.
- Add rate limiting, moderation queues, retention rules and incident escalation procedures.
- Back up and review the content moderation and privacy policies with qualified local counsel.
