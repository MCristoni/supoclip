"""YOUTUBE_COOKIES_FILE reaches every yt-dlp call as its own in-memory copy."""

from types import SimpleNamespace

from src import youtube_proxy, youtube_utils
from src.youtube_proxy import cookie_params

COOKIES = "# Netscape HTTP Cookie File\n.youtube.com\tTRUE\t/\tTRUE\t0\tSID\tabc\n"


def test_no_file_means_anonymous_yt_dlp():
    assert cookie_params(SimpleNamespace(youtube_cookies_file="")) == {}


def test_each_call_reads_its_own_copy(tmp_path):
    path = tmp_path / "cookies.txt"
    path.write_text(COOKIES)
    config = SimpleNamespace(youtube_cookies_file=str(path))
    first, second = cookie_params(config)["cookiefile"], cookie_params(config)["cookiefile"]
    assert first is not second
    # yt-dlp writes cookies back on close; that must not touch the mounted file.
    first.truncate(0)
    first.write("rotated")
    assert second.read() == COOKIES and path.read_text() == COOKIES


def test_unreadable_file_is_skipped(tmp_path):
    assert cookie_params(SimpleNamespace(youtube_cookies_file=str(tmp_path / "missing.txt"))) == {}


def test_metadata_and_download_options_carry_cookies(tmp_path, monkeypatch):
    path = tmp_path / "cookies.txt"
    path.write_text(COOKIES)
    config = SimpleNamespace(youtube_cookies_file=str(path), temp_dir=str(tmp_path), youtube_max_height=1080)
    monkeypatch.setattr(youtube_proxy, "get_config", lambda: config)
    monkeypatch.setattr(youtube_utils, "get_config", lambda: config)
    monkeypatch.setattr(youtube_utils, "proxy_configured", lambda: False)
    assert youtube_utils._build_info_options()["cookiefile"].read() == COOKIES
    download = youtube_utils.YouTubeDownloader().get_optimal_download_options("abc")
    assert download["cookiefile"].read() == COOKIES
