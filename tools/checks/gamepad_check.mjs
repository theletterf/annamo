// Feed the Gamepad API from a standard controller fixture, without changing the game's input path.
export async function checkGamepad(page) {
  await page.setViewportSize({ width: 1000, height: 720 });
  await page.bringToFront();
  const issues = await page.evaluate(async () => {
    const g = window.__game, $ = s => document.querySelector(s), issues = [];
    const check = (condition, message) => { if (!condition) issues.push(message); };
    const gamepad = {
      connected: true, mapping: 'standard', index: 0, id: 'Launch check',
      buttons: Array.from({ length: 16 }, () => ({ value: 0, pressed: false })),
      axes: [0, 0, 0, 0]
    };
    Object.defineProperty(navigator, 'getGamepads', { value: () => [null, gamepad] });
    const draw = g.renderer.render, post = g.post?.draw;
    g.renderer.render = () => {};
    if (g.post) g.post.draw = () => {};
    let now = performance.now();
    const frame = (n = 1) => { while (n--) g.frame(now += 50); };
    window.mouseCheckFrame = () => {
      g.renderer.render = () => {};
      if (g.post) g.post.draw = () => {};
      try { frame(); }
      finally {
        g.renderer.render = draw;
        if (g.post) g.post.draw = post;
      }
    };
    const set = (i, value) => { Object.assign(gamepad.buttons[i], { value, pressed: value > .5 }); };
    const tap = i => { set(i, 1); frame(); set(i, 0); frame(); };

    try {
      $('#go').focus();
      tap(13); tap(0);
      check(g.mode === 'menu' && $('#on').textContent === 'Back to start', 'Settings cannot open with the gamepad before the ride');
      tap(1);
      check(g.mode === 'cover' && document.activeElement.id === 'coverSettings', 'The gamepad does not return to the start screen');
      $('#go').focus();
      tap(0);
      check(g.mode === 'ride', 'A does not start the ride from the cover');
      set(7, .6); frame(14); set(7, 0); frame();
      check(g.me.v > 0, 'Analog throttle does not move the scooter');
      const yaw = g.me.yaw;
      gamepad.axes[0] = .8; set(7, .7); frame(7); gamepad.axes[0] = 0; set(7, 0);
      check(Math.abs(g.me.yaw - yaw) > .01, 'Left stick does not steer');
      tap(9);
      check(g.mode === 'menu', 'Menu does not pause');
      set(13, 1); frame(4);
      check(document.activeElement.id === 'toMap', 'Held D-pad repeats too soon');
      frame(4); set(13, 0); frame();
      check(document.activeElement.dataset.to === 'modes', 'Held D-pad does not repeat');
      tap(13); tap(0);
      check(document.activeElement.id === 'travel', 'Selecting Ride does not focus Travel by');
      tap(15);
      check(g.me.travel === 'foot', 'D-pad does not change travel mode');
      tap(1); tap(1);
      check(g.mode === 'ride', 'B does not return to the game');
      tap(9);
      tap(12); tap(12); tap(12); // Wrap from Resume past About and Debug to Gamepad.
      tap(0);
      check(document.activeElement.id === 'padDead', 'Gamepad settings are not reachable');
      tap(15);
      check($('#padDeadValue').textContent === '15%', 'D-pad does not adjust the stick dead zone');
      tap(13); tap(13); tap(13); tap(13); // Assigned button
      tap(15); // swap A (hop) and B (bell)
      check($('#padBindings').textContent.includes('B / CircleHop / swing / sit'), 'A ride binding could not be swapped');
      tap(13); tap(0); // Restore defaults
      check($('#padDeadValue').textContent === '14%', 'Gamepad defaults were not restored');
      tap(9);
      tap(8);
      check(g.mode === 'map' && !$('#padReticle').hidden, 'Controller map and crosshair do not open');
      tap(0);
      check(!$('#padKeys').hidden, 'Map search keyboard does not open');
      tap(0); tap(15); tap(0);
      check($('#mapSearch').value === 'AB', 'Map keyboard does not enter letters');
      tap(1); tap(2);
      check(!$('#mapPick').hidden && document.activeElement.id === 'mapPin', 'Crosshair does not select a location');
      tap(0);
      check(!!g.big.on && $('#mapPin').textContent === 'Clear pin', 'A does not place the waypoint');
      tap(1);
      check(g.mode === 'ride', 'B does not return from the map');
      set(7, 1); frame(7);
      gamepad.connected = false; frame();
      check(!document.body.classList.contains('gamepad'), 'Disconnected gamepad still owns the controls');
      const speed = g.me.v;
      frame(6);
      check(g.me.v < speed, 'Throttle remains held after disconnecting');
      set(7, 0); gamepad.connected = true; frame();
      check($('#padStatus').textContent === 'Gamepad connected', 'Reconnect status is missing');
      g.me.v = 0; g.cam3 = 0; g.snapCam(); frame();
    } finally {
      g.renderer.render = draw;
      if (g.post) g.post.draw = post;
    }
    return issues;
  });

  await checkMouse(page, issues);
  return issues;
}

async function checkMouse(page, issues) {
  // Real pointer events expose capture and context-menu behavior that synthetic events miss.
  const camera = () => page.evaluate(() => {
    const g = window.__game;
    g.snapCam();
    return g.cam.quaternion.toArray();
  });
  const drift = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
  const before = await camera();
  await page.mouse.move(420, 420);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(500, 450);
  await page.mouse.up({ button: 'right' });
  await page.mouse.move(550, 470);
  await page.evaluate(() => window.mouseCheckFrame());
  if (drift(before, await camera()) > .03) issues.push('Right-click changes the camera');
  await page.mouse.move(420, 420);
  await page.mouse.down();
  await page.mouse.move(480, 440);
  await page.mouse.up();
  await page.evaluate(() => window.mouseCheckFrame());
  const after = await camera();
  if (drift(before, after) < .05) issues.push('Primary mouse drag no longer looks around');
  await page.mouse.move(560, 450);
  await page.evaluate(() => window.mouseCheckFrame());
  if (drift(after, await camera()) > .03) issues.push('Mouse look continues after release');

  await page.keyboard.down('d');
  await page.mouse.click(440, 430, { button: 'right' });
  const stuck = await page.evaluate(() => !!window.__game.key.KeyD);
  await page.keyboard.up('d');
  if (stuck) issues.push('Right-click leaves a steering key held');
}
