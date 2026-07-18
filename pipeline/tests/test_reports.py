from reports.writer import write_report


def test_write_report(tmp_path, monkeypatch):
    monkeypatch.setattr("reports.writer.REPORTS_DIR", tmp_path)
    monkeypatch.setattr("reports.writer.ensure_data_dirs", lambda: None)
    path = write_report("test-import", {"accepted": 3, "rejected": 1})
    assert path.exists()
    assert path.with_suffix(".md").exists()
    text = path.read_text(encoding="utf-8")
    assert "accepted" in text
