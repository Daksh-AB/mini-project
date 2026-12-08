"""Small response serialization helpers."""


def records(rows) -> list[dict]:
    return [{key: row[key] for key in row.keys()} for row in rows]
