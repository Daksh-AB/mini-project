import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from scripts.migrate_sqlite_to_postgres import migrate


class MigrationTests(unittest.TestCase):
    def test_missing_source_database_fails_before_connection(self):
        with patch.dict(os.environ, {}, clear=True):
            with self.assertRaises(FileNotFoundError):
                migrate(Path(tempfile.gettempdir()) / "does-not-exist-task-app.db")

    def test_missing_database_url_is_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "source.sqlite"
            source.touch()
            with patch.dict(os.environ, {}, clear=True):
                with self.assertRaisesRegex(RuntimeError, "DATABASE_URL"):
                    migrate(source)


if __name__ == "__main__":
    unittest.main()
