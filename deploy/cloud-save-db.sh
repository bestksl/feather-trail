#!/bin/sh
# SQLite backup/restore helper. Always publishes to a new destination path.
set -eu
umask 077

if [ "$#" -ne 3 ]; then
    printf '%s\n' 'usage: cloud-save-db.sh backup|restore SOURCE DESTINATION' >&2
    exit 2
fi
case "$1" in
    backup|restore) ;;
    *) exit 2 ;;
esac
case "$2" in
    /*) source=$2 ;;
    *) source=$PWD/$2 ;;
esac
case "$3" in
    /*) destination=$3 ;;
    *) destination=$PWD/$3 ;;
esac
if [ ! -f "$source" ] || [ -L "$source" ]; then
    printf '%s\n' 'source must be a regular SQLite file' >&2
    exit 1
fi
if [ -e "$destination" ] || [ -L "$destination" ] ||
    [ -e "$destination-wal" ] || [ -e "$destination-shm" ] ||
    [ -L "$destination-wal" ] || [ -L "$destination-shm" ]; then
    printf '%s\n' 'choose a new database path without existing files or sidecars' >&2
    exit 1
fi
staging=$(mktemp -d "$(dirname "$destination")/.cloud-save-db.XXXXXX")
trap 'rm -f "$staging/snapshot.sqlite" "$staging/snapshot.sqlite-wal" "$staging/snapshot.sqlite-shm" "$staging/snapshot.sqlite-journal"; rmdir "$staging"' EXIT
(
    cd "$staging"
    sqlite3 -batch -bail -readonly "$source" '.backup snapshot.sqlite'
    # Publish a standalone database even when the source uses WAL.
    [ "$(sqlite3 -batch -bail snapshot.sqlite 'PRAGMA journal_mode=DELETE;')" = delete ]
    [ "$(sqlite3 -batch -bail -readonly snapshot.sqlite 'PRAGMA integrity_check;')" = ok ]
    [ -z "$(sqlite3 -batch -bail -readonly snapshot.sqlite 'PRAGMA foreign_key_check;')" ]
)
chmod 600 "$staging/snapshot.sqlite"
# Hard linking publishes atomically and refuses to overwrite an existing path.
ln -n "$staging/snapshot.sqlite" "$destination"
printf '%s\n' 'SQLite snapshot validated and copied'
