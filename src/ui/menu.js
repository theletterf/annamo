/* The pause menu: a list of pages on the left, the chosen page beside it. On a narrow screen there is room for one of the two:
   first the list, then the page with a way back. */
export function makeMenu({ box, resume, map, changed }) {
  const list = box.querySelector('nav'), pages = [...box.querySelectorAll('[data-page]')], doors = [...box.querySelectorAll('[data-to]')], narrow = matchMedia('(max-width:700px)');
  const free = where => [...where.querySelectorAll('button,select,input,a[href],summary')].filter(e => e.getClientRects().length && !e.disabled);
  const door = () => doors.find(d => d.hasAttribute('aria-current'));
  const notify = () => changed?.(box.hidden ? null : door()?.dataset.to);
  function show(name, enter = false) {
    for (const p of pages) p.hidden = p.dataset.page !== name;
    for (const d of doors) d.dataset.to === name ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current');
    box.classList.toggle('in', enter); box.scrollTop = 0; for (const p of pages) p.scrollTop = 0;
    notify();
  }
  const enter = () => { box.classList.add('in'); free(pages.find(p => !p.hidden))[0]?.focus({ preventScroll: true }); };
  const back = () => { box.classList.remove('in'); door()?.focus({ preventScroll: true }); };
  for (const d of doors) d.addEventListener('click', () => { show(d.dataset.to, true); if (narrow.matches) enter(); });
  for (const b of box.querySelectorAll('.back')) b.addEventListener('click', back);
  box.querySelector('#toMap').addEventListener('click', map);
  box.addEventListener('keydown', e => {
    if (e.key === 'Escape') { // from a slider or a list too, which the game's own keys leave alone
      e.stopPropagation(); if (e.repeat) return;
      return narrow.matches && box.classList.contains('in') ? back() : resume();
    }
    if (list.contains(e.target)) {
      const all = free(list), step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (step) { e.preventDefault(); all[(all.indexOf(e.target) + step + all.length) % all.length].focus(); }
      else if (e.key === 'ArrowRight' && e.target.dataset.to) { e.preventDefault(); show(e.target.dataset.to, true); enter(); }
    } else if (e.key === 'ArrowLeft' && !e.target.matches('input[type=range],input[type=radio],select')) { e.preventDefault(); back(); }
  });
  show(doors[0].dataset.to);
  return { show, enter, back, notify, /** Always opens on the list; the page read last is still beside it. */ open() { box.classList.remove('in'); box.scrollTop = 0; notify(); } };
}
