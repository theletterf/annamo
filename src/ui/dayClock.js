/** The hour in the menu, and the button that goes between day and night. `turn(hour)` sets the light and
    returns how far it is night, from 0 to 1; `moved(was, hour)` is told when the clock is moved by hand. */
export function makeDayClock({ $, store, turn, moved }) {
  const clocks = [['#hour', '#hourt', '#switchTime'], ['#hudHour', '#hudHourText', '#hudSwitchTime']]
    .map(ids => ids.map($));
  const button = $('#light');
  let hour, daytime = store.get('daytime', 16.8), nighttime = store.get('nighttime', 22);
  let text = '';
  function set(h) {
    hour = h;
    const night = turn(h) >= .5, minutes = Math.round(h * 60);
    text = [Math.floor(minutes / 60) % 24, minutes % 60].map(n => String(n).padStart(2, '0')).join(':');
    if (night) nighttime = h;
    else daytime = h;
    button.classList.toggle('night', night);
    for (const [slider, readout, toggle] of clocks) {
      readout.textContent = text;
      slider.value = h;
      slider.setAttribute('aria-valuetext', text);
      toggle.textContent = night ? 'Switch to day' : 'Switch to night';
    }
  }
  function choose(h) {
    set(h);
    store.set('hour', h);
    store.set('daytime', daytime);
    store.set('nighttime', nighttime);
  }
  for (const [slider] of clocks) slider.addEventListener('input', () => {
    const was = hour;
    choose(+slider.value);
    moved(was, hour);
  });
  return {
    set,
    /** To the last hour of the day if it is dark, else to the last of the night. */
    swap(dark) { choose(dark ? daytime : nighttime); },
    get text() { return text; }
  };
}
