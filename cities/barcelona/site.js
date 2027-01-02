/* The published page: its address, what search engines and shared links say, and who is thanked. Only the build reads this; the game
   itself reads facts.js. Every city has an address of its own, and no page may name another city's: tools/city.mjs checks that. */
export default {
  url: 'https://simbarna.com/',
  /** Must match the name of the Worker in the Cloudflare dashboard. A city without one cannot be published. */
  worker: 'bike-through-barcelona',
  /** Domains of its own that Cloudflare points at the Worker, in the same account. Without any it is reached at workers.dev. */
  domains: ['simbarna.com'],
  /** Stay reachable at workers.dev too, where the game was first: old links and what players saved there keep working. */
  workersDev: true,
  /** What the browser's tab and search results show as the title. */
  title: 'SimBarna: explore Barcelona in 3D in your browser',
  description: 'Explore Barcelona in 3D in your browser. Ride the metro, deliver parcels by bike, or glide over the rooftops from Collserola to the sea.',
  headline: 'SimBarna | Explore Barcelona in your browser',
  summary: 'Take the metro to your old neighbourhood, race a parcel across the Eixample, or follow a guided tour through a 3D Barcelona built from open data.',
  picture: 'A rider on a mint green scooter at a street corner in front of the Sagrada Família, as seen in the game',
  /** For search engines: other names of the game, and the place it is set in. */
  aliases: ['Sim Barna', 'simbarna.com'],
  place: { name: 'Barcelona', sameAs: 'https://www.wikidata.org/wiki/Q1492' },
  mapCredit: '© Ajuntament de Barcelona, OpenStreetMap contributors, Overture Maps Foundation',
  /** The language people in the street speak, for the thanks to ElevenLabs. */
  dialogue: 'Catalan',
  /** How tools/assets/metro_voice.mjs records the announcements: the language, and the voice and the model at ElevenLabs, and the mark that makes it pause after "next stop". */
  speech: { language: 'ca', voice: '', model: 'eleven_v3', pause: '…' },
  /** Thanks for the city's own data are in credits.html. These two belong to sections that all cities share. */
  radioCredits: `<li>Radio: live streams of 3Cat and RNE, played straight from the broadcasters. HLS playback with hls.js (Apache 2.0).</li>
`,
  independent: 'Independent project with no affiliation to vehicle makers, broadcasters, Bicing, the City of Barcelona or the Basilica.',
  /** For a city made from another's game: a row on the About page that says so. The one place where a page may name another city. */
  original: '',
  /** Where the game sends word when it breaks: '/report' to have this city's Worker take it (worker/report.js), or empty for no reports. */
  reports: '/report',
  /** Counts visits. Each city needs its own, or none: leave it empty. */
  counter: `<script data-goatcounter="https://simbarna.goatcounter.com/count"
        async src="//gc.zgo.at/count.js"></script>
`,
};
