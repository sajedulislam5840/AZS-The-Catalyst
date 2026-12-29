# AZS security rollout

## Before publishing

1. Make a restorable snapshot. Rehearse on a private database branch with anonymized data and the same schema as production. Keep the existing service on the old branch during rehearsal.
2. Confirm a verified instructor already has the ADMIN role or is_admin flag in users. A configured email alone no longer grants that role. Use a trusted operator to provision the first verified instructor. Public registration only creates students on PostgreSQL. Reset legacy plaintext passwords before cutover.
3. Use different database credentials for migrations and runtime. Use a TLS connection with the asyncpg driver. Omit driver-incompatible URL query parameters such as sslmode since the application requires SSL directly. The migration role must own its tables. Review any existing RLS policies first. The migration stops on a policy conflict.
4. In the backend folder, set MIGRATION_DATABASE_URL only in the migration job and run the following after installing requirements.txt.

    python -m alembic upgrade head

5. Use a dedicated non-owner login, without superuser, schema creation, role inheritance from the owner or BYPASSRLS. Grant it schema usage, read access to alembic_version and the required table operations. Example grants for an existing role named azs_runtime follow.

    GRANT USAGE ON SCHEMA public TO azs_runtime;
    GRANT SELECT ON public.alembic_version TO azs_runtime;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.users, public.video_lectures, public.materials, public.notices, public.subscription_payments, public.notifications, public.lecture_progress, public.lecture_notes, public.study_plans, public.study_activity, public.chat_sessions, public.chat_messages TO azs_runtime;

   Only the trusted API may use this login. It sets transaction-local user and role context. Never distribute this connection string to browsers or direct SQL clients.

6. Set APP_ENV=production, DATABASE_URL for that runtime role, ALLOWED_ORIGINS as a comma-separated list of exact frontend origins, and a fresh independent SECRET_KEY in the backend secret manager. Store GROQ_API_KEY there. Revoke any previously exposed provider keys at their source. Never print values. Set AZS_API_ORIGIN to the HTTPS API origin at frontend build time. Use HTTPS on both services. The browser uses same-origin rewrites and an HttpOnly cookie. Logout revokes sessions on all devices. Existing browser users sign in again.
7. Verify login, registration, payments, plan sync, private notes, notifications, AI chat and cross-account separation on staging. The current throttles run per worker. Use one API worker or add shared edge limits before scaling. Enforce a request size limit at the edge, including chunked bodies. The admin workflow records cash only. No online payment provider or upload endpoint is enabled.
8. Schedule a maintenance window before the production migration. Drain writes, snapshot again, migrate, verify roles, then deploy both services together. A pre-migration API cannot supply the new transaction context. If rollout fails, restore the matching snapshot and previous services together before reopening writes.

## Local verification

Run pytest from backend with requirements-dev.txt installed. Use a disposable database. Run npm ci, npm run lint, npm run build and npm audit from frontend. SQLite tests cannot establish PostgreSQL row policy behavior.
