/** The buttons over the ride that open a small panel: only one is open at a time, and Escape closes it. */
export function wireHudPanels({ $, panels }) {
  let active;
  function close(focus = false) {
    if (!active) return;
    const { button, box } = active;
    active = null;
    box.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    if (focus) button.focus();
  }
  for (const [trigger, panel] of panels) {
    const button = $(trigger), box = $(panel);
    button.addEventListener('click', event => {
      const open = box.hidden;
      close();
      if (open) {
        active = { button, box };
        box.hidden = false;
        button.setAttribute('aria-expanded', 'true');
        if (event.detail === 0) box.querySelector('button, input, select')?.focus();
      }
      if (event.detail !== 0) button.blur();
    });
  }
  document.addEventListener('pointerdown', event => {
    if (active && !active.box.contains(event.target) && !active.button.contains(event.target)) close();
  });
  document.addEventListener('keydown', event => {
    if (active && event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close(active.box.contains(document.activeElement));
    }
  }, true);
  return { close };
}
