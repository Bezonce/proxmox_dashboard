import streamlit as st


def apply_crystal_style():
    st.markdown(
        """
        <style>
        @import url('https://fonts.googleapis.com/css2?family=Jura:wght@500;700&display=swap');

        /* 1. The city (styles/city.js) is drawn behind the app; this gradient shows if it can't run */
        html { background: transparent !important; }
        body { background: linear-gradient(180deg, #03040d 0%, #0a1030 35%, #251447 70%, #1b0f2e 100%) fixed !important; }
        .stApp {
            background: transparent !important;
            font-family: 'Jura', sans-serif;
            color: #E0FFFF;
        }
        [data-testid="stHeader"] { background: transparent !important; }
        section[data-testid="stSidebar"] { background: rgba(6, 8, 24, 0.82) !important; }

        /* 2. The city's mount points take no room on the page */
        [data-testid="stLayoutWrapper"]:has(> .st-key-city_mount), [data-testid="stLayoutWrapper"]:has(> .st-key-city_feed) {
            position: absolute; width: 0; height: 0; overflow: hidden;
        }

        /* 4. Original Glass-Building Buttons (Applying to BOTH Link and Normal Buttons) */
        .stLinkButton a, .stButton > button {
            display: flex !important;
            flex-direction: column !important;
            align-items: center !important;
            justify-content: center !important;
            background: rgba(8, 12, 32, 0.66) !important;
            border: 1px solid rgba(255, 255, 255, 0.4) !important;
            border-bottom: 3px solid #7FFFD4 !important; /* Cyan building glow */
            border-radius: 4px !important;
            color: #FFFFFF !important;
            font-weight: 700 !important;
            text-transform: uppercase;
            letter-spacing: 3px;
            transition: all 0.3s ease-in-out !important;
            box-shadow: 0 8px 32px rgba(30, 144, 255, 0.2), inset 0 0 15px rgba(127, 255, 212, 0.1) !important;
            width: 100% !important;
        }

        /* Original Hover State: Magenta Glow */
        .stLinkButton a:hover, .stButton > button:hover {
            transform: translateY(-5px) !important;
            background: rgba(40, 24, 72, 0.8) !important;
            border-color: #FF99CC !important; 
            border-bottom: 3px solid #FF99CC !important;
            color: #FFFFFF !important;
            box-shadow: 0 10px 30px rgba(255, 153, 204, 0.4), inset 0 0 20px rgba(255, 153, 204, 0.2) !important;
            text-shadow: 0 0 10px #FFFFFF, 0 0 20px #FF99CC;
        }

        /* 5. NEW: The Magenta Heartbeat (Integrated into Original Style) */
        @keyframes heartbeat {
            0% { transform: scale(1); text-shadow: 0 0 10px #FF99CC; }
            14% { transform: scale(1.15); text-shadow: 0 0 20px #FF99CC, 0 0 30px rgba(255, 153, 204, 0.6); }
            28% { transform: scale(1); text-shadow: 0 0 10px #FF99CC; }
            42% { transform: scale(1.25); text-shadow: 0 0 25px #FF99CC, 0 0 45px rgba(255, 153, 204, 0.8); }
            70% { transform: scale(1); text-shadow: 0 0 10px #FF99CC; }
        }

        .stButton button p::first-letter, .stLinkButton a span::first-letter {
            color: #FF99CC !important;
            display: inline-block !important;
            transition: all 0.3s ease;
            text-shadow: 0 0 10px #FF99CC;
            margin-right: 5px;
        }

        .stButton button:hover p::first-letter, .stLinkButton a:hover span::first-letter {
            animation: heartbeat 1.5s ease-in-out infinite !important;
        }

        /* 6. NEW: The HUD Table (Matching your Glassmorphism) */
        div[data-testid="stDataFrame"] {
            background: rgba(8, 12, 32, 0.8) !important;
            border: 1px solid rgba(127, 255, 212, 0.3) !important;
            border-radius: 8px !important;
        }

        div[data-testid="stDataFrame"] th {
            background-color: rgba(127, 255, 212, 0.1) !important;
            color: #7FFFD4 !important;
        }

        /* 7. Original Titles Styling */
        .crystal-title {
            font-size: 3.5rem;
            font-weight: 700;
            text-align: center;
            color: #FFFFFF;
            letter-spacing: 8px;
            text-shadow: 0 0 10px #7FFFD4, 0 0 20px #87CEFA, 0 0 30px #FF99CC;
            padding-top: 20px;
        }

        .stSubheader, h1, h2, h3 {
            color: #FFFFFF !important;
            text-shadow: 0 0 10px #7FFFD4 !important;
        }

        /* 8. Status lights on the home grid (containers keyed status_<up|down|unknown>_<service>) */
        [class*="st-key-status_"] .stLinkButton a {
            position: relative !important;
        }
        [class*="st-key-status_"] .stLinkButton a::after {
            content: "";
            position: absolute;
            top: 8px; right: 10px;
            width: 7px; height: 7px;
            border-radius: 50%;
            background: rgba(255, 255, 255, 0.35);
        }
        [class*="st-key-status_up_"] .stLinkButton a::after {
            background: #7FFFD4;
            box-shadow: 0 0 6px #7FFFD4, 0 0 12px #7FFFD4;
        }
        [class*="st-key-status_down_"] .stLinkButton a {
            border-bottom-color: #FF5C8A !important;
            opacity: 0.75;
        }
        [class*="st-key-status_down_"] .stLinkButton a::after {
            background: #FF5C8A;
            box-shadow: 0 0 6px #FF5C8A, 0 0 14px #FF5C8A;
            animation: blink 1.5s ease-in-out infinite;
        }
        @keyframes blink { 50% { opacity: 0.3; } }

        /* 9. Glass panels and metric tiles: dark glass so text stays readable over the city */
        [class*="st-key-panel_"] {
            background: rgba(8, 12, 32, 0.78);
            border: 1px solid rgba(127, 255, 212, 0.3);
            border-radius: 8px;
            padding: 18px 22px;
            box-shadow: 0 8px 32px rgba(30, 144, 255, 0.2);
        }

        div[data-testid="stMetric"], .crystal-tile {
            background: rgba(8, 12, 32, 0.7);
            border: 1px solid rgba(255, 255, 255, 0.3);
            border-bottom: 3px solid #7FFFD4;
            border-radius: 4px;
            padding: 14px 18px;
            box-shadow: 0 8px 32px rgba(30, 144, 255, 0.2), inset 0 0 15px rgba(127, 255, 212, 0.1);
        }
        [data-testid="stMetricLabel"] p {
            color: #7FFFD4 !important;
            text-transform: uppercase;
            letter-spacing: 2px;
            font-size: 0.75rem !important;
        }
        [data-testid="stMetricValue"] p {
            color: #FFFFFF !important;
            font-family: 'Jura', sans-serif;
            text-shadow: 0 0 10px rgba(127, 255, 212, 0.6);
        }

        [data-testid="stMetricDelta"], [data-testid="stMetricDelta"] * {
            background: transparent !important;
            color: rgba(224, 255, 255, 0.75) !important;
            padding-left: 0 !important;
            letter-spacing: 1px;
        }

        .crystal-label {
            color: #7FFFD4;
            text-transform: uppercase;
            letter-spacing: 3px;
            font-size: 0.8rem;
            font-weight: 700;
            margin-bottom: 4px;
        }
        div[data-testid="stMetric"], .crystal-tile { min-height: 124px; }
        .crystal-tile, .crystal-tile * { font-family: 'Jura', sans-serif; }
        .crystal-tile-label {
            color: #7FFFD4;
            text-transform: uppercase;
            letter-spacing: 2px;
            font-size: 0.75rem;
            margin-bottom: 4px;
        }
        .crystal-tile-value {
            color: #FFFFFF;
            font-size: 2.25rem;
            line-height: 1.2;
            text-shadow: 0 0 10px rgba(127, 255, 212, 0.6);
        }
        .crystal-tile .crystal-bar { margin: 6px 0 2px; }
        .crystal-tile-detail {
            color: rgba(224, 255, 255, 0.75);
            letter-spacing: 1px;
            font-size: 0.875rem;
        }

        .crystal-muted {
            color: rgba(224, 255, 255, 0.7);
            font-size: 0.85rem;
            letter-spacing: 1px;
        }
        .crystal-center { text-align: center; }

        .crystal-offline {
            color: #FFD1E3;
            background: rgba(255, 92, 138, 0.12);
            border-left: 3px solid #FF5C8A;
            border-radius: 2px;
            padding: 6px 12px;
            font-size: 0.9rem;
            letter-spacing: 1px;
        }

        /* 10. Usage bars and list rows */
        .crystal-bar-head, .crystal-row {
            display: flex;
            justify-content: space-between;
            gap: 12px;
            color: #E0FFFF;
            letter-spacing: 1px;
        }
        .crystal-bar-head { font-size: 0.85rem; margin: 10px 0 4px; }
        .crystal-bar {
            height: 6px;
            background: rgba(255, 255, 255, 0.12);
            border-radius: 3px;
            overflow: hidden;
        }
        .crystal-bar > div {
            height: 100%;
            background: linear-gradient(90deg, #7FFFD4, #87CEFA);
            box-shadow: 0 0 8px #7FFFD4;
        }
        .crystal-bar.warn > div { background: linear-gradient(90deg, #FFFF99, #FF99CC); box-shadow: 0 0 8px #FF99CC; }
        .crystal-bar.crit > div { background: #FF5C8A; box-shadow: 0 0 8px #FF5C8A; }

        .crystal-row {
            padding: 8px 0;
            border-bottom: 1px solid rgba(127, 255, 212, 0.15);
            align-items: baseline;
        }
        .crystal-row:last-child { border-bottom: none; }
        .crystal-row .title { color: #FFFFFF; font-weight: 700; overflow-wrap: anywhere; }
        .crystal-row .meta { color: rgba(224, 255, 255, 0.7); font-size: 0.8rem; }
        .crystal-row .value { color: #7FFFD4; white-space: nowrap; font-size: 0.85rem; }
        .crystal-row .value.alert { color: #FF99CC; }
        .crystal-row .crystal-bar { margin-top: 6px; }
        </style>
        """,
        unsafe_allow_html=True,
    )
