# Security policy

Tunga 2.0 is an academic prototype. Do not use it to process sensitive citizen information or as a production municipal system without independent security and privacy review.

## Report a vulnerability

Please use GitHub's private vulnerability reporting feature if it is available under the repository Security tab. If unavailable, contact the maintainer privately and arrange a secure way to share details. Do not post credentials, exploitation instructions, or personally identifiable information in public issues.

Include the affected component, commit or version, a concise description, safe reproduction steps using synthetic data, and likely impact. We cannot guarantee a response timeframe.

## Supported versions

The default `main` branch is the current development branch. A version is not considered a supported production release solely because its package version is set.

## Secret handling

- Set a unique random `JWT_SECRET` for each deployed environment.
- Keep runtime-generated keys, local environment files, database backups and uploaded files out of Git.
- Never seed demonstration credentials in production. Use demo-only isolated environments.
- If a key or password was committed or exposed, rotate/revoke it immediately, invalidate affected sessions as appropriate, and carefully coordinate any history cleanup. Removing a file in a later commit does not invalidate an exposed credential.
- Store deployment secrets using the hosting provider's protected environment-variable settings.

Security tests are present in the repository, but they are not a substitute for a production security audit.

## JWT key rotation (Node.js/SQLite API)

The previously tracked local signing key is retired. Current code rejects its fingerprint, does not load the old local key file, and creates a new private fallback when no development key is configured. Production requires an explicit, non-retired key of at least 32 characters.

For an existing local clone: pull the latest code, stop the API, run `npm run security:rotate-jwt`, then restart it with `npm run server`. This creates or replaces only the local `JWT_SECRET` setting without displaying its value. If a shell variable is overriding that setting, rotate it in the shell instead. Old access JWTs are rejected once every runtime has restarted; existing opaque refresh sessions may remain valid. Revoke them if a compromise is suspected.

For a hosted Node.js API, replace the signing key in the provider's secret manager and restart/redeploy every instance. The separate NestJS backend uses its own `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` settings; rotate affected credentials there if they reused the retired key. The static web demo does not establish whether a live API exists elsewhere.

The former key was removed from current tracked files but can still be present in Git history or archived copies. Coordinate any history rewrite with collaborators; credential replacement comes first. No claim is made that unknown deployed environments have been rotated.
