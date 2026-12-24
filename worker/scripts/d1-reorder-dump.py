#!/usr/bin/env python3
"""Reorder a D1 SQL export (tables, then rows, then indexes/triggers) so it imports into an empty database.
Usage: d1-reorder-dump.py export.sql restore.sql"""
import sqlite3, sys

def reorder(text):
    groups = {"pragma": [], "table": [], "data": [], "after": []}
    buffer = ""
    for line in text.splitlines(keepends=True):
        buffer += line
        if not sqlite3.complete_statement(buffer):
            continue
        head = buffer.lstrip().upper()
        key = ("pragma" if head.startswith("PRAGMA") else "table" if head.startswith("CREATE TABLE")
               else "after" if head.startswith(("CREATE INDEX", "CREATE UNIQUE INDEX", "CREATE TRIGGER", "CREATE VIEW")) else "data")
        groups[key].append(buffer.strip())
        buffer = ""
    if buffer.strip():
        raise ValueError("export ends in an incomplete statement; treat it as truncated")
    return "\n".join(sum(groups.values(), [])) + "\n"

if __name__ == "__main__":
    source, target = sys.argv[1:3]
    with open(source, encoding="utf-8") as f:
        result = reorder(f.read())
    with open(target, "x", encoding="utf-8") as f:
        f.write(result)
