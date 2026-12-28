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
