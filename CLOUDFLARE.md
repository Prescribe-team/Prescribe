# Deploy Prescribe to Cloudflare Pages

Prescribe uses Cloudflare Pages Functions for `/api/queue`, `/api/queue/stream`, `/api/settings`, and `/api/medicines`. The Functions use the D1 database bound as `PRESCRIBE_DB`.

## 1. Create the Pages project from GitHub

1. In Cloudflare, open **Workers & Pages → Create application** and choose **Pages** (or **Continue to Pages**), then **Import an existing Git repository**.
2. Select `Prescribe-team/Prescribe` and the `main` branch.
3. Set the build command to `npm run build` and the build output directory to `dist`.
4. Deploy the project.

Choose **Pages**, not **Workers**. The Worker setup uses `npx wrangler deploy` and expects a Worker entry point. This repository is configured as a Pages project; its `wrangler.toml` uses `pages_build_output_dir` and its API routes live in the root `functions/` directory. The Pages Git setup does not need a separate deploy command.

## 2. Configure the D1 binding

Create a D1 database named `prescribe` in **Storage & databases → D1 SQL Database**. The repository's `wrangler.toml` contains the D1 binding:

```toml
[[d1_databases]]
binding = "PRESCRIBE_DB"
database_name = "prescribe"
database_id = "e5c6e717-38e1-4659-b9e2-a76eccc180de"
```

The database ID must match the D1 database created in your Cloudflare account. Replace it in `wrangler.toml` if you create a different database, then commit and push the change. Because `pages_build_output_dir` is in the Wrangler config, Wrangler configuration is the source of truth for Pages Functions bindings; configure bindings in this file rather than relying on the dashboard's **Add binding** control. Cloudflare applies config changes on a new deployment.

## 3. Create the database tables

Open the `prescribe` database, select **Console**, paste the SQL below into the query box, and click **Execute**. This is the schema in [`migrations/0001_initial.sql`](migrations/0001_initial.sql).

```sql
CREATE TABLE IF NOT EXISTS app_data (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS custom_medicines (
  name TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS queue_patients (
  id TEXT PRIMARY KEY,
  payload TEXT NOT NULL CHECK (json_valid(payload)),
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS queue_patients_updated_at
  ON queue_patients(updated_at, id);
```

To verify the migration in the Console, enter `/tables` and press Enter. It should list `app_data`, `custom_medicines`, and `queue_patients`.

Alternatively, from a terminal with Wrangler authenticated to the same Cloudflare account, run:

```sh
npx wrangler d1 execute prescribe --remote --file=migrations/0001_initial.sql
```

## 4. Redeploy and check the app

Push a commit to `main` (or use **Retry deployment** in the Pages project's Deployments tab) after configuring the binding. Cloudflare Pages Git integration will build and deploy the project. The app's API routes return HTTP 503 if the D1 binding is missing and HTTP 500 if a database operation fails.

## Data and behavior

- `public/settings.json` and `public/custom-medicines.json` are used to seed initial GET responses. New settings and custom medicines are saved in D1.
- Queue streaming emits the existing `QUEUE_SYNC` event shape and polls D1 every three seconds.
- Existing data stored only in Netlify Blobs does not migrate automatically. Export and import any newer Netlify-only settings or medicines before switching production traffic. The Cloudflare queue starts empty.
- Queue records contain patient data. Restrict access to the production and preview deployments to the intended clinic users.

## Cloudflare references

- [Connect a Git repository to Pages](https://developers.cloudflare.com/pages/get-started/git-integration/)
- [Configure Pages with Wrangler](https://developers.cloudflare.com/pages/functions/wrangler-configuration/)
- [Pages Functions bindings](https://developers.cloudflare.com/pages/functions/bindings/)
