'use strict';
/*
 * AgentCartFix X-Ray popup.
 * On open: injects content.js into the active tab (activeTab + scripting, user-initiated only), runs the extractor,
 * and renders the scorecard. Every page-derived string is written with textContent, never innerHTML.
 */

const SITE = 'https://agentcartfix.com';
const UTM = 'utm_source=chrome_ext';
const MAX_ROWS = 60;

const $ = (id) => document.getElementById(id);
let currentHost = '';

function el(tag, attrs, ...children) {
  const node = document.createElement(tag);
  Object.entries(attrs || {}).forEach(([k, v]) => {
    if (k === 'class') node.className = v;
    else if (k === 'title') node.title = v;
    else node.setAttribute(k, v);
  });
  children.forEach((c) => node.append(c instanceof Node ? c : document.createTextNode(c === null || c === undefined ? '' : String(c))));
  return node;
}

function open(url) {
  chrome.tabs.create({ url });
  window.close();
}

function hostParam() {
  return currentHost ? `domain=${encodeURIComponent(currentHost)}&` : '';
}

function wireButtons() {
  $('btn-audit').addEventListener('click', () => open(`${SITE}/?${hostParam()}${UTM}`));
  $('btn-reconcile').addEventListener('click', () => open(`${SITE}/reconcile?${UTM}`));
  $('btn-ticket').addEventListener('click', () => open(`${SITE}/variant-ticket?${hostParam()}${UTM}`));
}

function showState(message) {
  $('state').textContent = message;
  $('state').classList.remove('hidden');
  $('report').classList.add('hidden');
}

function fmtPrice(v) {
  return v === null || v === undefined ? '-' : Number(v).toFixed(2);
}

function setCount(id, count, available) {
  const node = $(id);
  if (!available) {
    node.textContent = 'n/a';
    node.className = 'v na';
    return;
  }
  node.textContent = count ? String(count) : '0';
  node.className = count ? 'v bad' : 'v ok';
}

function statusCell(text, status) {
  return el('td', { class: `s-${status || 'na'}`, title: status || '' }, text);
}

function render(r) {
  $('host').textContent = r.host + (r.handle ? ` / products / ${r.handle}` : '');
  $('host').title = r.url;
  $('elapsed').textContent = `${r.elapsedMs} ms`;

  const hasVariants = Boolean(r.shopify && r.shopify.variants && r.shopify.variants.length);
  const hasLd = r.jsonld.products.length > 0;
  const comparable = hasVariants || r.meta.ogPriceAmount || r.meta.productPriceAmount;
  setCount('c-price', r.counts.price, hasLd && comparable);
  setCount('c-stock', r.counts.stock, hasLd && hasVariants);
  setCount('c-gtin', r.counts.gtin, hasLd && (hasVariants || r.jsonld.products.some((p) => p.gtin || p.offers.some((o) => o.gtin))));

  const sources = $('sources');
  sources.replaceChildren(
    el('span', { class: `chip ${hasLd ? 'on' : 'off'}` }, hasLd ? `JSON-LD ${r.offerCount} offer${r.offerCount === 1 ? '' : 's'}` : 'JSON-LD'),
    el('span', { class: `chip ${r.meta.ogPriceAmount || r.meta.productPriceAmount ? 'on' : 'off'}` }, 'og:price'),
    el('span', { class: `chip ${hasVariants ? 'on' : 'off'}` }, hasVariants ? `Shopify .js ${r.shopify.variants.length}V` : 'Shopify .js'),
    el('span', { class: `chip ${r.isShopify ? 'on' : ''}` }, r.isShopify ? 'Shopify store' : 'Platform: other'),
  );

  if (hasVariants) {
    const tbody = $('variants');
    const rows = r.rows.slice(0, MAX_ROWS).map((row) => el('tr', {},
      el('td', { class: 'name', title: `${row.title} | sku ${row.sku || '-'} | id ${row.variantId} | paired by ${row.matchedBy || 'none'}` }, row.title || row.sku || row.variantId),
      statusCell(`${fmtPrice(row.catalogPrice)} / ${fmtPrice(row.ldPrice)}`, row.priceStatus),
      statusCell(`${row.catalogStock} / ${row.ldStock}`, row.stockStatus),
      statusCell(row.ldGtin || row.barcode || '-', row.gtinStatus),
    ));
    tbody.replaceChildren(...rows);
    $('variants-title').textContent = r.rows.length > MAX_ROWS
      ? `Variant truth vs JSON-LD (first ${MAX_ROWS} of ${r.rows.length})`
      : `Variant truth vs JSON-LD (${r.rows.length})`;
    $('variants-section').classList.remove('hidden');
  }

  const order = { critical: 0, high: 1, medium: 2, low: 3 };
  const seen = new Set();
  const findings = r.findings
    .filter((f) => !seen.has(f.code + f.message) && seen.add(f.code + f.message))
    .sort((a, b) => (order[a.severity] ?? 9) - (order[b.severity] ?? 9));
  const list = $('findings');
  if (!findings.length) {
    list.replaceChildren(el('li', { class: 'sev-low' }, 'No price, stock or GTIN conflicts on this page.',
      el('code', {}, 'Run the full store audit to check every SKU, robots.txt and AI crawler access.')));
  } else {
    list.replaceChildren(...findings.slice(0, 12).map((f) => el('li', { class: `sev-${f.severity}` }, f.message, el('code', {}, `${f.severity} / ${f.code}`))));
  }
  $('findings-title').textContent = `Findings (${findings.length})`;

  if (!r.isProductPage) {
    list.prepend(el('li', { class: 'sev-medium' }, 'This does not look like a product page. Open a product URL (for Shopify: /products/<handle>) for variant-level checks.'));
  }

  $('state').classList.add('hidden');
  $('report').classList.remove('hidden');
}

async function run() {
  wireButtons();
  let tab;
  try {
    [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  } catch (err) {
    showState('Could not read the active tab.');
    return;
  }
  if (!tab || !tab.id || !/^https?:/i.test(tab.url || '')) {
    showState('Open a store product page (http or https), then click the X-Ray icon again.');
    return;
  }
  try {
    currentHost = new URL(tab.url).hostname.replace(/^www\./, '');
  } catch (err) {
    currentHost = '';
  }
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
    const [injection] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => globalThis.__agentCartFixXray(),
    });
    if (!injection || !injection.result) throw new Error('The page returned no result.');
    render(injection.result);
  } catch (err) {
    const msg = String((err && err.message) || err);
    showState(/cannot be scripted|Cannot access|chrome:\/\/|webstore/i.test(msg)
      ? 'Chrome blocks extensions on this page (browser pages and the Chrome Web Store). Open a store product page.'
      : `Scan failed: ${msg}`);
  }
}

document.addEventListener('DOMContentLoaded', run);
