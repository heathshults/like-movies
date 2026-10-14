This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

The app supports both Azure Cosmos DB for NoSQL and MongoDB through their standard Node.js clients. Set the connection strings for the backends you intend to use:

```bash
export MONGO_CONNECTION_STRING='mongodb://...'
export COSMOS_CONNECTION_STRING='AccountEndpoint=https://...;AccountKey=...'
export MONGO_DATABASE='EntertainmentSystemDB'
export COSMOS_DATABASE='EntertainmentSystemDB'
export DATA_STORE='mongo'
```

## AI-assisted development

See the [Agent Maestro usage guide](docs/agent-maestro.md) for the review-and-validate workflow.

Run the full POC stack with Docker Compose:

```bash
docker compose up -d --build
```

Compose starts the media server and Next.js app. On app startup, the seed script validates the MongoDB database and collections, skips data that already exists, and reseeds automatically if the persisted data is missing or incomplete.

The existing Cosmos DB account remains supported through `COSMOS_CONNECTION_STRING`; local development can use the standard MongoDB service at `mongodb://127.0.0.1:27017`. The Linux Cosmos DB `vnext-preview` emulator supports the NoSQL API, but it is not required for the local MongoDB workflow.

Database requests can select a backend without query strings by sending `X-Data-Store`, `X-Data-Database`, and `X-Data-Collection` headers. The movie management page exposes these choices in its data-source controls.

Examples:

```text
GET /api/movies/genre/Sci-Fi/page/1/size/15
GET /api/movies/genre/Sci-Fi/movie_123
GET /api/movies/genre/Sci-Fi/movie_123/recommendations
GET /api/sessions/fleet_bus_8821/user_mac_aa_bb_cc_dd_ee_ff
GET /api/wifi-access-points/fleet_bus_8821/ap_001
```

To force the seed data to be upserted again:

```bash
FORCE_RESEED=true docker compose up -d --build cosmos-api
```

Open [http://localhost:9999](http://localhost:9999) with your browser to see the Dockerized app.

## Local Development

First, make sure you have the required env vars set in your .env file.
Then run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

If you cannot use web fonts hosted on a different server, you can download the fonts to your web app and still use `next/font/local`

## Github Actions

If you use Github Actions for your build and need to access your env vars during the CI/CD process, use Gihub Secrets.

1. Go to your repository on GitHub.
2. Click Settings > Secrets and variables > Actions.
3. Click New repository secret.
4. Enter the Name (e.g., DATABASE_URL) and the Value, then click Add secret.
5. Access them in your GitHub Actions .github/workflows/main.yml file using the native syntax:yaml

```yaml
env:
  DATABASE_URL: ${{ secrets.DATABASE_URL }}
```

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
