/* The published page. What each entry is for is written in the other city's site.js. Pages to read, for people and search engines, are
   in public/: about.html (English), it.html, es.html, ca.html, and the sitemap.xml and robots.txt that list them. */
const url = 'https://simroma.com/', title = 'SimRoma: explore Rome in 3D in your browser';
const description = 'Explore the real Rome in 3D, free in your browser: from the Colosseum and St Peter’s to the sea at Ostia, on foot, by bike, scooter, car or metro.';
/** See https://schema.org/VideoGame. Google wants a second type beside VideoGame. */
const structured = { '@context': 'https://schema.org', '@graph': [
  { '@type': 'WebSite', '@id': url + '#site', url, name: 'SimRoma', alternateName: ['Sim Roma', 'simroma.com'], inLanguage: 'en' },
  { '@type': ['VideoGame', 'WebApplication'], '@id': url + '#game', url, name: 'SimRoma', description, image: url + 'social.jpg', inLanguage: 'en', isPartOf: { '@id': url + '#site' },
    applicationCategory: 'GameApplication', operatingSystem: 'Any', browserRequirements: 'Requires JavaScript and WebGL 2', gamePlatform: 'Web browser', playMode: 'https://schema.org/SinglePlayer',
    genre: ['Exploration', 'Driving', 'Simulation'], isAccessibleForFree: true, offers: { '@type': 'Offer', price: 0, priceCurrency: 'EUR' },
    about: { '@type': 'City', name: 'Rome', alternateName: 'Roma', sameAs: 'https://www.wikidata.org/wiki/Q220' } },
] };
export default {
  url,
  worker: 'simroma',
  /** The Cloudflare account it is in: publishing to any other fails. */
  account: '3e956f73c2ce2c6bad7638a31ab76d99',
  domains: ['simroma.com', 'www.simroma.com'],
  title,
  description,
  headline: 'SimRoma: ride through Rome in your browser',
  summary: 'A free 3D game of the real Rome, built from open data: ride from the Colosseum and St Peter’s to the Appian Way and the sea at Ostia, on foot, by bike, scooter, car or metro.',
  picture: 'The bridge with its statues and Castel Sant’Angelo from the seat of a scooter, as seen in the game',
  structured: `<script type="application/ld+json">${JSON.stringify(structured)}</script>
`,
  reading: `<div class="row" id="reading"><b>What is in the game</b><p>Places, guided tours and ways to get around, to read: <a href="/about">in English</a>, <a href="/it" hreflang="it" lang="it">in italiano</a>, <a href="/es" hreflang="es" lang="es">en español</a> or <a href="/ca" hreflang="ca" lang="ca">en català</a>.</p></div>
`,
  mapCredit: '© Regione Lazio, OpenStreetMap contributors, Overture Maps Foundation',
  dialogue: 'Italian',
  speech: { language: 'it', voice: 'Xb7hH8MSUJpSbSDYk0k2', model: 'eleven_flash_v2_5', pause: ':' },
  radioCredits: `<li>Radio: live streams of Radio Onda Rossa, Radio Città Aperta, Radio Sonar and Vatican Radio, played straight from the stations.</li>
`,
  independent: 'Independent prototype with no affiliation to vehicle makers, broadcasters, Roma Capitale, ATAC, Regione Lazio or the Holy See.',
  original: `<div class="row" id="original"><b>Original game</b><p>SimRoma is built on SimBarna, the original game set in Barcelona, and runs on its code, written by theletterf. Play the original at <a href="https://simbarna.com/" target="_blank" rel="noopener">simbarna.com</a>.</p></div>
`,
  reports: '/report',
  counter: '',
};
