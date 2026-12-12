/*
 * AgentCartFix X-Ray - page extractor.
 *
 * Injected on demand by popup.js through chrome.scripting (activeTab), never declared as a persistent content
 * script. It defines globalThis.__agentCartFixXray, which reads the current product page and returns a plain
 * JSON-serializable report:
 *   1. every <script type="application/ld+json"> Product / ProductGroup / Offer node
 *   2. <meta property="og:price:*">, product:price:* and availability meta tags
 *   3. the Shopify /products/<handle>.js variant feed (same-origin fetch, prices in minor units)
 * and pairs each Shopify variant with its own JSON-LD Offer (variant id, then unique SKU, then unique GTIN) to
 * report exact price, stock and GTIN mismatches. Nothing is sent anywhere; the report goes back to the popup.
 */
(() => {
  'use strict';

  const IN_STOCK = new Set(['InStock', 'OnlineOnly', 'LimitedAvailability', 'PreOrder', 'BackOrder', 'PreSale']);
  const AVAILABILITY = {
    instock: 'InStock', outofstock: 'OutOfStock', preorder: 'PreOrder', backorder: 'BackOrder', soldout: 'SoldOut',
    discontinued: 'Discontinued', limitedavailability: 'LimitedAvailability', onlineonly: 'OnlineOnly',
    instoreonly: 'InStoreOnly', presale: 'PreSale', 'in stock': 'InStock', 'out of stock': 'OutOfStock',
  };
  const PRODUCT_TYPES = new Set(['Product', 'ProductGroup', 'IndividualProduct', 'ProductModel', 'Vehicle', 'Car']);
  const GTIN_KEYS = ['gtin', 'gtin14', 'gtin13', 'gtin12', 'gtin8', 'isbn'];
  const MAX_FETCH_MS = 8000;

  const text = (v) => (v === undefined || v === null ? '' : String(v).trim());
  const first = (v) => (Array.isArray(v) ? v[0] : v);
  const asList = (v) => (v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]);

  function typesOf(node) {
    return asList(node && node['@type']).map((t) => text(t).replace(/^https?:\/\/schema\.org\//, ''));
  }

  function parsePrice(value) {
    if (value === undefined || value === null || value === '') return null;
    if (typeof value === 'number') return Number.isFinite(value) ? value : null;
    let s = String(value).replace(/[^\d.,-]/g, '');
    if (!s) return null;
    if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); // 1.299,00
    else if (/^-?\d+(,\d{1,2})$/.test(s)) s = s.replace(',', '.'); // 12,50
    else s = s.replace(/,/g, ''); // 1,299.00
    const n = Number.parseFloat(s);
    return Number.isFinite(n) ? n : null;
  }

  function normalizeAvailability(value) {
    const raw = text(first(value));
    if (!raw) return '';
    const key = raw.split('/').pop().replace(/[_\s]/g, '').toLowerCase();
    return AVAILABILITY[key] || AVAILABILITY[raw.toLowerCase()] || '';
  }

  function stockFlag(availability) {
    return availability ? IN_STOCK.has(availability) : null;
  }

  function digits(v) {
    return text(v).replace(/\D/g, '');
  }

  function gtinValid(code) {
    const d = digits(code);
    if (![8, 12, 13, 14].includes(d.length) || /^0+$/.test(d)) return false;
    let sum = 0;
    for (let i = d.length - 2, w = 3; i >= 0; i -= 1, w = w === 3 ? 1 : 3) sum += Number(d[i]) * w;
    return (10 - (sum % 10)) % 10 === Number(d[d.length - 1]);
  }

  function gtinKey(code) {
    const d = digits(code);
    return d ? d.padStart(14, '0') : '';
  }

  function variantIdIn(...values) {
    for (const v of values) {
      const m = typeof v === 'string' ? v.match(/[?&]variant=(\d+)/) : null;
      if (m) return m[1];
    }
    return '';
  }

  function brandName(value) {
    const b = first(value);
    if (b && typeof b === 'object') return text(b.name);
    return text(b);
  }

  function offerLabel(o) {
    return o.sku || o.variantId || '(no sku)';
  }

  function nodeGtin(node) {
    for (const k of GTIN_KEYS) if (text(first(node && node[k]))) return text(first(node[k]));
    return '';
  }

  // ---------------------------------------------------------------- JSON-LD
  function collectNodes(value, out, depth) {
    if (depth > 12 || value === null || typeof value !== 'object') return;
    if (Array.isArray(value)) {
      value.forEach((v) => collectNodes(v, out, depth + 1));
      return;
    }
    if (typesOf(value).some((t) => PRODUCT_TYPES.has(t))) out.push(value);
    for (const key of ['@graph', 'mainEntity', 'mainEntityOfPage', 'itemListElement', 'item', 'about']) {
      if (value[key]) collectNodes(value[key], out, depth + 1);
    }
  }

  function offerRows(product) {
    // Offers on the product itself plus offers on hasVariant children (ProductGroup).
    const carriers = [{ carrier: product, root: true }];
    asList(product.hasVariant).forEach((v) => v && typeof v === 'object' && carriers.push({ carrier: v, root: false }));
    const pairs = [];
    for (const { carrier, root } of carriers) {
      for (const offer of asList(carrier.offers)) {
        if (!offer || typeof offer !== 'object') continue;
        const nested = typesOf(offer).includes('AggregateOffer') && offer.offers ? asList(offer.offers) : [offer];
        nested.forEach((o) => o && typeof o === 'object' && pairs.push({ carrier, root, offer: o }));
      }
    }
    const single = pairs.length === 1;
    return pairs.map(({ carrier, root, offer }) => {
      const inherit = !root || single;
      const spec = first(offer.priceSpecification) || {};
      const availability = normalizeAvailability(offer.availability);
      return {
        variantId: variantIdIn(offer.url, offer['@id'], ...(inherit ? [carrier.url, carrier['@id']] : [])),
        sku: text(offer.sku) || (inherit ? text(carrier.sku) : ''),
        gtin: nodeGtin(offer) || (inherit ? nodeGtin(carrier) : ''),
        price: parsePrice(offer.price ?? offer.lowPrice ?? spec.price),
        currency: text(offer.priceCurrency || spec.priceCurrency).toUpperCase(),
        availability,
        rawAvailability: text(first(offer.availability)),
        available: stockFlag(availability),
        url: text(offer.url),
      };
    });
  }

  function readJsonLd() {
    const scripts = Array.from(document.querySelectorAll('script[type="application/ld+json"]'));
    const products = [];
    let invalid = 0;
    for (const s of scripts) {
      let data;
      try {
        data = JSON.parse(s.textContent.replace(/^\s*<!--|-->\s*$/g, ''));
      } catch (err) {
        invalid += 1;
        continue;
      }
      const nodes = [];
      collectNodes(data, nodes, 0);
      for (const node of nodes) {
        if (products.some((p) => p.node === node)) continue;
        products.push({ node });
      }
    }
    // A ProductGroup's hasVariant children are reported through the group, not as separate products.
    const children = new Set(products.flatMap((p) => asList(p.node.hasVariant)));
    const top = products.filter((p) => !children.has(p.node));
    return {
      blocks: scripts.length,
      invalidBlocks: invalid,
      products: top.map(({ node }) => ({
        type: typesOf(node).join(','),
        name: text(node.name).slice(0, 160),
        sku: text(node.sku),
        brand: brandName(node.brand),
        gtin: nodeGtin(node),
        mpn: text(node.mpn),
        image: Boolean(first(node.image)),
        description: Boolean(text(node.description)),
        offers: offerRows(node),
      })),
    };
  }

  // ---------------------------------------------------------------- meta tags
  function meta(name) {
    const el = document.querySelector(`meta[property="${name}"], meta[name="${name}"], meta[itemprop="${name}"]`);
    return el ? text(el.getAttribute('content')) : '';
  }

  function readMeta() {
    return {
      ogPriceAmount: meta('og:price:amount'),
      ogPriceCurrency: meta('og:price:currency'),
      productPriceAmount: meta('product:price:amount'),
      productPriceCurrency: meta('product:price:currency'),
      ogAvailability: meta('og:availability') || meta('product:availability'),
      ogType: meta('og:type'),
    };
  }

  // ---------------------------------------------------------------- Shopify
  function detectShopify() {
    return Boolean(
      document.querySelector('script[src*="cdn.shopify.com"], link[href*="cdn.shopify.com"], ' +
        'meta[name="shopify-digital-wallet"], meta[name="shopify-checkout-api-token"], #shopify-features, ' +
        'script#ShopifyAnalytics, link[href*="/cdn/shop/"], script[src*="/cdn/shop/"]'),
    );
  }

  function productPath() {
    // /products/<handle>, /collections/<c>/products/<handle>, /en-ca/products/<handle>
    const m = location.pathname.match(/^(\/[a-z]{2}(?:-[a-z]{2})?)?(?:\/collections\/[^/]+)?\/products\/([^/?#.]+)/i);
    return m ? { locale: m[1] || '', handle: decodeURIComponent(m[2]) } : null;
  }

  async function fetchJson(url) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), MAX_FETCH_MS);
    try {
      const res = await fetch(url, { credentials: 'same-origin', headers: { Accept: 'application/json' }, signal: ctrl.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  async function readShopify(path) {
    if (!path) return { attempted: false };
    const urls = [`${location.origin}${path.locale}/products/${encodeURIComponent(path.handle)}.js`];
    if (path.locale) urls.push(`${location.origin}/products/${encodeURIComponent(path.handle)}.js`);
    let lastError = '';
    for (const url of urls) {
      try {
        const data = await fetchJson(url);
        if (!data || !Array.isArray(data.variants)) throw new Error('response has no variants array');
        return {
          attempted: true,
          source: url,
          title: text(data.title).slice(0, 160),
          vendor: text(data.vendor),
          variants: data.variants.map((v) => ({
            id: text(v.id),
            title: text(v.public_title || v.title || v.name).slice(0, 80),
            sku: text(v.sku),
            price: typeof v.price === 'number' ? Math.round(v.price) / 100 : parsePrice(v.price),
            compareAt: typeof v.compare_at_price === 'number' ? Math.round(v.compare_at_price) / 100 : parsePrice(v.compare_at_price),
            available: typeof v.available === 'boolean' ? v.available : null,
            barcode: text(v.barcode),
          })),
        };
      } catch (err) {
        lastError = `${url}: ${err && err.name === 'AbortError' ? 'timed out' : err.message || err}`;
      }
    }
    return { attempted: true, error: lastError };
  }

  // ---------------------------------------------------------------- pairing + findings
  function uniqueIndex(items, keyFn) {
    const counts = new Map();
    items.forEach((it) => {
      const k = keyFn(it);
      if (k) counts.set(k, (counts.get(k) || 0) + 1);
    });
    const index = new Map();
    items.forEach((it) => {
      const k = keyFn(it);
      if (k && counts.get(k) === 1) index.set(k, it);
    });
    return index;
  }

  function pairVariants(variants, offers) {
    const used = new Set();
    const byId = new Map();
    offers.forEach((o) => o.variantId && !byId.has(o.variantId) && byId.set(o.variantId, o));
    const offerSku = uniqueIndex(offers, (o) => o.sku);
    const variantSku = uniqueIndex(variants, (v) => v.sku);
    const offerGtin = uniqueIndex(offers, (o) => gtinKey(o.gtin));
    const variantGtin = uniqueIndex(variants, (v) => gtinKey(v.barcode));
    return variants.map((v) => {
      let offer = byId.get(v.id);
      let matchedBy = offer ? 'variant_id' : '';
      if (!offer && v.sku && variantSku.get(v.sku) === v && offerSku.has(v.sku) && !used.has(offerSku.get(v.sku))) {
        offer = offerSku.get(v.sku);
        matchedBy = 'sku';
      }
      const g = gtinKey(v.barcode);
      if (!offer && g && variantGtin.get(g) === v && offerGtin.has(g) && !used.has(offerGtin.get(g))) {
        offer = offerGtin.get(g);
        matchedBy = 'gtin';
      }
      if (offer) used.add(offer);
      return { variant: v, offer: offer || null, matchedBy };
    });
  }

  function selectedVariant(variants) {
    const id = new URLSearchParams(location.search).get('variant');
    return variants.find((v) => v.id === id) || variants.find((v) => v.available) || variants[0] || null;
  }

  function stockLabel(flag) {
    return flag === true ? 'InStock' : flag === false ? 'OutOfStock' : '-';
  }

  function analyze(ld, metaTags, shopify) {
    const findings = [];
    const add = (code, severity, message) => findings.push({ code, severity, message });
    const offers = ld.products.flatMap((p) => p.offers.map((o) => ({ ...o, gtin: o.gtin || (p.offers.length === 1 ? p.gtin : '') })));
    const variants = (shopify && shopify.variants) || [];
    const rows = [];
    const counts = { price: 0, stock: 0, gtin: 0 };

    if (ld.invalidBlocks) add('invalid_jsonld', 'critical', `${ld.invalidBlocks} JSON-LD block(s) are not valid JSON and are discarded by parsers.`);
    if (!ld.products.length) add(ld.invalidBlocks ? 'invalid_jsonld' : 'no_product_jsonld', 'critical', 'No schema.org Product JSON-LD found on this page.');
    ld.products.forEach((p) => {
      if (!p.offers.length) add('missing_offer_price', 'critical', `Product "${p.name || '(unnamed)'}" has no Offer.`);
      if (!p.brand) add('missing_brand', 'medium', `Product "${p.name || '(unnamed)'}" has no brand.`);
      if (!p.gtin && !p.mpn && !p.offers.some((o) => o.gtin)) add('missing_product_identifier', 'high', `Product "${p.name || '(unnamed)'}" has no GTIN and no MPN.`);
    });
    offers.forEach((o) => {
      if (o.price === null) add('missing_offer_price', 'critical', `Offer ${offerLabel(o)} has no machine-readable price.`);
      if (!/^[A-Z]{3}$/.test(o.currency)) add('missing_price_currency', 'critical', `Offer ${offerLabel(o)} has no ISO priceCurrency.`);
      if (!o.availability) add('missing_availability', 'high', `Offer ${offerLabel(o)} has no valid schema.org availability${o.rawAvailability ? ` ("${o.rawAvailability}")` : ''}.`);
      if (o.gtin && !gtinValid(o.gtin)) add('invalid_gtin', 'high', `GTIN ${o.gtin} on offer ${offerLabel(o)} fails its check digit.`);
    });

    if (variants.length) {
      const pairs = pairVariants(variants, offers);
      for (const { variant, offer, matchedBy } of pairs) {
        const row = {
          variantId: variant.id, title: variant.title, sku: variant.sku, matchedBy,
          catalogPrice: variant.price, ldPrice: offer ? offer.price : null, priceStatus: 'unpaired',
          catalogStock: stockLabel(variant.available), ldStock: offer ? offer.availability || '-' : '-', stockStatus: 'unpaired',
          barcode: variant.barcode, ldGtin: offer ? offer.gtin : '', gtinStatus: 'n/a',
        };
        if (offer) {
          if (variant.price !== null && offer.price !== null) {
            row.priceStatus = Math.abs(variant.price - offer.price) > 0.005 ? 'mismatch' : 'ok';
          } else row.priceStatus = offer.price === null ? 'missing' : 'ok';
          if (variant.available !== null && offer.available !== null) {
            row.stockStatus = variant.available !== offer.available ? 'mismatch' : 'ok';
          } else row.stockStatus = offer.available === null ? 'missing' : 'ok';
        }
        const vb = gtinKey(variant.barcode);
        const og = gtinKey(row.ldGtin);
        if (og && !gtinValid(row.ldGtin)) row.gtinStatus = 'invalid';
        else if (vb && og) row.gtinStatus = vb === og ? 'ok' : 'mismatch';
        else if (vb && offer && !og) row.gtinStatus = 'missing';
        else if (vb && gtinValid(variant.barcode) === false && /^\d+$/.test(variant.barcode)) row.gtinStatus = 'barcode_invalid';
        if (row.priceStatus === 'mismatch') counts.price += 1;
        if (row.stockStatus === 'mismatch') counts.stock += 1;
        if (['mismatch', 'invalid', 'missing'].includes(row.gtinStatus)) counts.gtin += 1;
        rows.push(row);
      }
      const gtinConflicts = rows.filter((r) => r.gtinStatus === 'mismatch' || r.gtinStatus === 'invalid').length;
      const gtinGaps = rows.filter((r) => r.gtinStatus === 'missing').length;
      if (counts.price) add('price_mismatch', 'critical', `${counts.price} variant(s): JSON-LD Offer price differs from the live Shopify variant price.`);
      if (counts.stock) add('availability_mismatch', 'high', `${counts.stock} variant(s): JSON-LD availability contradicts live Shopify stock.`);
      if (gtinConflicts) add('gtin_mismatch', 'high', `${gtinConflicts} variant(s): JSON-LD GTIN differs from the Shopify barcode or fails its check digit.`);
      if (gtinGaps) add('gtin_not_published', 'high', `${gtinGaps} variant(s) have a Shopify barcode but their JSON-LD Offer publishes no GTIN, so shopping graphs cannot match them.`);

      const paired = rows.filter((r) => r.priceStatus !== 'unpaired').length;
      const unpaired = rows.length - paired;
      if (offers.length && !paired) {
        // No variant-level pairing possible: fall back to "does any JSON-LD price match any variant price".
        const ldPrices = offers.map((o) => o.price).filter((p) => p !== null);
        const vPrices = variants.map((v) => v.price).filter((p) => p !== null);
        if (ldPrices.length && vPrices.length && !ldPrices.some((lp) => vPrices.some((vp) => Math.abs(lp - vp) <= 0.005))) {
          counts.price += 1;
          add('price_mismatch', 'critical', `No JSON-LD price (${ldPrices.join(', ')}) matches any live variant price (${[...new Set(vPrices)].join(', ')}).`);
        }
        const anyStock = offers.some((o) => o.available === true);
        const anyVariant = variants.some((v) => v.available === true);
        if (offers.some((o) => o.available !== null) && anyStock !== anyVariant) {
          counts.stock += 1;
          add('availability_mismatch', 'high', `JSON-LD says ${anyStock ? 'in stock' : 'out of stock'} but live Shopify variants are ${anyVariant ? 'available' : 'all sold out'}.`);
        }
      }
      if (unpaired && offers.length) {
        add('variant_offers_unpaired', 'medium', `${unpaired} of ${rows.length} variant(s) have no Offer of their own (no ?variant= URL, unique SKU or GTIN). Agents cannot quote those variants.`);
      }
      if (variants.length > 1 && offers.length === 1) {
        add('single_offer_multi_variant', 'high', `${variants.length} variants but only 1 Offer in JSON-LD; agents see one price and one stock state for every size and color.`);
      }
    }

    // Open Graph price vs the selected (or first available) variant, else vs JSON-LD.
    const ogAmount = parsePrice(metaTags.ogPriceAmount || metaTags.productPriceAmount);
    if (ogAmount !== null) {
      const sel = selectedVariant(variants);
      const ref = sel ? sel.price : offers.length === 1 ? offers[0].price : null;
      const label = sel ? `selected variant ${sel.sku || sel.id}` : 'JSON-LD Offer';
      if (ref !== null && Math.abs(ref - ogAmount) > 0.005) {
        counts.price += 1;
        add('og_price_conflict', 'high', `og:price:amount ${metaTags.ogPriceAmount || metaTags.productPriceAmount} conflicts with ${label} price ${ref}.`);
      }
      const ogCur = (metaTags.ogPriceCurrency || metaTags.productPriceCurrency).toUpperCase();
      const ldCur = offers.map((o) => o.currency).find(Boolean);
      if (ogCur && ldCur && ogCur !== ldCur) add('currency_conflict', 'high', `og:price:currency ${ogCur} conflicts with JSON-LD priceCurrency ${ldCur}.`);
    }

    if (shopify && shopify.attempted && shopify.error) {
      add('catalog_feed_unavailable', 'medium', `Shopify variant feed not readable (${shopify.error}).`);
    }
    return { rows, counts, findings, offerCount: offers.length };
  }

  globalThis.__agentCartFixXray = async function agentCartFixXray() {
    const started = Date.now();
    const path = productPath();
    const isShopify = detectShopify();
    const ld = readJsonLd();
    const metaTags = readMeta();
    const shopify = path ? await readShopify(path) : { attempted: false };
    const analysis = analyze(ld, metaTags, shopify);
    return {
      version: 1,
      url: location.href,
      host: location.hostname.replace(/^www\./, ''),
      title: document.title.slice(0, 160),
      isShopify: isShopify || Boolean(shopify.variants),
      isProductPage: Boolean(path) || ld.products.length > 0 || metaTags.ogType === 'product',
      handle: path ? path.handle : '',
      jsonld: ld,
      meta: metaTags,
      shopify,
      ...analysis,
      elapsedMs: Date.now() - started,
    };
  };
})();
