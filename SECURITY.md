# Security

This software holds personal data, so please report problems privately. Use **Report a vulnerability** on the repository's Security tab, or contact [@brittytino](https://github.com/brittytino) if that isn't available. Don't open a public issue. Fixes go to the latest version.

## What the portal does

- Passwords are stored as salted PBKDF2-SHA256 hashes (600,000 rounds). Sessions and reset links are stored only as hashes.
- Session cookies are `HttpOnly`, `SameSite=Lax`, and `Secure` when `BASE_URL` is https. Every write needs a header that other sites can't send.
- Sign-in, registration and reset are rate limited. A failed sign-in doesn't reveal whether an account exists; registration does, because an email can only be used once.
- Uploads must be PNG, JPEG or WebP, are shrunk in the browser (which drops location data) and need a signed-in session to view.
- A content security policy blocks third-party scripts. The portal loads nothing from other servers.

## What you need to do

- Serve it over https, and set `BASE_URL` to match.
- Back up the database file, and protect the backups. Data, including private messages, is **not encrypted at rest**: anyone with the file can read it.
- Set `TRUST_PROXY=1` only behind a proxy you control.
- Never run the sample data on a real portal. Its passwords are public.
