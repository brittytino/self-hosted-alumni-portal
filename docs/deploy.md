# Running a portal

## Docker

```bash
git clone https://github.com/brittytino/self-hosted-alumni-portal && cd self-hosted-alumni-portal
cp .env.example .env      # set BASE_URL to your address
docker compose up -d
docker compose logs portal   # shows the setup code
```

Open `/setup`, choose what kind of organisation you are, and create the first administrator.

## Without Docker

Node 22.13 or newer.

```bash
npm ci && npm run build
cp .env.example .env
npm start
```

## https

Put a reverse proxy in front, set `BASE_URL` to the https address and `TRUST_PROXY=1`. With [Caddy](https://caddyserver.com) the whole configuration is:

```
alumni.example.org {
    reverse_proxy localhost:3000
}
```

## Backups

Everything is in one SQLite file, `/data/portal.db` in Docker. While the portal is running, copy it with SQLite's own backup so the copy is complete:

```bash
sqlite3 data/portal.db ".backup backup.db"
```

## First week checklist

1. **Settings**: name, colour, logo, department list, wording, and which sections you want.
2. **Members → Import**: download the template, fill it in, upload. Send each person their link, or set `SMTP_URL` and the portal emails them.
3. **Invites**: make a code for people you already trust, such as last year's reunion list.
4. Give a colleague the administrator role, so you're not the only one.

## Trying it with sample data

`npm run seed` fills an **empty** database with invented people. Use a throwaway `DATABASE_PATH`.

## The hosted demo

`npm run build:demo` makes a static site that needs no server. `vercel.json` is set up for it. It is only a demo: each visitor's changes stay in their own browser.
