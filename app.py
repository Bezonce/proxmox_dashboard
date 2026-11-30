import streamlit as st

from styles import background
from styles.styles import apply_crystal_style

apply_crystal_style()

# MUST BE THE FIRST LINE
st.set_page_config(page_title="Crystal_City_OS", layout="wide")

# Define your pages
home_page = st.Page("pages/home.py", title="Home", icon="💠", default=True)
server_page = st.Page("pages/server.py", title="Server", icon="🖥️")
media_page = st.Page("pages/media.py", title="Media", icon="🎬")
network_page = st.Page("pages/network.py", title="Network", icon="🛡️")
torrent_page = st.Page("pages/torrent.py", title="Torrent", icon="📡")

# Create the Navigation
pg = st.navigation(
    {
        "Main": [home_page],
        "Homelab": [server_page, media_page, network_page],
        "Services": [torrent_page],
    }
)

# The city behind every page, dimmer where there are tables to read
background.mount(dim=pg != home_page)

# Run the app
pg.run()

background.feed()
