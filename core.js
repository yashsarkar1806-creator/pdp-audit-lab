/* PDP Audit Lab core: pure JS, runs in browser and Node. No dependencies. */
(function (root) {
  'use strict';
  const strip = (h) => h.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  const all = (re, s) => Array.from(s.matchAll(re));
  const attr = (tag, name) => { const m = tag.match(new RegExp('\\b' + name + '\\s*=\\s*("([^"]*)"|\'([^\']*)\')', 'i')); return m ? (m[2] !== undefined ? m[2] : m[3]) : null; };
  const CUR = '(?:₹|Rs\\.?|INR|A\\$|AUD|US\\$|\\$|€|£)';
  const PRICE_RE = new RegExp(CUR + '\\s?\\d[\\d,]*(?:\\.\\d{1,2})?', 'g');

  function parse(html) {
    html = String(html || '');
    const text = strip(html);
    const head = (html.match(/<head[\s\S]*?<\/head>/i) || [''])[0];
    const title = ((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '').trim();
    const metas = all(/<meta\b[^>]*>/gi, html).map((m) => m[0]);
    const meta = (n) => { const t = metas.find((x) => (attr(x, 'name') || attr(x, 'property') || '').toLowerCase() === n); return t ? attr(t, 'content') : null; };
    const h1s = all(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi, html).map((m) => strip(m[1]));
    const h2s = all(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi, html).map((m) => strip(m[1]));
    const imgs = all(/<img\b[^>]*>/gi, html).map((m) => m[0]);
    const buttons = all(/<(button|a)\b([^>]*)>([\s\S]*?)<\/\1>/gi, html).map((m) => ({ tag: m[1], attrs: m[2], text: strip(m[3]) })).filter((b) => b.tag === 'button' || /class\s*=\s*"[^"]*(btn|button|cta)/i.test(b.attrs));
    const ld = all(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi, html).map((m) => { try { return JSON.parse(m[1]); } catch (e) { return { __invalid: true }; } });
    const flat = []; const walk = (o) => { if (!o || typeof o !== 'object') return; if (Array.isArray(o)) return o.forEach(walk); flat.push(o); Object.values(o).forEach(walk); }; ld.forEach(walk);
    const scriptsInHead = all(/<script\b[^>]*>/gi, head).filter((m) => !/async|defer|type\s*=\s*"?(application\/ld\+json|module)/i.test(m[0])).length;
    return { html, text, head, title, desc: meta('description'), og: !!meta('og:title') && !!meta('og:image'), viewport: !!meta('viewport'),
      canonical: /<link[^>]*rel\s*=\s*["']canonical["']/i.test(html), h1s, h2s, imgs, buttons, ld: flat, ldInvalid: ld.some((x) => x.__invalid),
      prices: text.match(PRICE_RE) || [], strike: /<(s|del|strike)\b|compare-at|was-price|mrp/i.test(html), liCount: all(/<li\b/gi, html).length,
      words: (text.match(/\S+/g) || []).length, scriptsInHead, video: /<video\b|youtube\.com\/embed|vimeo\.com/i.test(html) };
  }
  const has = (re, p) => re.test(p.text);

  // Each check: id, category, weight, impact(1-5) effort(1-5), run(p) -> {pass:boolean|number 0..1, detail}
  const CHECKS = [
    { id: 'h1', cat: 'Value proposition', w: 6, impact: 5, effort: 1, name: 'One clear H1 (20-90 chars)', fix: 'Use exactly one H1 that states the product and its main benefit in 20-90 characters.', run: (p) => ({ s: p.h1s.length === 1 && p.h1s[0].length >= 20 && p.h1s[0].length <= 90 ? 1 : p.h1s.length >= 1 ? 0.4 : 0, detail: p.h1s.length + ' H1; first: "' + (p.h1s[0] || '') + '"' }) },
    { id: 'title', cat: 'Value proposition', w: 4, impact: 3, effort: 1, name: 'Title tag 30-65 chars', fix: 'Rewrite the title tag to 30-65 characters with product, key benefit and brand.', run: (p) => ({ s: p.title.length >= 30 && p.title.length <= 65 ? 1 : p.title.length ? 0.5 : 0, detail: p.title.length + ' chars' }) },
    { id: 'benefits', cat: 'Value proposition', w: 6, impact: 4, effort: 2, name: 'Benefit bullets (3+ list items)', fix: 'Add 3-6 scannable benefit bullets above the fold, each starting with the outcome for the buyer.', run: (p) => ({ s: Math.min(1, p.liCount / 3), detail: p.liCount + ' list items' }) },
    { id: 'price', cat: 'Price clarity', w: 8, impact: 5, effort: 1, name: 'Price visible in plain text', fix: 'Show the price as visible text next to the buy button, with currency symbol and tax note.', run: (p) => ({ s: p.prices.length ? 1 : 0, detail: p.prices.length ? 'found ' + p.prices.slice(0, 3).join(', ') : 'no price found' }) },
    { id: 'anchor', cat: 'Price clarity', w: 4, impact: 3, effort: 1, name: 'Compare-at / MRP anchor', fix: 'Show a crossed-out MRP or compare-at price only if it is a genuine, recently charged price.', run: (p) => ({ s: p.strike ? 1 : 0, detail: p.strike ? 'anchor markup found' : 'no anchor' }) },
    { id: 'payopts', cat: 'Price clarity', w: 4, impact: 3, effort: 2, name: 'Payment options (EMI / UPI / COD / BNPL)', fix: 'List payment options near price (UPI, cards, COD or EMI in India; Afterpay, Zip or PayPal in Australia).', run: (p) => ({ s: has(/\b(emi|upi|cod|cash on delivery|afterpay|klarna|zip ?pay|paypal|pay later|buy now,? pay later)\b/i, p) ? 1 : 0, detail: '' }) },
    { id: 'cta', cat: 'Call to action', w: 8, impact: 5, effort: 1, name: 'Primary CTA with action wording', fix: 'Use a single high-contrast button labelled "Add to cart" or "Buy now", not "Submit" or "Click here".', run: (p) => { const c = p.buttons.filter((b) => /add to (cart|bag|basket)|buy( it)? now|order now|checkout/i.test(b.text)); return { s: c.length ? 1 : p.buttons.length ? 0.3 : 0, detail: c.length + ' action CTA(s) of ' + p.buttons.length + ' buttons' }; } },
    { id: 'ctasticky', cat: 'Call to action', w: 3, impact: 2, effort: 2, name: 'Sticky or repeated CTA for mobile', fix: 'Add a sticky add-to-cart bar on mobile, or repeat the CTA after the long description.', run: (p) => { const n = p.buttons.filter((b) => /add to (cart|bag|basket)|buy( it)? now/i.test(b.text)).length; return { s: /sticky|position\s*:\s*fixed/i.test(p.html) || n >= 2 ? 1 : 0, detail: n + ' CTA repeats' }; } },
    { id: 'reviews', cat: 'Trust & proof', w: 8, impact: 5, effort: 3, name: 'Ratings and review count visible', fix: 'Show average rating and review count near the title; link to full reviews.', run: (p) => ({ s: has(/\b\d(\.\d)?\s*(\/\s*5|out of 5|stars?|★)|\b\d[\d,]*\s+(verified\s+)?reviews?\b|★/i, p) ? 1 : 0, detail: '' }) },
    { id: 'returns', cat: 'Trust & proof', w: 6, impact: 4, effort: 1, name: 'Returns / guarantee stated', fix: 'State the return window or money-back guarantee next to the buy button.', run: (p) => ({ s: has(/\b(returns?|refund|money[- ]back|guarantee|exchange)\b/i, p) ? 1 : 0, detail: '' }) },
    { id: 'shipping', cat: 'Trust & proof', w: 6, impact: 4, effort: 1, name: 'Shipping cost and speed stated', fix: 'Say delivery time and shipping cost (or free-shipping threshold) before checkout; add a pincode or postcode checker.', run: (p) => ({ s: has(/\b(free (shipping|delivery)|ships? (in|within)|delivery (in|by|within)|dispatch|pincode|postcode|delivered)\b/i, p) ? 1 : 0, detail: '' }) },
    { id: 'security', cat: 'Trust & proof', w: 3, impact: 2, effort: 1, name: 'Security or authenticity signals', fix: 'Add secure-payment, authentic-product or certification cues (FSSAI, BIS, TGA etc. where applicable).', run: (p) => ({ s: has(/\b(secure|authentic|certified|fssai|bis|tga|dermatologist|lab[- ]tested|ssl)\b/i, p) ? 1 : 0, detail: '' }) },
    { id: 'imgcount', cat: 'Media', w: 5, impact: 4, effort: 3, name: 'At least 4 product images', fix: 'Show 4+ images: hero, in-use, scale, detail, pack-back.', run: (p) => ({ s: Math.min(1, p.imgs.length / 4), detail: p.imgs.length + ' images' }) },
    { id: 'alt', cat: 'Media', w: 4, impact: 3, effort: 1, name: 'Image alt text coverage 90%+', fix: 'Write descriptive alt text for every product image (what it shows, not keywords).', run: (p) => { const n = p.imgs.length; const ok = p.imgs.filter((i) => (attr(i, 'alt') || '').trim().length > 3).length; return { s: n ? Math.min(1, (ok / n) / 0.9) : 0, detail: ok + '/' + n + ' with alt' }; } },
    { id: 'video', cat: 'Media', w: 3, impact: 3, effort: 4, name: 'Video present', fix: 'Add a 20-40 second demo or unboxing video.', run: (p) => ({ s: p.video ? 1 : 0, detail: '' }) },
    { id: 'jsonld', cat: 'Search & sharing', w: 6, impact: 4, effort: 2, name: 'Product JSON-LD with offer', fix: 'Add valid Product JSON-LD with name, image, offers (price, priceCurrency, availability).', run: (p) => { const pr = p.ld.find((o) => /Product/.test([].concat(o['@type'] || []).join(','))); const off = pr && pr.offers; return { s: p.ldInvalid ? 0.2 : pr ? (off ? 1 : 0.5) : 0, detail: p.ldInvalid ? 'invalid JSON-LD' : pr ? 'Product found' + (off ? ' with offer' : ', no offer') : 'none' }; } },
    { id: 'ratingld', cat: 'Search & sharing', w: 3, impact: 3, effort: 2, name: 'aggregateRating in schema', fix: 'Add aggregateRating from real reviews only, matching the visible rating.', run: (p) => ({ s: p.ld.some((o) => o.aggregateRating || o['@type'] === 'AggregateRating') ? 1 : 0, detail: '' }) },
    { id: 'meta', cat: 'Search & sharing', w: 3, impact: 2, effort: 1, name: 'Meta description 70-160 chars', fix: 'Write a 70-160 char meta description with benefit and price or offer.', run: (p) => { const l = (p.desc || '').length; return { s: l >= 70 && l <= 160 ? 1 : l ? 0.5 : 0, detail: l + ' chars' }; } },
    { id: 'og', cat: 'Search & sharing', w: 2, impact: 2, effort: 1, name: 'Open Graph title + image, canonical', fix: 'Add og:title, og:image and a canonical link.', run: (p) => ({ s: (p.og ? 0.6 : 0) + (p.canonical ? 0.4 : 0), detail: '' }) },
    { id: 'viewport', cat: 'Speed & mobile', w: 4, impact: 4, effort: 1, name: 'Mobile viewport tag', fix: 'Add <meta name="viewport" content="width=device-width, initial-scale=1">.', run: (p) => ({ s: p.viewport ? 1 : 0, detail: '' }) },
    { id: 'dims', cat: 'Speed & mobile', w: 3, impact: 3, effort: 1, name: 'Image width/height set (prevents layout shift)', fix: 'Set width and height on every img to cut layout shift (CLS).', run: (p) => { const n = p.imgs.length; const ok = p.imgs.filter((i) => attr(i, 'width') && attr(i, 'height')).length; return { s: n ? ok / n : 0, detail: ok + '/' + n }; } },
    { id: 'lazy', cat: 'Speed & mobile', w: 2, impact: 2, effort: 1, name: 'Below-fold images lazy-loaded', fix: 'Add loading="lazy" to images after the first two.', run: (p) => { const rest = p.imgs.slice(2); return { s: rest.length ? rest.filter((i) => /loading\s*=\s*"?lazy/i.test(i)).length / rest.length : 1, detail: '' }; } },
    { id: 'blocking', cat: 'Speed & mobile', w: 3, impact: 3, effort: 2, name: 'No render-blocking scripts in head', fix: 'Add defer or async to head scripts.', run: (p) => ({ s: p.scriptsInHead === 0 ? 1 : p.scriptsInHead === 1 ? 0.5 : 0, detail: p.scriptsInHead + ' blocking' }) },
    { id: 'faq', cat: 'Content depth', w: 4, impact: 3, effort: 2, name: 'FAQ or objection handling', fix: 'Add 4-6 FAQs answering the top pre-purchase objections (size, ingredients, delivery, returns).', run: (p) => ({ s: has(/\b(faq|frequently asked|questions)\b/i, p) || p.h2s.some((h) => /\?/.test(h)) ? 1 : 0, detail: '' }) },
    { id: 'words', cat: 'Content depth', w: 3, impact: 2, effort: 3, name: '150+ words of useful copy', fix: 'Add 150-400 words covering what it is, who it is for, how to use it, what is inside.', run: (p) => ({ s: Math.min(1, p.words / 150), detail: p.words + ' words' }) },
    { id: 'specs', cat: 'Content depth', w: 3, impact: 2, effort: 2, name: 'Specs / ingredients / size info', fix: 'Add a specs table: size, weight, ingredients or materials, usage.', run: (p) => ({ s: has(/\b(ingredients?|materials?|dimensions?|size|weight|specifications?|how to use|\d+\s?(ml|g|kg|cm|mm|oz))\b/i, p) ? 1 : 0, detail: '' }) }
  ];

  function audit(html) {
    const p = parse(html);
    const results = CHECKS.map((c) => { const r = c.run(p); const s = Math.max(0, Math.min(1, r.s)); return { id: c.id, cat: c.cat, name: c.name, weight: c.w, score: s, status: s >= 0.9 ? 'pass' : s > 0 ? 'partial' : 'fail', detail: r.detail, fix: c.fix, impact: c.impact, effort: c.effort }; });
    const total = results.reduce((a, r) => a + r.weight, 0);
    const score = Math.round(100 * results.reduce((a, r) => a + r.weight * r.score, 0) / total);
    const cats = {}; results.forEach((r) => { const c = cats[r.cat] || (cats[r.cat] = { w: 0, s: 0 }); c.w += r.weight; c.s += r.weight * r.score; });
    const categories = Object.keys(cats).map((k) => ({ category: k, score: Math.round(100 * cats[k].s / cats[k].w) })).sort((a, b) => a.score - b.score);
    const fixes = results.filter((r) => r.score < 0.9).map((r) => ({ id: r.id, name: r.name, fix: r.fix, gain: +(r.weight * (1 - r.score) / total * 100).toFixed(1), effort: r.effort, priority: +((r.weight * (1 - r.score) / total * 100) * r.impact / r.effort).toFixed(2) })).sort((a, b) => b.priority - a.priority);
    return { score, grade: score >= 85 ? 'A' : score >= 70 ? 'B' : score >= 55 ? 'C' : score >= 40 ? 'D' : 'F', categories, results, fixes };
  }

  // Illustrative revenue upside. Assumptions are explicit inputs; not a prediction.
  // Each point of audit score is assumed to be worth liftPerPoint % of conversion (relative), capped.
  function upside(a, o) {
    o = Object.assign({ visits: 20000, cr: 1.8, aov: 1499, liftPerPoint: 0.6, cap: 35, quickWinEffort: 2 }, o || {});
    const quick = a.fixes.filter((f) => f.effort <= o.quickWinEffort);
    const pts = (list) => list.reduce((s, f) => s + f.gain, 0);
    const rel = (pts_) => Math.min(o.cap, pts_ * o.liftPerPoint) / 100;
    const base = o.visits * o.cr / 100 * o.aov;
    const mk = (list) => { const r = rel(pts(list)); return { points: +pts(list).toFixed(1), relLiftPct: +(r * 100).toFixed(1), extraOrders: Math.round(o.visits * o.cr / 100 * r), extraRevenue: Math.round(base * r) }; };
    return { baseRevenue: Math.round(base), quickWins: mk(quick), allFixes: mk(a.fixes), assumptions: o };
  }

  function toMarkdown(name, a, u) {
    const L = ['# PDP audit: ' + name, '', '**Score:** ' + a.score + '/100 (grade ' + a.grade + ')', '', '## Category scores', ''];
    a.categories.forEach((c) => L.push('- ' + c.category + ': ' + c.score));
    L.push('', '## Ranked fixes (priority = score gain x impact / effort)', '');
    a.fixes.slice(0, 10).forEach((f, i) => L.push((i + 1) + '. **' + f.name + '** (+' + f.gain + ' pts, effort ' + f.effort + '/5): ' + f.fix));
    if (u) L.push('', '## Illustrative upside (assumptions, not a forecast)', '', 'Quick wins: ~' + u.quickWins.relLiftPct + '% relative conversion lift, about ' + u.quickWins.extraOrders + ' extra orders per period.', 'All fixes: ~' + u.allFixes.relLiftPct + '% (cap ' + u.assumptions.cap + '%).');
    return L.join('\n');
  }
  const api = { parse, audit, upside, toMarkdown, CHECKS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PDP = api;
})(typeof self !== 'undefined' ? self : this);
