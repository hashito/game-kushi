// Which files outside /beta/ did the page load? (/ and /dot must load only β files, apart from the favicon and their own page files)
export default async ({ G, sleep, log }) => {
  await G(`(document.getElementById('start-btn').click(), 1)`); await sleep(9000);
  const urls = await G(`performance.getEntriesByType('resource').filter((e) => e.name.startsWith(location.origin)).map((e) => new URL(e.name).pathname)`);
  const own = new Set(['/', '/game.json', '/dot', '/dot/', '/dot/game.json', '/dot/manifest.webmanifest', '/dot/og-image.png', '/favicon.svg']);
  const out = [...new Set(urls)].filter((u) => !u.startsWith('/beta/') && !own.has(u));
  log('outside /beta/:', out.length, JSON.stringify(out.slice(0, 30)));
  log('beta files:', urls.filter((u) => u.startsWith('/beta/')).length);
};
