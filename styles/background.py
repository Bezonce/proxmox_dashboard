"""The animated city behind every page: mounts styles/city.js and feeds it live homelab data.

The browser draws everything; the server only sends the script and a few numbers.
"""

import hashlib
import time
from pathlib import Path

import streamlit as st

from services import media, proxmox
from services.health import DOWN, check_all, fetch_if_up
from services.registry import SERVICES

_HERE = Path(__file__).resolve().parent
_CITY_JS = (_HERE / "city.js").read_text(encoding="utf-8")
_CONTROL_JS = (_HERE / "city_control.js").read_text(encoding="utf-8")
# Open browser tabs swap the running scene when this changes
_VERSION = hashlib.sha256(_CITY_JS.encode()).hexdigest()[:12]

_CONTROL_HTML = """
<div class="city-control" role="group" aria-label="City background">
  <span>City</span>
  <button type="button" data-mode="full">Full</button>
  <button type="button" data-mode="calm">Calm</button>
  <button type="button" data-mode="off">Off</button>
</div>
"""
_CONTROL_CSS = """
.city-control { display: flex; gap: 6px; align-items: center; font: 500 0.8rem 'Jura', sans-serif; color: #7FFFD4; }
.city-control span { letter-spacing: 2px; text-transform: uppercase; margin-right: 4px; }
.city-control button {
  flex: 1; padding: 4px 0; cursor: pointer; font: inherit; color: #E0FFFF;
  background: rgba(8, 12, 32, 0.6); border: 1px solid rgba(127, 255, 212, 0.35); border-radius: 4px;
}
.city-control button[aria-pressed="true"] { color: #04060f; background: #7FFFD4; }
"""

_city = st.components.v2.component("crystal_city", js=_CITY_JS)
_control = st.components.v2.component("crystal_city_control", html=_CONTROL_HTML, css=_CONTROL_CSS, js=_CONTROL_JS)


def city_state() -> dict:
    """What the city shows. None = unknown right now, the scene then keeps what it had."""
    health = check_all()
    node, _ = proxmox.overview()
    radarr, _ = fetch_if_up("radarr", media.radarr)
    sonarr, _ = fetch_if_up("sonarr", media.sonarr)
    library, _ = fetch_if_up("jellyfin", media.jellyfin)
    queues = [app["queue"] for app in (radarr, sonarr) if app]
    return {
        # load in quarters, so the towers are not redrawn for every small change
        "towers": [{"name": guest["name"], "on": guest["running"], "load": round(guest["cpu"] * 4) / 4} for guest in node["guests"]]
        if node
        else None,
        "cpu": round(node["cpu"], 2) if node else None,
        "traffic": sum(len(queue) for queue in queues) if queues else None,
        "playing": [stream["title"] for stream in library["streams"]] if library else None,
        "down": [svc.name for svc in SERVICES if health.get(svc.key, ("",))[0] == DOWN],
    }


def mount(dim: bool) -> None:
    """Start the city. Call before the page runs, so the scene doesn't wait for slow services."""
    with st.container(key="city_mount"):
        _city(key="city", data={"version": _VERSION, "dim": dim})
    with st.sidebar:
        _control(key="city_control")


@st.fragment(run_every="30s")
def feed() -> None:
    """Pass fresh data to the running city. Call after the page, which has then filled the caches."""
    with st.container(key="city_feed"):
        # the timestamp makes every update reach the browser, so outages can be timed
        _city(key="city_live", data={"version": _VERSION, "live": city_state(), "at": int(time.time())})
