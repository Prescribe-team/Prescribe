# Deploying Prescribe on Cloudflare Pages

This project uses Pages Functions for `/api/queue`, `/api/settings`, `/api/medicines`, and `/api/queue/stream`. Cloudflare D1 stores queue entries, doctor settings, and saved medicines.

## Configure the database

1. Create a D1 database named `prescribe` in the Cloudflare dashboard or with `npx wrangler d1 create prescribe`.
2. In Cloudflare Pages, open the project settings and add a D1 binding named **`PRESCRIBE_DB`** for both production and preview environments.
3. Apply the schema to the database:

   ```sh
   npx wrangler d1 execute prescribe --remote --file=migrations/0001_initial.sql
   ```

4. Build with `npm run build` and deploy the `dist` directory as a Cloudflare Pages project. For Git integration, use `npm run build` as the build command and `dist` as the build output directory. Keep the `functions/` folder at the repository root so Pages detects the Functions routes.

The D1 binding must be present before the app is used. The APIs return HTTP 503 if it is missing, instead of reporting a successful save without persistence. The Wrangler file sets the Pages output directory; add the generated database ID and `PRESCRIBE_DB` binding there if you deploy with Wrangler configuration rather than configuring bindings in the dashboard.

The checked-in `public/settings.json` and `public/custom-medicines.json` provide initial data. Values that exist only in Netlify Blobs are not copied automatically; export/import those before switching production traffic if you need to retain newer Netlify-only edits. The Cloudflare queue starts empty.

## Behavior notes

- The API paths and methods match the existing frontend requests.
- Static `public/settings.json` and `public/custom-medicines.json` seed the initial GET responses. Subsequent writes persist in D1 and take precedence over those files.
- Queue streaming polls D1 every three seconds and emits the existing `QUEUE_SYNC` event shape. Close the browser stream to stop polling.
- Queue records contain patient data. Configure Cloudflare access controls for the Pages app and limit access to the production and preview deployments to the intended clinic users.
