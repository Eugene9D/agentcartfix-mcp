# Chrome Web Store Listing - AgentCartFix X-Ray v1.0.0

Publisher: Play Rockets LLC - Upload file: `agentcartfix-chrome-xray-v1.0.0.zip` (one level up from this folder)

Everything below is copy-paste ready for the Chrome Web Store Developer Dashboard (https://chrome.google.com/webstore/devconsole). Field names match the dashboard tabs.

---

## 1. Upload (1 click)

1. Developer Dashboard -> **Add new item** -> drag in `agentcartfix-chrome-xray-v1.0.0.zip`.
2. The dashboard reads name, version, description and icons from `manifest.json`. Nothing else to configure on this step.
3. Fill the **Store listing**, **Privacy** and **Distribution** tabs with the blocks below, add the screenshots from `store-assets/`, then **Submit for review**.
4. Tick "Publish automatically after review". Review time depends on Google's queue. With only `activeTab` + `scripting`, no host permissions and no remote code, the extension avoids the in-depth review that broad host access triggers, but Google does not guarantee a turnaround.

For updates: bump `version` in `manifest.json`, rebuild the zip (`python3 ../_tools/build_chrome_zip.py`), then **Package -> Upload new package**.

---

## 2. Store listing tab

**Title** (from manifest, 50 of 75 chars)

```
AgentCartFix X-Ray: Shopify Price & Schema Checker
```

**Summary** (from manifest, max 132 chars)

```
1-click X-ray of any product page: JSON-LD vs live Shopify variant price, stock and GTIN mismatches that break Merchant Center.
```

**Category**

```
Productivity > Developer Tools
```
(Alternative if you want shopper-adjacent discovery: Lifestyle > Shopping. Developer Tools fits the single purpose better.)

**Language**

```
English (United States)
```

**Detailed description** (paste as-is; plain text, the store does not render Markdown)

```
Is Google Merchant Center flagging "mismatched value (page crawl) [price]" or "[availability]"? Is ChatGPT shopping quoting a price your cart never charges? AgentCartFix X-Ray shows you why in one click, right on the product page.

Open any Shopify or ecommerce product page and click the X-Ray icon. The extension reads three sources of truth in your current tab and compares them variant by variant:

- Every schema.org Product, ProductGroup and Offer block in <script type="application/ld+json">
- Open Graph price tags (og:price:amount, og:price:currency, product:price:*)
- The live Shopify variant feed at /products/<handle>.js (price, availability, barcode for every size and color)

You get a crisp scorecard:

PRICE - JSON-LD Offer price vs the live variant price, plus og:price conflicts
STOCK - JSON-LD availability (InStock / OutOfStock / BackOrder) vs live variant stock
GTIN - JSON-LD GTIN vs Shopify barcode, GS1 check-digit validation, and barcodes that never reach the markup

Each variant is paired with its own Offer by variant ID, then unique SKU, then unique GTIN. Nothing is guessed, so a swapped price between two sizes is caught even when the set of prices looks right.

It also flags the structured-data defects that get products dropped from Google Shopping, AI Mode, ChatGPT shopping and Perplexity shopping:
- invalid JSON in ld+json blocks (silently discarded by parsers)
- missing Product JSON-LD, Offer price, priceCurrency or availability
- one Offer for many variants (agents see one price for every size)
- variants with no Offer of their own
- missing brand, missing GTIN and MPN
- og:price currency that contradicts priceCurrency

One-click next steps:
- Open Full Store Audit on AgentCartFix.com: score every SKU, robots.txt AI crawler access, llms.txt and agent manifests
- Reconcile Merchant Center CSV: diff your Merchant Center export against the live storefront
- Mint 2-Variant Agency Support Ticket: turn two mismatched variants into a ready-to-send ticket for your agency or theme developer

Built for Shopify merchants, ecommerce SEO consultants, feed managers, agencies and theme developers who fix Merchant Center price mismatch and availability mismatch disapprovals.

Privacy by design:
- Runs only when you click the icon, only on the tab you are looking at (activeTab).
- No host permissions, no background script, no tracking, no analytics, no remote code.
- The page is read locally in your browser. Nothing is uploaded. AgentCartFix.com is contacted only if you click one of the three buttons, and then only the store's domain name is passed in the URL.

Works on any site that publishes schema.org Product markup. Variant-level price, stock and GTIN comparison requires a Shopify storefront (it reads the public /products/<handle>.js feed).

AgentCartFix is operated by Play Rockets LLC, San Francisco, CA. Free playbooks for all 42 defect patterns: https://agentcartfix.com/directory
```

**Keyword coverage** (already woven into the description above; the store has no separate keyword field)

`Shopify price mismatch`, `Google Merchant Center price mismatch`, `mismatched value page crawl`, `availability mismatch`, `JSON-LD checker`, `schema.org Product validator`, `structured data testing`, `Shopify variant`, `GTIN check digit`, `ChatGPT shopping`, `AI shopping`, `Perplexity shopping`, `Google AI Mode`, `og:price`, `product feed`.

**Graphic assets** (generated into `store-assets/` by `python3 ../_tools/build_chrome_zip.py`; not included in the upload zip)

| Asset | Required | File |
|-------|----------|------|
| Store icon 128x128 | Yes (taken from zip) | `icons/icon128.png` |
| Screenshot 1280x800 | Yes, at least 1 | `store-assets/screenshot-1280x800.png` |
| Small promo tile 440x280 | Yes | `store-assets/promo-tile-440x280.png` |

**Official URL / Homepage URL**

```
https://agentcartfix.com/?utm_source=chrome_ext
```

**Support URL**

```
https://agentcartfix.com/contact
```

---

## 3. Privacy tab

**Single purpose description**

```
AgentCartFix X-Ray has one purpose: when the user clicks the toolbar icon on a product page, it reads that page's structured product data (schema.org JSON-LD, Open Graph price tags and, on Shopify stores, the public /products/<handle>.js variant feed) and shows a scorecard of price, stock and GTIN mismatches between those sources.
```

**Permission justification: activeTab**

```
activeTab grants temporary access to the tab the user is viewing, only after the user clicks the extension icon. The extension needs it to read that one product page's structured data (JSON-LD and meta tags) and the URL's hostname. It replaces broad host permissions: the extension never runs on any page the user has not explicitly clicked on, and access ends when the user navigates away.
```

**Permission justification: scripting**

```
scripting is used for exactly one call, chrome.scripting.executeScript, which injects the bundled content.js into the active tab after the user clicks the icon. content.js reads <script type="application/ld+json"> blocks and og:price meta tags, and fetches the same store's public /products/<handle>.js variant feed (same origin as the page). It returns the result to the popup. No code is fetched remotely and nothing is injected on any other tab or at any other time.
```

**Host permission justification**

```
Not applicable. The extension requests no host permissions and no content_scripts matches.
```

**Are you using remote code?**

```
No, I am not using remote code. All JavaScript (popup.js, content.js) is bundled in the package. There is no eval, no remotely hosted script and no WebAssembly.
```

**Data usage** (check NONE of the data-type boxes)

The extension does not collect or transmit any of: personally identifiable information, health information, financial and payment information, authentication information, personal communications, location, web history, user activity, website content.

Website content note for reviewers: page content is read in memory to render the popup and is never stored or transmitted. Google's definition of "collect" covers data transmitted off the device. When the user clicks a CTA button, a new tab opens to agentcartfix.com with only the store's hostname as a URL parameter, which is the user's own navigation choice.

Certify all three disclosures:

- [x] I do not sell or transfer user data to third parties, outside of the approved use cases
- [x] I do not use or transfer user data for purposes that are unrelated to my item's single purpose
- [x] I do not use or transfer user data to determine creditworthiness or for lending purposes

**Privacy policy URL**

```
https://agentcartfix.com/privacy
```

---

## 4. Distribution tab

- Visibility: **Public**
- Regions: **All regions**
- Pricing: **Free**

---

## 5. Reviewer test instructions (Test instructions field)

```
1. Open any Shopify product page, for example https://www.taylorstitch.com/products/california-shirt-in-washed-indigo-slub-2612 or https://allbirds.com/products/mens-varsity-jersey-light-grey-verdant-green
2. Click the AgentCartFix X-Ray toolbar icon.
3. The popup shows the PRICE / STOCK / GTIN scorecard, a per-variant table (live Shopify price and stock vs JSON-LD) and findings.
4. The three buttons open agentcartfix.com in a new tab. No login or account is needed.
```

---

## 6. Pre-submit checklist

- [x] Manifest V3, `permissions: ["activeTab", "scripting"]` only, no `host_permissions`, no `content_scripts`, no background worker
- [x] Icons 16/48/128 PNG (RGBA), generated by `_tools/make_icons.py` with Python stdlib only
- [x] No inline script in `popup.html` (MV3 CSP compliant); page-derived strings are written with `textContent`, never `innerHTML`
- [x] Zip has `manifest.json` at the archive root
- [x] Privacy policy live at https://agentcartfix.com/privacy
- [x] Screenshot 1280x800 and promo tile 440x280 in `store-assets/`
