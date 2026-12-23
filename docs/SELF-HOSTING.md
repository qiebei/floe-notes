# Running Floe

From the repository root, run `docker compose up --build -d`. Open
http://localhost:3000 and check `curl http://localhost:3000/api/health`.
Compose builds the non-root Node 24 image locally and mounts the named
volume floe-data at /data. Copy .env.example to .env to change the published
PORT or ALLOW_REGISTRATION. Run `docker compose up -d` after changes.

For bare Node use 22.13+ (built-in SQLite enabled by default) or 24.
Run `node server/index.js` or `npm start`. Node does not read .env automatically.
Use `node --env-file=.env server/index.js` or set environment variables directly.

| Variable | Default | Meaning |
| --- | --- | --- |
| PORT | 3000 | Listening port, or host port under Compose |
| DATA_DIR | ./data | Writable directory on bare Node |
| ALLOW_REGISTRATION | true | Set to false or 0 to close registration |

Register your account in Settings before exposing the server. Turn registration
off and restart afterward. The server listens on all interfaces. Restrict direct
access with a firewall. For a reverse proxy on the same machine, bind the Compose
port to 127.0.0.1 and serve the entire origin at its root. For example, with
a DNS name you control, a Caddy site can be as small as

```
notes.example.org {
    reverse_proxy 127.0.0.1:3000
}
```

Use HTTPS for remote devices. Browsers require a secure context for service
workers. Localhost works during development. Preserve Authorization,
OPTIONS and PUT, allow 10 MiB requests and disable proxy caching for /api/.
The login limiter sees the proxy address, so clients behind it share a budget.
Keep one server process per directory.

## Backup and restore

Stop writes with `docker compose stop` or stop the Node process. Copy the
entire data directory, including SQLite sidecars and image files. For Compose,
from the project directory on a Unix host, use

```sh
docker compose stop
docker compose run --rm --no-deps -T floe tar -C /data -czf - . > floe-backup.tgz
docker compose start
```

To restore, stop the service and unpack into an empty, writable data directory
or a fresh named volume. For a new Compose project with an empty volume run
`docker compose run --rm --no-deps -T floe tar -C /data -xzf - < floe-backup.tgz`,
then `docker compose up -d`. Protect backups like passwords. Verify a restore
in a fresh profile before reconnecting devices. Server backups exclude unsynced
edits. Export JSON separately on each local-only device.
