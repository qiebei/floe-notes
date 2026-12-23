# Security

Report vulnerabilities privately through [GitHub security advisories](https://github.com/qiebei/floe-notes/security/advisories/new).
If private reporting is unavailable, open a public issue asking the maintainer
for a private channel without disclosing exploit details. Include the version,
environment, impact and a minimal reproduction with synthetic data.

Only the current alpha is maintained. There has been no independent security
audit. A trusted administrator and TLS are required for remote sync. The
server can read notes and images. Local data and session tokens are accessible
to anyone with access to the browser profile. Disconnecting keeps local data
and drops the local token. Existing tokens expire after 30 days. Use separate
profiles for separate people. Remote Markdown images contact their hosts
when viewed. Do not open untrusted exports as active HTML.
