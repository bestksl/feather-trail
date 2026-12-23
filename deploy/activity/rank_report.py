"""On-demand account counts for operators with local read access to the game DB."""
import argparse
from pathlib import Path
import sqlite3


def report(db, board):
    table = {'journal': 'journal', 'race': 'room_species'}[board]
    # Rank ties on older system SQLite as well as on the game server.
    rows = db.execute('SELECT uid, count(*) AS n FROM ' + table +
                      ' GROUP BY uid ORDER BY n DESC, uid')
    previous = None
    for index, (uid, count) in enumerate(rows, 1):
        if count != previous:
            rank, previous = index, count
        yield rank, uid, count


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--board', choices=['journal', 'race'], default='journal')
    parser.add_argument('--db', type=Path, default=Path('/var/lib/xunyu/players.sqlite3'))
    args = parser.parse_args()
    db = sqlite3.connect(args.db.resolve().as_uri() + '?mode=ro', uri=True, timeout=1)
    try:
        db.execute('PRAGMA query_only=ON')
        print('rank', 'uid', 'species', sep='\t')
        for row in report(db, args.board):
            print(*row, sep='\t')
    finally:
        db.close()
