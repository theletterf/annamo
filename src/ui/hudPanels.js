/** The buttons over the ride that open a small panel: only one is open at a time, and Escape closes it. */
export function wireHudPanels({ $, panels }) {
  const all = panels.map(([button, box, open]) => ({ button: $(button), box: $(box), open }));
  for (const p of all) {
    p.button.addEventListener('click', () => {
      const yes = p.box.hidden;
      for (const q of all) q.open(q === p && yes);
      p.button.blur();
    });
    p.box.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      p.open(false);
      p.button.focus();
    });
  }
}
