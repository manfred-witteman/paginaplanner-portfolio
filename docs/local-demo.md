# Full local demonstration — existing data stays local

The public portfolio contains selected engineering examples, not the full running Paginaplanner application. The original private checkout remains the way to demonstrate the complete product, with InDesign and the existing local editorial environment.

## Connect to the existing demonstration

On the computer that already runs Paginaplanner:

1. Open the **original private checkout**, not this public portfolio. Its documented startup is `./start_server.sh`, with InDesign running and the original dependencies installed.
2. Use the existing application instance and its established local data configuration. The source of truth is the private project's selected data directory. Its config supports the `KRANT_DATA` environment variable when a different local data directory is deliberately selected.
3. Open the local interface at `http://127.0.0.1:8765` (or its configured port). The portfolio helper `./scripts/open-local-demo.sh` opens an existing local demo URL; it does not start, modify, copy or upload data.
4. For a live demonstration, prefer a permission-cleared copy of the existing edition. Do not present unpublished, personal or licensed material unless you have the right to do so. Never run two writers against the same SQLite database. Keep external AI processing disabled for material not authorized for that destination.

## Safety boundary

No data directory, database, generated PDF, render output, raw handover, private configuration, access token, or original history must be committed to this portfolio. Do not symlink the private data directory into a shared checkout. The original service is not exposed to the internet by this portfolio. External reviewers can run the included unit tests entirely offline and view the full application during an authorized screen-share.

The private application can read and write its existing data in normal operation; do not mistake the portfolio helper for a read-only database mount or a safe clone of a live edition.
