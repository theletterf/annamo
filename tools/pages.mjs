// What a city tells people and search engines outside the game: pages to read beside it, the sitemap, and facts as JSON-LD.
// The words are data, in cities/<city>/pages.json, one entry for each language; the pages of all cities are built here.
import {REPO} from '../src/shared/repo.js';

const LOCALE={en:'en_US',it:'it_IT',es:'es_ES',ca:'ca_ES'}, HERE={en:'In English',it:'In italiano',es:'En español',ca:'En català'};
const STYLE='body{margin:0;background:#f6efe6;color:#241c17;font:18px/1.6 system-ui,sans-serif}main{max-width:44rem;margin:auto;padding:32px 20px 64px}img{width:100%;height:auto;border-radius:12px}h1{font-size:2.3rem;line-height:1.1;text-wrap:balance}h2{margin-top:2.2em;line-height:1.2}a{color:#a3161d}.play{display:inline-block;padding:14px 32px;border-radius:30px;background:#c41f26;color:#fff;font-weight:700;text-decoration:none}li{margin:.4em 0}';
const list=items=>`<ul>\n${items.map(t=>`<li>${t}</li>\n`).join('')}</ul>`;
const link=(lang,{path},text)=>`<a href="/${path}" hreflang="${lang}" lang="${lang}">${text}</a>`;

/** One page. The names of the tours come from tours.json in English, and from pages.json in any other language. */
function page({site,facts,tours,pages},lang) {
  const p=pages[lang], {url}=site, play=`<p><a class="play" href="/">${p.play}</a></p>`, all=Object.entries(pages);
  const told=tours.map(t=>{
    const [name,about]=lang==='en' ? [t.name,t.about] : p.tours[t.id] ?? [];
    if(!name) throw Error(`pages.json of ${facts.CITY} lacks the tour "${t.id}" in "${lang}"`);
    return `<strong>${name}</strong>. ${about}.`;
  });
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${p.title}</title>
<meta name="description" content="${p.description}">
<link rel="canonical" href="${url}${p.path}">
${all.map(([l,o])=>`<link rel="alternate" hreflang="${l}" href="${url}${o.path}">\n`).join('')}<link rel="alternate" hreflang="x-default" href="${url}${pages.en.path}">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${facts.GAME}">
<meta property="og:locale" content="${LOCALE[lang]}">
<meta property="og:title" content="${p.title}">
<meta property="og:description" content="${p.description}">
<meta property="og:url" content="${url}${p.path}">
<meta property="og:image" content="${url}social.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${p.picture}">
<meta name="twitter:card" content="summary_large_image">
<style>${STYLE}</style></head>
<body><main>
<p>${all.filter(([l])=>l!==lang).map(([l,o])=>link(l,o,HERE[l])).join(' · ')}</p>
<h1>${p.heading}</h1>
<p>${p.intro}</p>
${play}
<img src="/social.jpg" width="1200" height="630" alt="${p.picture}">
<h2>${p.headings.move}</h2>
<p>${p.move}</p>
<h2>${p.headings.tours}</h2>
<p>${p.guide}</p>
${list(told)}
<h2>${p.headings.more}</h2>
${list(p.more)}
<h2>${p.headings.need}</h2>
<p>${p.need}</p>
<h2>${p.headings.source}</h2>
<p>${p.source.replace('{{repo}}',REPO)}</p>
${play}
</main></body></html>
`;
}

/** All files to read beside the game, by name. None for a city without pages.json. */
export function reading(city) {
  const {pages,site:{url}}=city; if(!pages) return {};
  const paths=Object.values(pages).map(p=>p.path);
  return {
    ...Object.fromEntries(Object.entries(pages).map(([lang,p])=>[p.path+'.html',page(city,lang)])),
    'sitemap.xml':`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['',...paths].map(p=>`<url><loc>${url}${p}</loc></url>\n`).join('')}</urlset>\n`,
    'robots.txt':`User-agent: *\nAllow: /\n\nSitemap: ${url}sitemap.xml\n`
  };
}

/** The row on the game's About page that leads to the pages. */
export function readingRow({pages}) {
  if(!pages) return '';
  const links=Object.entries(pages).map(([lang,p])=>link(lang,p,HERE[lang].replace(/^./,c=>c.toLowerCase())));
  return `<div class="row" id="reading"><b>What is in the game</b><p>Places, guided tours and ways to get around, to read: ${links.slice(0,-1).join(', ')} or ${links.at(-1)}.</p></div>\n`;
}

/** Facts about the game for search engines, see https://schema.org/VideoGame. Google wants a second type beside VideoGame. */
export function structured({site:{url,description,aliases,place},facts:{GAME:name}}) {
  if(!place) return '';
  const facts={'@context':'https://schema.org','@graph':[
    {'@type':'WebSite','@id':url+'#site',url,name,alternateName:aliases,inLanguage:'en'},
    {'@type':['VideoGame','WebApplication'],'@id':url+'#game',url,name,description,image:url+'social.jpg',inLanguage:'en',isPartOf:{'@id':url+'#site'},
      applicationCategory:'GameApplication',operatingSystem:'Any',browserRequirements:'Requires JavaScript and WebGL 2',gamePlatform:'Web browser',playMode:'https://schema.org/SinglePlayer',
      genre:['Exploration','Driving','Simulation'],isAccessibleForFree:true,offers:{'@type':'Offer',price:0,priceCurrency:'EUR'},about:{'@type':'City',...place}}
  ]};
  return `<script type="application/ld+json">${JSON.stringify(facts)}</script>\n`;
}
