import { powered } from '../shared/aircraft.js';
import { PHONE } from '../shared/util.js';

const RIDE = PHONE
  ? ['Hold and slide a thumb to ride and steer', 'Flick up with a second thumb to hop', 'Tap the little map to open the big one']
  : ['W for the throttle, A and D to steer, S to brake', 'Shift for full power, Space to hop', 'X for a wheelie, C to skid, B for the horn', 'V changes the view, M opens the map'];
const SWING = PHONE
  ? ['Hold a thumb to walk, slide it up to run', 'Walls work the same: just keep going up', 'Hold Swing with the other thumb, let go to fly', 'Zip pulls you up to a roof', 'Push gives you a shove in mid-air']
  : ['W to walk, Shift to run, up walls too', 'Walk over a roof edge to climb down', 'Hold Space to swing, let go to fly', 'Keep holding and the next line comes by itself', 'E pulls you to a roof, Shift hauls the line in', 'F pushes you on in mid-air'];

const GIANT = PHONE
  ? ['Hold a thumb to walk, slide it up to run', 'Tap with a second thumb to roar', 'You step over cars. Houses stop you, bridges make you duck']
  : ['W to walk, Shift to run, A and D to turn', 'B to roar', 'V to look through its eyes', 'You step over cars. Houses stop you, bridges make you duck'];

/** Says how to play with what one plays with: hands, a gamepad or a glider. `launches()` tells whether the city has places to launch from. */
export function makeHints({ trip, me, pad, say, launches }) {
  const swings = () => me.travel === 'aranya', fitting = () => swings() ? SWING : me.travel === 'lizard' ? GIANT : RIDE;
  function flight() {
    const launch = pad.on ? pad.buttonName('hop') : PHONE ? 'Launch' : 'Space';
    say('Hang glider', launch + ' to launch from a roof or steep slope' + (launches() ? ' · Search “launch” on the map' : ''));
  }
  function drone() {
    say(me.travel === 'vortex' ? 'Vortex X1 · Shift boosts' : 'Camera drone', pad.on ? 'Left stick to fly · ' + pad.buttonName('hop') + ' up, ' + pad.buttonName('skid') + ' down'
      : PHONE ? 'Slide a thumb to fly · ▲ and ▼ for height' : 'W A S D to fly · Space up, C down · V for its camera');
  }
  function gamepad() {
    say(swings() ? 'Hold ' + pad.buttonName('hop') + ' to swing' : 'RT / R2 to move · Left stick to steer',
      pad.buttonName('map') + ' opens the map · ' + pad.buttonName('menu') + ' pauses');
  }
  let told = 0; // the lines still to come are dropped when this moves on
  /** One line after the other, as long as they still fit what one does. */
  function lines() {
    const list = fitting(), turn = ++told;
    const fits = () => turn === told && trip.mode === 'ride' && !trip.bare && !pad.on && me.travel !== 'glider' && !me.roof && fitting() === list;
    list.forEach((line, i) => setTimeout(() => { if (fits()) say(line); }, 700 + i * 4200));
  }
  return {
    /** No more lines: one has changed to another vehicle and knows one's way. */
    hush() { told++; },
    ride() {
      if (me.travel === 'glider') flight();
      else if (powered(me.travel)) drone();
      else if (pad.on) gamepad();
      else lines();
    }
  };
}
