# Alumni Portal

A private network for the people who came through your college, department, school, company or association. You host it, and the data stays with you.

![The front page: one ring of figures for every batch](docs/images/landing.jpg)

## What's in it

| | |
| --- | --- |
| **People** | Directory with search and filters, profiles, connections, private messages, groups and chapters |
| **Opportunities** | Jobs with applications, mentorship matched to each mentor's capacity, member businesses |
| **Community** | Feed, events with waiting lists and check-in, news, questions and answers, polls, giving campaigns |
| **For each member** | Digital member card with a QR code, control over who sees contact details, data export, account deletion |
| **For organisers** | Approvals, roles, invites, CSV import and export, reported content, analytics, annual figures, activity log |

Every section can be switched off, and the wording follows you: a college has *batches* and *departments*, a company has *teams* and *leaving years*.

![The home page](docs/images/home.jpg)

## Try it

With no server, using invented people:

```bash
npm install
npm run dev:demo
```

## Run it for real

```bash
cp .env.example .env
docker compose up -d
docker compose logs portal    # shows your setup code
```

Then open http://localhost:3000. [Running a portal](docs/deploy.md) covers https, email, backups and importing members.

## Built with

React, TypeScript, Tailwind, Three.js and Framer Motion on the front. Hono, Zod and SQLite behind. Four runtime dependencies on the server, and nothing loaded from third parties.

- [Architecture](docs/architecture.md), including the limits of the storage design
- [What the features are based on](docs/research.md), and what isn't included yet
- [Security](SECURITY.md)
- [Contributing](CONTRIBUTING.md)

## Licence

Copyright © 2025-2026 [Tino Britty](https://github.com/brittytino). Licensed under the [GNU AGPL v3 or later](LICENSE), with the attribution terms in [NOTICE](NOTICE).

You can use, change and share it, including commercially. In return:

- **Keep the credit.** The copyright notice and the "Built on Alumni Portal by Tino Britty" link stay.
- **Share your changes.** If you distribute a modified version, or run one for others over a network, offer them its source under this same licence. Set `VITE_SOURCE_URL` when building so the link points to yours.
- **Don't claim it as yours.** Nobody else can copyright this work or relicense it under other terms. You own only the changes you write.
