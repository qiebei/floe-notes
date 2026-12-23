# Sync protocol v1

Paths are relative to the server origin. Use JSON except for raw attachment
bytes. Errors have an error string and a non-2xx status. The request ceiling
is 10 MiB including JSON overhead. CORS allows cross-origin bearer clients.
Only health, auth and preflight requests are public within /api/.

- GET /api/health returns `{"ok":true}`.
- POST /api/auth/register and POST /api/auth/login take
  `{"username":"writer","password":"eight-or-more"}` and return username and token.
  Names are case-sensitive (1–100 characters), passwords 8–1024 characters.
  Passwords use scrypt with a random per-user salt. Only SHA-256 hashes of
  random 256-bit bearer tokens are stored. Tokens expire after 30 days.
  Registration and login share a fixed-window limit of 20 requests per socket
  IP per minute in memory. Restarting resets it.
- Send `Authorization: Bearer <token>` thereafter. GET /api/me returns username.
- PUT /api/attachments/:id stores raw bytes, with an image Content-Type.
  GET on the same path returns bytes for the signed-in owner or 404.
  Reusing an ID overwrites that owner's file. Generate a fresh UUID for each
  image and upload before pushing Markdown containing `![caption](attachment:id)`.
- POST /api/sync/push accepts up to 100 full snapshots atomically. Example

```json
{"changes":[{"id":"n1","kind":"diary","entryDate":"2026-12-23","title":"Wednesday","body":"Snow #weather","updatedAt":1797984000000,"deviceId":"phone","deleted":false,"pinned":false,"conflict":false}]}
```

IDs use 1–100 ASCII letters, digits, underscores or hyphens. Ordinary notes
use kind `note` and null entryDate. Send a full record with deleted true to
remove it. The client clears the title and body on deletion. Tombstones
remain in the feed indefinitely. Unreferenced attachments are retained.

Higher updatedAt (Unix milliseconds) wins. Equal times compare deviceId
lexicographically, with the larger string winning. Identical retries are
idempotent. A different payload with the exact same version loses.
Success returns `{"conflicts":[]}` or an array of
`{"conflict":true,"winner":...,"loser":...}` entries inside conflicts.
The server retains the winner. The client gives rejected live text a new
ID and a “Conflict copy” title, marks it for sync and restores the winner
at the old ID. A rejected delete restores the winner without an empty copy.
Use Resolve conflict after reconciling the text. This is not version history.
An accepted newer write replaces the older server snapshot. Clock skew matters.

GET /api/sync/pull?since=0 returns `{"changes":[],"cursor":0,"more":false}`
for an empty account. Use the returned cursor as the next since value.
It is an opaque increasing SQLite sequence, scoped to the account, with
possible gaps. Pages contain up to 100 latest snapshots in sequence order.
Continue while more is true. Save the cursor after persisting changes and
images. Each device pushes pending IndexedDB records before pulling and
skips records edited during the request. Retry on reconnect or every 30
seconds while open. On reconnecting an account the client replays local
records and starts at zero. One browser profile holds one notebook. Changing
accounts uploads the same notebook to the new account.
