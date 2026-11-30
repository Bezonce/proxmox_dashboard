# Plan: living cyberpunk city background

Status: **first version of all six steps is on branch `cyberpunk-background`**, not merged or deployed.
Built with the recommended answers: style A with B's alerts, live data, all pages (dimmer outside
Home), PC first, full red alert. Still to check: the deployed site through Caddy, a real phone.

## Goal

A night city behind the dashboard that moves: flying cars, neon, rain, depth. The buttons
and numbers stay readable, and the page stays light enough to leave open all day.

All art is our own. Neon Genesis Evangelion and Blade Runner set the mood (colour, weather,
scale); no copied characters, logos, scenes or fonts.

## The idea that makes it ours: the city is the homelab

| In the city | Real data (the dashboard already fetches it) |
|---|---|
| One tower per container, windows lit | Container running; dark tower = stopped |
| Flying car traffic | Downloads in the Radarr / Sonarr queue |
| Rain strength | Proxmox CPU load |
| Giant neon billboard | What Jellyfin is playing now |
| Red alert: sky pulses red, warning stripes | A service on the home grid is down |

The alert must only fire on real outages, so the health checks have to be trustworthy first.

## Styles

| | Look | Colours | Motion |
|---|---|---|---|
| **A. Neon Rain** | Blade Runner mood: wet megacity, haze, searchlights | Teal, amber, magenta on near-black | Rain, car streams, flickering signs |
| **B. Command Center** | Evangelion mood: tactical screens, hexagons, warning stripes | Purple, acid green, orange, red | Scan lines, hex pulses, alert mode |
| **C. Crystal Night** | Today's look after dark | Today's navy, aqua, pink | Slow skyline, bokeh, a few cars |

Recommended: **A as the normal look, B's alert mode when something is down.**

## How to build it

| Option | Looks | Cost | Reacts to data | Verdict |
|---|---|---|---|---|
| CSS / SVG only | Good, limited | Low | A little | Too limited for traffic and rain |
| Looping video | Best | 10-30 MB, no GPU drawing | No | Good fallback, but always the same loop |
| **Canvas 2D** | Very good | Low to medium | Yes | **Recommended** |
| WebGL / Three.js | Real 3D, reflections | High, hard on phones | Yes | Possible later upgrade |

Everything is drawn by the browser. The dashboard container (1 CPU, 1 GB RAM) only sends the
code and a few numbers.

Scene, back to front: sky and haze, far skyline, middle skyline, cars, near towers with
signs, rain, dark veil. Each skyline is drawn once and then only shifted, so each frame
is cheap.

### Where it goes in the code

- `styles/city.js`: the scene.
- `styles/background.py`: mounts it and passes the data in.
- `app.py`: calls it once, so all pages share it.
- `styles/styles.py`: new dark colours; the old gradient, orbs and stars go.

### Known risks

| Risk | Answer |
|---|---|
| `st.markdown` doesn't run scripts | Streamlit 1.55 has `st.components.v2.component` (checked), which takes JavaScript |
| The scene restarts on refresh or page change | Mount with a fixed key outside the 60 s fragments. **Must be proven first** (step 1) |
| Background covers the buttons or steals clicks | Fixed position, behind the content, `pointer-events: none` |
| `backdrop-filter: blur` on every button and tile is slow over a moving picture | Replace with plain dark glass |
| Unreadable text | Dark veil behind the content, check contrast |
| Battery and heat | 30 fps limit, stop in hidden tabs, simpler scene on phones |
| Motion sickness | Respect `prefers-reduced-motion`: still picture. Alert pulse slower than once per second |

## Steps

Each step can go live on its own, and we can stop after any of them.

1. **Proof:** a few moving rectangles behind the page. Survives refreshes and page
   changes, buttons clickable, works through Caddy. If it fails: use the looping video.
2. **City:** skyline, haze, flickering windows and signs, dark theme.
3. **Traffic and rain:** flying cars on several levels, rain, searchlights.
4. **Live data:** towers, traffic, rain, billboard.
5. **Alert mode:** red sky and warning stripes when a service is down.
6. **Controls:** off / calm / full switch, remembered in the browser.

Done when: smooth at 30 fps on the main PC, usable on a phone, all text readable, and
the page still works if the scene fails to load.

## Decisions

1. Style: A, B, C, or A with B's alerts (recommended)?
2. Should the city show live data (recommended), or only be decoration?
3. Every page, or only Home? (Recommended: every page, dimmer outside Home.)
4. Which devices matter: PC only, phone, a wall screen?
5. Alert mode: full red sky, or only a small warning strip?
