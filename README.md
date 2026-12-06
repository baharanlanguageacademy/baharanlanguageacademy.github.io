# Baharan Language Academy

Persian / English public academy website with Cloudflare Worker API and D1.

- Public website: https://baharanlanguageacademy.github.io/
- Worker API: https://baharanlanguageacademy-github-io.baharanlanguageacademy.workers.dev
- Worker name: baharanlanguageacademy-github-io
- D1 binding: DB
- D1 database ID: fa500d92-a250-497c-9f64-6d1b95fda624

## Cloudflare configuration
Set ALLOWED_ORIGIN to https://baharanlanguageacademy.github.io (no trailing slash).
Set secrets BOOTSTRAP_SECRET and JWT_SECRET.
The Worker uses D1 binding DB. Apply worker/migrations/0001_initial.sql before using authentication.

GitHub Pages serves the public website. The Worker serves API endpoints and redirects its root URL to the public site. D1 stores account and academy records. Aparat hosts lesson videos; only metadata and URLs belong in D1.

## Current scope
The current API foundation includes initial owner bootstrap, login, session validation and audit logging. Full course/user CRUD, payments and lesson delivery are not yet implemented. Online payments are not enabled.
