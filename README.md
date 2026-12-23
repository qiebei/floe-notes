# Floe · 浮冰笔记

[简体中文](README.zh-CN.md)

Floe is a Markdown notebook and diary for people who want to write offline
and run their own sync server. Open it in a browser and start without an account.

Status: alpha (v0.1.0). Usable daily for one person; expect rough edges and back up your data dir.

A floe is a sheet of floating ice. Each note is a floe. Sync lets notes drift
between your devices without a company holding the water.

Floe is built with AI assistance and reviewed by its maintainer.

```
Browser                          Optional self-hosted server
  Markdown editor                  Node HTTP API
       |                                |
  IndexedDB  <-- push / pull -->   SQLite + image files
  Service worker caches the app
```

## Quickstart

From a checkout of this repository, choose one of these commands.

```sh
docker compose up
```

Or use Node 22.13+ or 24 with built-in SQLite enabled by default.

```sh
node server/index.js
```

Open http://localhost:3000. Select **New note**, type a title and Markdown,
then select **Preview**. Changes save automatically. Use **Settings → Remove
sample notes** for a blank notebook. Edited examples are kept. After the
first complete load, reopen the same address offline. Install from the
browser menu where supported.

For sync, register in Settings and log in on the other device with the same
server URL and credentials. Remove unwanted examples on each device first.
Connecting uploads the local notebook. Disconnecting keeps it in that browser.
Use separate browser profiles for separate accounts. Close registration after
setup. See [self-hosting and backups](docs/SELF-HOSTING.md) and the
[sync protocol](docs/SYNC.md).

## Writing and moving notes

- **Diary → Write for today** creates a dated note. Change the day in Edit,
  or use the note menu to move an existing note into or out of the diary.
- Put tags like `#field-notes` or `#旅行` after whitespace or at the start of
  the body. The parser includes code blocks and ignores case. Select a tag
  to filter. Search scans titles and bodies for a substring, favoring titles.
- Use the image button to insert a local image. The preview understands
  headings, emphasis, lists, quotes, links, images, rules and fenced code.
  Raw HTML stays text. Remote image links need a connection.
- In Settings, export JSON for a complete live-note backup with embedded
  images. Import creates new notes with fresh IDs. Export combined Markdown
  for one text file with headings and dividers, or download a single note
  from its menu. Markdown keeps attachment references only. Importing a
  .md file creates one note, using its first H1 or filename as the title.

## Design decisions

- Local-first IndexedDB makes writing independent of server uptime. Clearing
  site data or losing the browser profile can erase unsynced work.
- Zero runtime and development dependencies keep the self-hosting supply
  chain small. Node supplies HTTP, SQLite, crypto and file access. There is
  no build step. We maintain the parser and sync code ourselves.
- Native Markdown travels well as text. The small renderer implements a
  subset of Markdown. Vanilla JS keeps the PWA reusable in a future Tauri or
  Capacitor wrapper, at the cost of managing UI state by hand.
- Opt-in sync avoids mandatory accounts. Running it means maintaining a server.
  Losing pushes produce conflict copies to reconcile manually.

## Known limitations

This is a small alpha. There is no end-to-end encryption. **The server can
read synced notes and images.** There is no real-time collaboration, version
history or native app. Sync targets one server at a time. Each image and
each API request is limited to 10 MiB. Deleted images may remain on disk.
Use one editing tab per notebook. Browser storage quotas vary.

## Comparison

For people considering Evernote or Notion, Floe offers self-hosting, plain
Markdown and an account-free start. Alongside Obsidian and Joplin, its
particular focus is a diary timeline and a tiny bundled sync server. Feature
parity is outside the scope of this release.

## Roadmap

- End-to-end encryption with client-side AES-GCM
- Tauri desktop wrapper and a mobile wrapper
- Evernote ENEX and Obsidian vault importers
- A full-text index for larger notebooks

## Development and license

Run `npm test` for Node's unit and HTTP integration tests. `npm start` runs
the server. See [contributing](CONTRIBUTING.md), [security](SECURITY.md)
and the [changelog](CHANGELOG.md).

[MIT](LICENSE) keeps reuse and modification permissive for self-hosters.
