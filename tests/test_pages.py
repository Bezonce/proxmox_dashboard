"""Render every page against sample data (healthy) and against dead services, without network."""

import pytest
from streamlit.testing.v1 import AppTest

from services import health, media, pihole, proxmox, torrent
from services.registry import SERVICES
from styles import background
from tests import fixtures

PAGES = ["pages/home.py", "pages/server.py", "pages/media.py", "pages/network.py"]

FETCHERS = {
    (proxmox, "overview"): fixtures.PROXMOX,
    (proxmox, "backups"): fixtures.BACKUPS,
    (media, "radarr"): fixtures.RADARR,
    (media, "sonarr"): fixtures.SONARR,
    (media, "disks"): fixtures.DISKS,
    (media, "prowlarr"): fixtures.PROWLARR,
    (media, "jellyfin"): fixtures.JELLYFIN,
    (media, "jellyseerr"): fixtures.JELLYSEERR,
    (media, "immich"): fixtures.IMMICH,
    (pihole, "stats"): fixtures.PIHOLE,
    (torrent, "disk"): fixtures.TORRENT_DISK,
}


def _patch(monkeypatch, healthy: bool):
    for (module, name), data in FETCHERS.items():
        result = (data, None) if healthy else (None, "timed out")
        monkeypatch.setattr(module, name, lambda result=result: result)
    state = (health.UP, "online") if healthy else (health.DOWN, "unreachable")
    for module in (health, background):  # background is imported once and keeps its own reference
        monkeypatch.setattr(module, "check_all", lambda: {svc.key: state for svc in SERVICES})


def _run(page: str) -> AppTest:
    app = AppTest.from_file(page, default_timeout=30)
    app.run()
    assert not app.exception, [error.value for error in app.exception]
    return app


@pytest.mark.parametrize("page", PAGES)
def test_page_renders_with_data(monkeypatch, page):
    _patch(monkeypatch, healthy=True)
    app = _run(page)
    assert app.metric or app.dataframe


@pytest.mark.parametrize("page", PAGES)
def test_page_survives_dead_services(monkeypatch, page):
    _patch(monkeypatch, healthy=False)
    _run(page)


def test_home_shows_every_service(monkeypatch):
    _patch(monkeypatch, healthy=True)
    app = _run("pages/home.py")
    html = "".join(block.body for block in app.markdown)
    assert f"{len(SERVICES)}/{len(SERVICES)} online" in html


def test_service_names_are_escaped(monkeypatch):
    _patch(monkeypatch, healthy=True)
    app = _run("pages/media.py")
    html = "".join(block.body for block in app.markdown)
    assert "Pilot &lt;b&gt;" in html and "Pilot <b>" not in html


def test_home_shows_torrent_disk(monkeypatch):
    _patch(monkeypatch, healthy=True)
    app = _run("pages/home.py")
    html = "".join(block.body for block in app.markdown)
    assert "2.4 TB free" in html and "64 torrents" in html


@pytest.mark.parametrize("healthy", [True, False])
def test_whole_app_renders_with_the_city(monkeypatch, healthy):
    _patch(monkeypatch, healthy)
    # AppTest mocks the Streamlit runtime, so v2 components can't render in it
    mounted = []
    for name in ("_city", "_control"):
        monkeypatch.setattr(background, name, lambda name=name, **kwargs: mounted.append((name, kwargs["key"])))
    _run("app.py")
    assert mounted == [("_city", "city"), ("_control", "city_control"), ("_city", "city_live")]


def test_city_shows_live_data(monkeypatch):
    _patch(monkeypatch, healthy=True)
    state = background.city_state()
    assert {tower["name"]: tower["on"] for tower in state["towers"]} == {"pihole": True, "jellyfin": True, "openvpn": False}
    assert state["traffic"] == 2
    assert state["playing"] == ["Show S01E01 Pilot"]
    assert state["down"] == []


def test_city_keeps_unknown_apart_from_empty(monkeypatch):
    _patch(monkeypatch, healthy=False)
    state = background.city_state()
    assert state["towers"] is None and state["traffic"] is None and state["playing"] is None
    assert len(state["down"]) == len(SERVICES)
