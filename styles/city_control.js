// The Full / Calm / Off switch in the sidebar. The choice stays in this browser.

const MODE_KEY = "crystal-city-mode";

export default function ({ parentElement }) {
  const buttons = [...parentElement.querySelectorAll("button[data-mode]")];
  let mode = matchMedia("(prefers-reduced-motion: reduce)").matches ? "off" : "full";
  try {
    mode = localStorage.getItem(MODE_KEY) ?? mode;
  } catch { /* storage blocked: the choice lasts until reload */ }
  const show = () => buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mode === mode)));
  for (const button of buttons) {
    button.onclick = () => {
      mode = button.dataset.mode;
      try {
        localStorage.setItem(MODE_KEY, mode);
      } catch { /* see above */ }
      dispatchEvent(new CustomEvent("crystal-city-mode", { detail: mode }));
      show();
    };
  }
  show();
}
