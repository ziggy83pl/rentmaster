// Pobiera oferty nieruchomości z MajsterGiełda.pl do oferty-majstergielda.js
// Uruchomienie: node importuj-majstergielda.mjs
import fs from 'node:fs';

const BASE = 'https://majstergielda.pl/';
const CITIES = [
    { id: 'lomza', name: 'Łomża', path: 'podlaskie/lomza' },
    { id: 'ostroleka', name: 'Ostrołęka', path: 'mazowieckie/ostroleka' }
];
const CATEGORIES = ['nieruchomosci', 'dzialki-budowlane'];
// Ogłoszenia w złej kategorii: pomoc prawna, kontener budowlany
const SKIP = new Set(['10411', '11061']);
// Usługi i ogłoszenia typu „kupię” trafiające do kategorii nieruchomości
const NOT_OFFER = /^\s*(kupi|skup|szuka|poszuk|zamieni)|odszkodowa|kancelari|kredyt|pomoc prawn|geodet|sprzątani|przeprowadzk/i;

const dir = new URL('./', import.meta.url);
const ownData = fs.readFileSync(new URL('data.js', dir), 'utf8');

// Treść pochodzi od użytkowników portalu, a strona wstawia ją przez innerHTML
const esc = s => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

async function get(url) {
    const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
    if (res.status === 404 || res.status === 410) return null;
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    return res.text();
}

async function listingUrls(path) {
    const found = new Map();
    for (let page = 1; page <= 20; page++) {
        const html = await get(`${BASE}${path}?page=${page}`);
        if (!html) break;
        const before = found.size;
        for (const [url, id] of html.matchAll(/https:\/\/majstergielda\.pl\/(\d+),[\w-]+/g)) found.set(id, url);
        if (found.size === before) break;
    }
    return found;
}

function detectType(title, category) {
    if (/działk|plac\b/i.test(title) || /działk/i.test(category)) return 'plot';
    if (/garaż|postojowe|parking/i.test(title)) return 'garage';
    if (/magazyn|storage/i.test(title)) return 'storage';
    if (/mieszkani|apartament|kawalerk|pokój/i.test(title) || /mieszkania/i.test(category)) return 'apartment';
    if (/\bdom\b|segment/i.test(title) || /domy/i.test(category)) return 'house';
    if (/lokal|działalność|biuro|\bhala\b/i.test(title) || /lokale/i.test(category)) return 'commercial';
    return 'other';
}

function parse(html, id, url, city) {
    const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));
    const offer = ld.find(x => x.offers);
    const crumbs = ld.find(x => x['@type'] === 'BreadcrumbList')?.itemListElement.map(x => x.name) ?? [];
    // Na listach bywają ogłoszenia promowane z innych miast
    if (!offer || crumbs.at(-2) !== city.name) return null;
    if (offer.offers.availability && !offer.offers.availability.endsWith('InStock')) return null;

    const title = offer.name.trim();
    if (NOT_OFFER.test(title)) return null;
    const category = crumbs.slice(1, -2).join(' ');
    let text = offer.description
        .replace(/(?:tel\.?\s*)?(?<!\d)(?:\+?48[\s-]?)?\d{3}[\s-]?\d{3}[\s-]?\d{3}(?!\d)/gi, '')
        .replace(/\?{2,}/g, '')
        .replace(/\s+/g, ' ')
        .trim();
    if (!/[.!?]$/.test(text)) text += '…';

    const type = detectType(title, category);
    const deal = /wynajem/i.test(category) && !/sprzedam|na sprzedaż/i.test(`${title} ${text}`) ? 'rent' : 'sale';
    const price = Number(offer.offers.price);
    const unit = deal === 'rent' ? '/mc' : type === 'plot' && price < 1000 ? '/m²' : '';
    const areaRe = /(?<!działk\S*\s+)(?<!\d[.,]?)(\d+(?:[.,]\d+)?)\s?m(?:2|²)/i;
    const textAreaRe = type === 'plot' ? /powierzchni\S*\s+(\d+(?:[.,]\d+)?)\s?m(?:2|²)/i : areaRe;
    const area = (title.match(areaRe) ?? text.match(textAreaRe))?.[1];
    const gallery = [offer.image ?? []].flat()
        .filter(src => /^https:\/\/majstergielda\.pl\/upload\/photos\/[\w./-]+$/.test(src));

    return {
        id: `mg-${id}`,
        enabled: true,
        city: city.id,
        type,
        deal,
        title: esc(title),
        badge: city.name,
        sourceUrl: url,
        mainImage: gallery[0] ?? '',
        gallery,
        params: area ? [{ icon: 'fa-expand', text: `${area.replace('.', ',')} m²` }] : [],
        price: price > 0 ? { value: price, unit } : null,
        description: esc(text)
    };
}

const listings = [];
for (const city of CITIES) {
    const urls = new Map();
    for (const category of CATEGORIES) {
        for (const [id, url] of await listingUrls(`${category}/${city.path}`)) urls.set(id, url);
    }
    if (!urls.size) throw new Error(`Brak ofert: ${city.name} – plik nie został zmieniony`);

    // Tylko ogłoszenia dodane z konta, bez pobranych przez portal z innych serwisów
    const answer = JSON.parse(await get(`${BASE}api/v1/rentmaster/account-ads?ids=${[...urls.keys()].join(',')}`));
    const fromAccounts = new Set(answer.data.map(String));

    let count = 0;
    for (const [id, url] of urls) {
        if (!fromAccounts.has(id)) continue;
        // Oferty wpisane ręcznie w data.js mają pierwszeństwo
        if (SKIP.has(id) || ownData.includes(`${BASE}${id},`)) continue;
        const html = await get(url);
        if (!html) continue;
        try {
            const listing = parse(html, id, url, city);
            if (listing) { listings.push(listing); count++; }
        } catch (err) {
            console.warn(`Pominięto ${url}: ${err.message}`);
        }
    }
    console.log(`${city.name}: ${count}`);
}

listings.sort((a, b) => a.deal.localeCompare(b.deal) || b.id.localeCompare(a.id, 'pl', { numeric: true }));
fs.writeFileSync(new URL('oferty-majstergielda.js', dir),
    `// Plik generowany przez importuj-majstergielda.mjs – nie edytuj ręcznie\nconst majstergieldaListings = ${JSON.stringify(listings, null, 4)};\n`);

// Kopia zmian z panelu MajsterGiełdy na wypadek, gdyby portal nie odpowiadał
try {
    const changes = JSON.parse(await get(`${BASE}api/v1/rentmaster`)).data;
    fs.writeFileSync(new URL('zmiany-admina.js', dir),
        `// Plik generowany przez importuj-majstergielda.mjs – nie edytuj ręcznie\nconst zmianyAdmina = ${JSON.stringify(changes, null, 4)};\n`);
} catch (err) {
    console.warn(`Zmiany z panelu pominięte: ${err.message}`);
}
