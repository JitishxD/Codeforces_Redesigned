export function setupSplit(root) {
  const left = root.querySelector(".cfr-left");
  const cases = root.querySelector(".cfr-cases");
  addDivider(left, true, 38.5, 35, 65);
  if (cases) addDivider(root.querySelector(".cfr-code"), false, 53, 40, 78);
}

function addDivider(pane, vertical, initial, min, max) {
  const container = pane.parentElement;
  const grip = document.createElement("div");
  grip.className = "cfr-divider";
  grip.tabIndex = 0;
  grip.role = "separator";
  pane.id ||= vertical ? "cfr-problem" : "cfr-code";
  grip.setAttribute("aria-controls", pane.id);
  grip.ariaOrientation = vertical ? "vertical" : "horizontal";
  grip.ariaLabel = vertical ? "Problem width" : "Editor height";
  grip.ariaValueMin = min;
  grip.ariaValueMax = max;
  resize(initial);
  grip.title = "Drag or use arrow keys to resize. Double-click to reset.";
  pane.after(grip);

  function resize(value) {
    const percent = Math.min(max, Math.max(min, value));
    grip.ariaValueNow = percent;
    container.style.setProperty(vertical ? "--cfr-width" : "--cfr-height", percent / 100);
  }

  grip.onpointerdown = event => {
    if (event.button !== 0 || !event.isPrimary) return;
    grip.setPointerCapture(event.pointerId);
    const size = vertical ? container.clientWidth - grip.offsetWidth : container.clientHeight;
    const axis = vertical ? "clientX" : "clientY";
    const start = Number(grip.ariaValueNow);
    grip.onpointermove = move => {
      if (move.pointerId !== event.pointerId) return;
      const delta = (move[axis] - event[axis]) / size;
      resize(Math.round((start + delta * 100) * 10) / 10);
    };
  };
  grip.onlostpointercapture = () => { grip.onpointermove = null; };
  grip.ondblclick = () => resize(initial);
  grip.onkeydown = event => {
    const [less, more] = vertical ? ["ArrowLeft", "ArrowRight"] : ["ArrowUp", "ArrowDown"];
    if (event.key !== less && event.key !== more) return;
    event.preventDefault();
    resize(Number(grip.ariaValueNow) + (event.key === more ? 2 : -2));
  };
}
