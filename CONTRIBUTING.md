# Contributing

Thanks for helping. Bug reports, translations, documentation and code are all welcome.

## Run it

```bash
npm install
npm run dev        # site on :5173, API on :3000, setup code printed in the terminal
npm run dev:demo   # or no server at all: sample data in the browser
npm run check      # types, lint, tests, build
```

## Where things go

[docs/architecture.md](docs/architecture.md) explains the layout. In short, validation lives in `shared/schemas.ts`, API routes in `server/routes/`, and pages in `src/pages/`.

- Every route decides who may call it. Test the refusal as well as the success.
- Return views, not stored records. Email addresses, phone numbers and vote choices must not leak through a new endpoint.
- Never commit real people's details, including in tests and screenshots.
- Interface text is plain and specific. Buttons say what they do.
- Motion must respect "reduce motion", and everything must work from a keyboard.

For anything large, open an issue first so we can agree on the shape.

## Licence of contributions

You keep the copyright in your contribution and license it under AGPL-3.0-or-later, the same as the project. Only submit work you have the right to share.
