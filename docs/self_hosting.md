# Self-hosting Q-Scope

Run Q-Scope on one machine with Docker. You need Docker with the Compose plugin, a machine with at least 4 GB of memory, and (for HTTPS) a domain name that points at it.

Only the `web` service is reachable from outside. The database, the API and the worker publish no ports.

## Quick start

1. Download the self-hosting bundle of the release you want (`q-scope-self-hosting-<version>.tar.gz`, attached to the release page) and unpack it.
2. Create your settings file and fill in the blanks:
   ```bash
   cp .env.example .env.production
   openssl rand -base64 24    # use as POSTGRES_PASSWORD
   openssl rand -base64 48    # use as QSCOPE_JWT_SIGNING_KEY
   ```
   For a domain with HTTPS set `QSCOPE_DOMAIN=q-scope.example.org` and `QSCOPE_PUBLIC_URL=https://q-scope.example.org`. Certificates are requested and renewed automatically (ports 80 and 443 must be reachable). For plain HTTP on a private network leave `QSCOPE_DOMAIN` empty and set `QSCOPE_PUBLIC_URL=http://<host name>`.
3. Start it:
   ```bash
   docker compose -f compose.yaml --env-file .env.production up -d
   ```
4. Create the first administrator (asks for a password of at least 12 characters):
   ```bash
   docker compose -f compose.yaml --env-file .env.production exec backend \
     python -m app.cli.create_user --email you@example.org --role admin
   ```
5. Open the address you configured and sign in. Import a CSV file from the **Datasets** page. The synthetic file `backend/tests/fixtures/transactions_with_errors.csv` in the source repository is a good first test (3 rows accepted, 11 rejected, each rejection explained).

The application refuses to start in production with a missing or short signing key.

## Upgrade

1. Read the [changelog](../CHANGELOG.md) for the new version.
2. Back up (below).
3. Set `QSCOPE_VERSION` in `.env.production` to the new tag, then:
   ```bash
   docker compose -f compose.yaml --env-file .env.production pull
   docker compose -f compose.yaml --env-file .env.production up -d
   ```
   Database migrations run automatically when the API starts.

## Back up and restore

```bash
scripts/backup.sh              # writes backups/<UTC time>/database.dump and uploads.tar.gz
scripts/restore.sh backups/<UTC time>            # refuses if the database already holds data
scripts/restore.sh backups/<UTC time> --force    # replaces the current data with the backup
```
Both scripts read `.env.production`. If `QSCOPE_BACKUP_S3_URI` is set and the AWS command-line tool is installed, each backup is also copied to that location. Keep backups off the machine they protect, and test a restore on a spare machine before you need one. A restore stops the web, worker and API services, replaces the data, and starts them again.

## What this setup gives you

- One administrator-managed instance with roles (admin, researcher, viewer) and an append-only audit log.
- Security headers, a request size limit, throttled sign-in, and the real client address recorded in the audit log (the web service sets it; the API trusts it only because nothing else can reach the API).
- Log rotation and memory limits for every service, and `restart: unless-stopped`.

## What it is not

- Not multi-tenant: one organisation, one database.
- Not a managed service: you operate it, patch the host, and own the backups.
- Not for sensitive real data without your own review. See [security.md](security.md) for the threat model. Use synthetic or explicitly authorised data only.

## Troubleshooting

- `docker compose ... ps` shows service health. `docker compose ... logs backend` shows migration or start-up errors.
- "required, see docs/self_hosting.md" next to POSTGRES_PASSWORD or QSCOPE_JWT_SIGNING_KEY: the settings file is missing or the values are blank.
- Browser says the connection is not secure or cannot reach the site: check that `QSCOPE_DOMAIN` resolves to this machine and ports 80 and 443 are open.
