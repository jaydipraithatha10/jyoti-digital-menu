
/* =========================================================
   JYOTI GRUH UDHYOG
   API.JS V49
   AUTOMATIC GUJARATI + ENGLISH SMART SEARCH
   GUJARATI VOICE SEARCH
   WELCOME SPEAKER + CART + GA4 + GOOGLE SHEETS
   PRODUCT SPEAKER REMOVED
========================================================= */


/* =========================================================
   1. CART STORAGE
========================================================= */

let cart = [];

try {
    cart = JSON.parse(localStorage.getItem("cart") || "[]");
    if (!Array.isArray(cart)) cart = [];
} catch (error) {
    cart = [];
}

function saveCart() {
    localStorage.setItem("cart", JSON.stringify(cart));
}


/* =========================================================
   2. GOOGLE SHEETS
========================================================= */

const SHEET = "2PACX-1vStfoYZJzDES0lAav3gzVi4hHMrr-g-vu6oHbAecwVN7-j5ZfyZCE4wy5qE8oaH0fSw14Y97pHMmUrU";

const categoryURL =
`https://docs.google.com/spreadsheets/d/e/${SHEET}/pub?gid=2013716827&single=true&output=csv`;

const subCategoryURL =
`https://docs.google.com/spreadsheets/d/e/${SHEET}/pub?gid=35788410&single=true&output=csv`;

const productURL =
`https://docs.google.com/spreadsheets/d/e/${SHEET}/pub?gid=0&single=true&output=csv`;


/* =========================================================
   3. DATA
========================================================= */

let categoryRows = [];
let subCategoryRows = [];
let productRows = [];

let productMap = new Map();


/* =========================================================
   4. HELPERS
========================================================= */

function clean(value) {
    return String(value ?? "")
        .replace(/^\uFEFF/, "")
        .trim();
}

function active(value) {
    return clean(value).toLowerCase() === "active";
}

function param(name) {
    return new URLSearchParams(
        window.location.search
    ).get(name) || "";
}

function normalizeSearch(value) {
    return String(value || "")
        .toLowerCase()
        .normalize("NFC")
        .trim()
        .replace(/[^\p{L}\p{M}\p{N}\s]/gu, "")
        .replace(/\s+/g, " ");
}

function compactSearch(value) {
    return normalizeSearch(value).replace(/\s+/g, "");
}

function countSearchCharacters(value) {
    value = String(value || "").trim();

    if (typeof Intl !== "undefined" && Intl.Segmenter) {
        const segmenter = new Intl.Segmenter(
            undefined,
            { granularity: "grapheme" }
        );

        return [...segmenter.segment(value)].length;
    }

    return Array.from(value).length;
}


/* =========================================================
   5. GA4 TRACKING
========================================================= */

function jyotiTrack(eventName, params = {}) {
    if (typeof window.gtag === "function") {
        window.gtag("event", eventName, params);
    }
}

function jyotiAnalyticsItem(row, quantity = 1) {
    if (!row) return null;

    return {
        item_id: clean(row[0]),
        item_name: clean(row[3]),
        item_category: clean(row[1]),
        item_category2: clean(row[2]),
        price: Number(row[5]) || 0,
        quantity: Number(quantity) || 1
    };
}

function jyotiTrackPageView() {
    const page = window.location.pathname;

    if (page.includes("category.html")) {
        jyotiTrack("view_category", {
            category_id: param("id")
        });
    }

    if (page.includes("products.html")) {
        jyotiTrack("view_product_page", {
            category_id: param("category"),
            subcategory_id: param("sub"),
            product_id: param("product")
        });
    }
}


/* =========================================================
   6. CSV PARSER
========================================================= */

function csvToArray(csv) {
    const rows = [];
    let row = [];
    let value = "";
    let insideQuote = false;

    for (let i = 0; i < csv.length; i++) {
        const char = csv[i];
        const next = csv[i + 1];

        if (char === '"' && insideQuote && next === '"') {
            value += '"';
            i++;
            continue;
        }

        if (char === '"') {
            insideQuote = !insideQuote;
            continue;
        }

        if (char === "," && !insideQuote) {
            row.push(value.trim());
            value = "";
            continue;
        }

        if (
            (char === "\n" || char === "\r") &&
            !insideQuote
        ) {
            if (char === "\r" && next === "\n") i++;

            row.push(value.trim());

            if (row.some(x => x !== "")) {
                rows.push(row);
            }

            row = [];
            value = "";
            continue;
        }

        value += char;
    }

    if (value !== "" || row.length) {
        row.push(value.trim());

        if (row.some(x => x !== "")) {
            rows.push(row);
        }
    }

    return rows;
}


/* =========================================================
   7. FETCH GOOGLE SHEETS
========================================================= */

async function fetchCSV(url) {
    const response = await fetch(
        url + "&_=" + Date.now(),
        { cache: "no-store" }
    );

    if (!response.ok) {
        throw new Error(
            "Google Sheet Error: " + response.status
        );
    }

    const text = await response.text();

    if (!text.trim()) {
        throw new Error("Empty Google Sheet");
    }

    return text;
}

async function loadData() {
    console.log("Jyoti V49: Loading Google Sheets...");

    const result = await Promise.allSettled([
        fetchCSV(categoryURL),
        fetchCSV(subCategoryURL),
        fetchCSV(productURL)
    ]);

    if (result[0].status === "fulfilled") {
        categoryRows = csvToArray(result[0].value);
    } else {
        console.error("CATEGORY ERROR:", result[0].reason);
        categoryRows = [];
    }

    if (result[1].status === "fulfilled") {
        subCategoryRows = csvToArray(result[1].value);
    } else {
        console.error("SUB CATEGORY ERROR:", result[1].reason);
        subCategoryRows = [];
    }

    if (result[2].status === "fulfilled") {
        productRows = csvToArray(result[2].value);

        productMap.clear();

        productRows.slice(1).forEach(row => {
            if (row && row[0]) {
                productMap.set(clean(row[0]), row);
            }
        });
    } else {
        console.error("PRODUCT ERROR:", result[2].reason);
        productRows = [];
        productMap.clear();
    }

    console.log("Jyoti V49: DATA READY");
}


/* =========================================================
   8. CATEGORY LIST
========================================================= */

function loadCategories() {
    const list = document.getElementById("categoryList");

    if (!list) return;

    const html = [];

    categoryRows.slice(1).forEach(row => {
        const id = clean(row[0]);
        const rawName = clean(row[1]);

        const name =
            rawName.toLowerCase() === "sweet"
                ? "Sweets"
                : rawName.replace(
                    /\b\w/g,
                    char => char.toUpperCase()
                );

        const status = clean(row[2]);
        const image = clean(row[3]) || "placeholder.webp";

        if (!id || !name || !active(status)) return;

        html.push(`
            <div class="category-card"
                 onclick="openCategory('${id}')">

                <img
                    src="${image}"
                    alt="${name}"
                    loading="lazy"
                    decoding="async"
                    onerror="this.src='placeholder.webp'"
                >

                <h3>${name}</h3>

            </div>
        `);
    });

    list.innerHTML = html.length
        ? html.join("")
        : `
            <div style="grid-column:1/-1;text-align:center;padding:30px">
                <h3>No Categories Found</h3>
            </div>
        `;
}


/* =========================================================
   9. SUBCATEGORIES
========================================================= */

function getSubCategories(categoryId) {
    categoryId = clean(categoryId);

    return subCategoryRows.slice(1).filter(row => {
        return (
            row &&
            clean(row[1]) === categoryId &&
            active(row[3])
        );
    });
}

function openCategory(categoryId) {
    categoryId = clean(categoryId);

    const subs = getSubCategories(categoryId);

    if (subs.length > 0) {
        window.location.href =
            "category.html?id=" +
            encodeURIComponent(categoryId);
    } else {
        window.location.href =
            "products.html?category=" +
            encodeURIComponent(categoryId);
    }
}

function loadSubCategories() {
    const list = document.getElementById("subCategoryList");

    if (!list) return;

    const categoryId = clean(param("id"));
    const subs = getSubCategories(categoryId);

    if (subs.length === 0) {
        window.location.replace(
            "products.html?category=" +
            encodeURIComponent(categoryId)
        );
        return;
    }

    list.innerHTML = subs.map(row => {
        const id = clean(row[0]);
        const name = clean(row[2]);
        const image = clean(row[4]) || "placeholder.webp";

        return `
            <div class="category-card"
                 onclick="openSubCategory('${id}')">

                <img
                    src="${image}"
                    alt="${name}"
                    loading="lazy"
                    decoding="async"
                    onerror="this.src='placeholder.webp'"
                >

                <h3>${name}</h3>

            </div>
        `;
    }).join("");
}

function openSubCategory(subCategoryId) {
    window.location.href =
        "products.html?sub=" +
        encodeURIComponent(clean(subCategoryId));
}


/* =========================================================
   10. PRODUCT FILTER
========================================================= */

function getFilteredProducts() {
    const productId = clean(param("product"));
    const subId = clean(param("sub"));
    const categoryId = clean(param("category"));

    return productRows.slice(1).filter(row => {
        if (!row || !row[0] || !active(row[6])) {
            return false;
        }

        if (productId) {
            return clean(row[0]) === productId;
        }

        if (subId) {
            return clean(row[2]) === subId;
        }

        if (categoryId) {
            return clean(row[1]) === categoryId;
        }

        return true;
    });
}

function getAllActiveProducts() {
    return productRows.slice(1).filter(row => {
        return row && row[0] && active(row[6]);
    });
}


/* =========================================================
   11. SEARCH ALIASES
========================================================= */

const SEARCH_ALIASES = {
    "ખાખરા": ["khakhra", "kakhra", "khakhara"],
    "ખાખરો": ["khakhra", "kakhra"],
    "ખાખરી": ["khakhri", "khakhra"],
    "કચોરી": ["kachori"],
    "મેથી": ["methi"],
    "બાજરી": ["bajri", "bajra"],
    "જીરા": ["jeera", "jira"],
    "જીરું": ["jeera", "jira"],
    "મસાલા": ["masala"],
    "પાપડ": ["papad"],
    "ગાંઠિયા": ["gathiya", "ganthiya"],
    "ચકલી": ["chakli"],
    "અડદિયા": ["adadiya", "adadiyo"],
    "ભાખરી": ["bhakhri", "bhakri"],
    "અથાણા": ["achar", "pickle"],
    "અથાણું": ["achar", "pickle"],
    "કેરી": ["kairi", "mango"],
    "ગોળકેરી": ["golkeri"],
    "સેવ": ["sev"],
    "મમરા": ["mamra"],
    "ફરસાણ": ["farsan"],
    "નમકીન": ["namkeen"],
    "મીઠાઈ": ["sweet", "sweets"],
    "કાજુ": ["kaju", "cashew"],
    "પેડા": ["peda"],
    "ચેવડો": ["chevdo"],
    "ખમણ": ["khaman"],
    "ઢોકળા": ["dhokla"],

    "खाखरा": ["khakhra"],
    "कचौरी": ["kachori"],
    "मेथी": ["methi"],
    "बाजरी": ["bajri"],
    "जीरा": ["jeera"],
    "मसाला": ["masala"],
    "पापड़": ["papad"],
    "गांठिया": ["gathiya"],
    "चकली": ["chakli"],
    "अड़दिया": ["adadiya"],
    "भाखरी": ["bhakhri"],
    "अचार": ["achar", "pickle"],
    "सेव": ["sev"],
    "ममरा": ["mamra"],
    "नमकीन": ["namkeen"],
    "मिठाई": ["sweet", "sweets"],
    "काजू": ["kaju"],
    "पेड़ा": ["peda"],
    "ढोकला": ["dhokla"]
};


/* =========================================================
   12. AUTOMATIC GUJARATI TRANSLITERATION
========================================================= */

const SPELLING_MAP = {
    "kakhra": "khakhra",
    "khakhara": "khakhra",
    "khakra": "khakhra",
    "kachoree": "kachori",
    "ganthiya": "gathiya",
    "jira": "jeera",
    "bhakri": "bhakhri",
    "bajra": "bajri",
    "adadiyo": "adadiya"
};

const GUJARATI_CONSONANTS = {
    "ક":"k", "ખ":"kh", "ગ":"g", "ઘ":"gh", "ઙ":"ng",
    "ચ":"ch", "છ":"chh", "જ":"j", "ઝ":"jh", "ઞ":"ny",
    "ટ":"t", "ઠ":"th", "ડ":"d", "ઢ":"dh", "ણ":"n",
    "ત":"t", "થ":"th", "દ":"d", "ધ":"dh", "ન":"n",
    "પ":"p", "ફ":"ph", "બ":"b", "ભ":"bh", "મ":"m",
    "ય":"y", "ર":"r", "લ":"l", "વ":"v", "શ":"sh",
    "ષ":"sh", "સ":"s", "હ":"h", "ળ":"l"
};

const GUJARATI_VOWELS = {
    "અ":"a", "આ":"aa", "ઇ":"i", "ઈ":"ee",
    "ઉ":"u", "ઊ":"oo", "ઋ":"ri",
    "એ":"e", "ઐ":"ai", "ઓ":"o", "ઔ":"au"
};

const GUJARATI_MATRAS = {
    "ા":"aa", "િ":"i", "ી":"ee",
    "ુ":"u", "ૂ":"oo", "ૃ":"ri",
    "ે":"e", "ૈ":"ai", "ો":"o", "ૌ":"au"
};

function transliterateGujarati(input) {
    let output = "";
    const chars = Array.from(String(input || ""));

    for (let i = 0; i < chars.length; i++) {
        const ch = chars[i];

        if (GUJARATI_CONSONANTS[ch]) {
            output += GUJARATI_CONSONANTS[ch] + "a";
            continue;
        }

        if (GUJARATI_VOWELS[ch]) {
            output += GUJARATI_VOWELS[ch];
            continue;
        }

        if (GUJARATI_MATRAS[ch]) {
            if (output.endsWith("a")) {
                output = output.slice(0, -1);
            }

            output += GUJARATI_MATRAS[ch];
            continue;
        }

        if (ch === "્") {
            if (output.endsWith("a")) {
                output = output.slice(0, -1);
            }
            continue;
        }

        if (ch === "ં" || ch === "ઁ") {
            output += "n";
            continue;
        }

        if (ch === "ઃ") {
            output += "h";
            continue;
        }

        if (/[a-z0-9]/i.test(ch)) {
            output += ch.toLowerCase();
        }
    }

    return output;
}

function getTransliterationVariants(input) {
    const base = transliterateGujarati(input);

    if (!base) return [];

    const variants = new Set([base]);

    variants.add(base.replace(/aa/g, "a"));
    variants.add(base.replace(/ee/g, "i"));
    variants.add(base.replace(/oo/g, "u"));

    variants.add(
        base.replace(/aa/g, "a")
            .replace(/ee/g, "i")
            .replace(/oo/g, "u")
    );

    [...variants].forEach(word => {
        variants.add(word.replace(/ph/g, "f"));
        variants.add(word.replace(/v/g, "w"));
        variants.add(word.replace(/sh/g, "s"));
    });

    return [...variants].filter(Boolean);
}

function getSearchAlternatives(word) {
    word = normalizeSearch(word);

    const alternatives = new Set([word]);

    const corrected = SPELLING_MAP[word];

    if (corrected) {
        alternatives.add(corrected);
    }

    const aliases = SEARCH_ALIASES[word] || [];

    aliases.forEach(alias => {
        alternatives.add(normalizeSearch(alias));
    });

    getTransliterationVariants(word).forEach(variant => {
        alternatives.add(normalizeSearch(variant));
    });

    return [...alternatives].filter(Boolean);
}

function editDistance(a, b) {
    if (Math.abs(a.length - b.length) > 1) return 2;

    let previous = Array.from(
        { length: b.length + 1 },
        (_, i) => i
    );

    for (let i = 1; i <= a.length; i++) {
        const current = [i];

        for (let j = 1; j <= b.length; j++) {
            current[j] = Math.min(
                current[j - 1] + 1,
                previous[j] + 1,
                previous[j - 1] +
                (a[i - 1] === b[j - 1] ? 0 : 1)
            );
        }

        previous = current;
    }

    return previous[b.length];
}


/* =========================================================
   13. SMART SEARCH MATCH
========================================================= */

function smartSearchMatch(row, search) {
    const name = normalizeSearch(row[3]);
    const weight = normalizeSearch(row[4]);
    const category = normalizeSearch(row[1]);
    const subcategory = normalizeSearch(row[2]);

    const searchableText =
        `${name} ${weight} ${category} ${subcategory}`;

    const compactText = compactSearch(searchableText);
    const query = normalizeSearch(search);

    if (!query) return true;

    if (searchableText.includes(query)) return true;

    const compactQuery = compactSearch(query);

    if (compactText.includes(compactQuery)) return true;

    const alternatives = getSearchAlternatives(query);

    for (const alternative of alternatives) {
        if (
            searchableText.includes(alternative) ||
            compactText.includes(compactSearch(alternative))
        ) {
            return true;
        }
    }

    const queryWords = query.split(/\s+/).filter(Boolean);

    const productWords = searchableText
        .split(/\s+/)
        .filter(Boolean);

    return queryWords.every(queryWord => {
        const wordAlternatives =
            getSearchAlternatives(queryWord);

        const exactMatch = wordAlternatives.some(alternative => {
            return (
                searchableText.includes(alternative) ||
                compactText.includes(compactSearch(alternative))
            );
        });

        if (exactMatch) return true;

        const corrected =
            SPELLING_MAP[queryWord] || queryWord;

        if (corrected.length >= 5) {
            return productWords.some(productWord => {
                return (
                    productWord.length >= 5 &&
                    editDistance(corrected, productWord) <= 1
                );
            });
        }

        return false;
    });
}


/* =========================================================
   14. GET PRODUCT
========================================================= */

function getProduct(id) {
    return productMap.get(clean(id)) || null;
}


/* =========================================================
   15. PRODUCT SHARE
========================================================= */

async function shareProduct(id) {
    id = clean(id);

    const row = getProduct(id);

    if (!row) {
        alert("Product not found");
        return;
    }

    const product = clean(row[3]);
    const weight = clean(row[4]);
    const price = Number(row[5]) || 0;
    const image = clean(row[7]) || "placeholder.webp";

    const productUrl = new URL(
        "products.html?product=" + encodeURIComponent(id),
        window.location.href
    ).href;

    const websiteUrl = new URL(
        "index.html",
        window.location.href
    ).href;

    const message =
`✨ *JYOTI GRUH UDHYOG* ✨
━━━━━━━━━━━━━━━━━━

🛍️ *${product}*

⚖️ Weight : *${weight}*
💰 Price  : *₹${price}*

━━━━━━━━━━━━━━━━━━
🪔 *Jyoti Gruh Udhyog*
📍 Rajkot, Gujarat

❤️ Taste of Home in Every Bite

━━━━━━━━━━━━━━━━━━
📲 *Order / Enquiry*
📞 9712149344

🌐 *View This Product:*
${productUrl}

🏠 *Explore Our Full Collection:*
${websiteUrl}

🙏 Thank You for Supporting Us!
━━━━━━━━━━━━━━━━━━`;

    jyotiTrack("share", {
        method: "product_share",
        content_type: "product",
        item_id: id,
        item_name: product
    });

    if (navigator.share) {
        try {
            const imageUrl = new URL(
                image,
                window.location.href
            ).href;

            const response = await fetch(imageUrl);

            if (response.ok) {
                const blob = await response.blob();

                const extension =
                    blob.type.includes("png") ? "png" :
                    blob.type.includes("webp") ? "webp" : "jpg";

                const file = new File(
                    [blob],
                    "jyoti-product-" + id + "." + extension,
                    { type: blob.type || "image/jpeg" }
                );

                if (
                    navigator.canShare &&
                    navigator.canShare({ files: [file] })
                ) {
                    await navigator.share({
                        title: product + " | Jyoti Gruh Udhyog",
                        text: message,
                        files: [file]
                    });

                    return;
                }
            }
        } catch (error) {
            if (error.name === "AbortError") return;
            console.log("Image share error:", error);
        }

        try {
            await navigator.share({
                title: product + " | Jyoti Gruh Udhyog",
                text: message,
                url: productUrl
            });

            return;
        } catch (error) {
            if (error.name === "AbortError") return;
            console.log("Text share error:", error);
        }
    }

    window.open(
        "https://wa.me/?text=" + encodeURIComponent(message),
        "_blank"
    );
}


/* =========================================================
   16. PRODUCT CARD
========================================================= */

function createProductCard(row) {
    const id = clean(row[0]);
    const product = clean(row[3]);
    const weight = clean(row[4]);
    const price = Number(row[5]) || 0;
    const image = clean(row[7]) || "placeholder.webp";

    const item = cart.find(x => clean(x.id) === id);
    const qty = item ? Number(item.qty) : 0;

    let action = "";

    if (qty > 0) {
        action = `
            <div class="premium-quantity">

                <button class="premium-qty-btn"
                    onclick="changeQty('${id}',-1)">
                    −
                </button>

                <span class="premium-qty-number">
                    ${qty}
                </span>

                <button class="premium-qty-btn"
                    onclick="changeQty('${id}',1)">
                    +
                </button>

            </div>
        `;
    } else {
        action = `
            <button class="premium-add-btn"
                onclick="addToCart('${id}')">

                <span class="add-symbol">+</span>
                Add

            </button>
        `;
    }

    return `
        <article class="product-card premium-product-card">

            <div class="product-image-wrap">

                <img
                    class="group-product-image"
                    src="${image}"
                    alt="${product}"
                    loading="lazy"
                    decoding="async"
                    onclick="openImage('${image}')"
                    onerror="this.src='placeholder.webp'"
                >

            </div>

            <div class="product-info">

                <div class="product-category-label">
                    JYOTI GRUH UDHYOG
                </div>

                <h3 class="grouped-product-name">
                    ${product}
                </h3>

                <div class="product-meta">

                    <span class="product-weight">
                        ${weight}
                    </span>

                    <span class="product-dot">•</span>

                    <span class="product-price">
                        ₹${price}
                    </span>

                </div>

                <div class="product-action" id="cart-${id}">
                    ${action}
                </div>

                <button
                    class="share-product-btn"
                    type="button"
                    onclick="shareProduct('${id}')"
                >
                    ↗ Share Product
                </button>

            </div>

        </article>
    `;
}


/* =========================================================
   17. LOAD PRODUCTS
========================================================= */

function loadProducts(searchText) {
    const list = document.getElementById("productList");

    if (!list) return;

    const sharedProductId = clean(param("product"));

    const rawSearch = arguments.length > 0
        ? String(searchText || "")
        : param("search");

    const search = normalizeSearch(rawSearch);
    const searchLength = countSearchCharacters(rawSearch);

    const isSearching = searchLength >= 3;

    let products = isSearching
        ? getAllActiveProducts()
        : getFilteredProducts();

    if (sharedProductId) {
        products = products.filter(row =>
            clean(row[0]) === sharedProductId
        );
    }

    if (isSearching) {
        products = products.filter(row =>
            smartSearchMatch(row, search)
        );
    }

    const html = products.map(createProductCard);

    list.innerHTML = html.length
        ? html.join("")
        : `
            <div class="empty-search">

                <div class="empty-search-icon">🔍</div>

                <h3>No Products Found</h3>

                <p>
                    No products available.
                    Try another product name.
                </p>

            </div>
        `;

    const heading = document.querySelector(".section-title");

    if (heading) {
        const title = sharedProductId
            ? "Shared Product"
            : isSearching
                ? "Search Results"
                : "All Products";

        heading.innerHTML = `
            🛍️ ${title}
            <span class="product-count">${products.length}</span>
        `;
    }

    if (products.length > 0) {
        const items = products
            .map(row => jyotiAnalyticsItem(row))
            .filter(Boolean);

        if (sharedProductId && items.length === 1) {
            jyotiTrack("view_item", {
                currency: "INR",
                value: items[0].price,
                items: items
            });
        } else {
            jyotiTrack("view_item_list", {
                item_list_name: isSearching
                    ? "Search Results"
                    : "Jyoti Product Collection",

                ...(isSearching
                    ? { search_term: rawSearch }
                    : {}),

                items: items
            });
        }
    }
}


/* =========================================================
   18. SEARCH INPUT
========================================================= */

function initSearch() {
    const searchBox = document.getElementById("searchBox");

    if (!searchBox) return;

    let timer;
    let isComposing = false;

    const existingSearch = param("search");

    if (existingSearch) {
        searchBox.value = existingSearch;
    }

    function processSearch() {
        const value = searchBox.value.trim();

        const charCount = countSearchCharacters(value);

        if (charCount < 3) {
            if (document.getElementById("productList")) {
                loadProducts("");
            }
            return;
        }

        if (document.getElementById("productList")) {
            loadProducts(value);
        } else {
            window.location.href =
                "products.html?search=" +
                encodeURIComponent(value) +
                "&global=1";
        }
    }

    searchBox.addEventListener("compositionstart", function() {
        isComposing = true;
        clearTimeout(timer);
    });

    searchBox.addEventListener("compositionend", function() {
        isComposing = false;
        clearTimeout(timer);
        timer = setTimeout(processSearch, 300);
    });

    searchBox.addEventListener("input", function(event) {
        if (isComposing || event.isComposing) return;

        clearTimeout(timer);
        timer = setTimeout(processSearch, 300);
    });

    searchBox.addEventListener("keydown", function(event) {
        if (event.key === "Enter") {
            event.preventDefault();
            clearTimeout(timer);
            processSearch();
        }
    });
}


/* =========================================================
   19. CART BUTTON
========================================================= */

function updateCartButton() {
    const button = document.getElementById("viewCartBtn");
    const count = document.getElementById("cartCount");

    if (!button || !count) return;

    const total = cart.reduce(
        (sum, item) => sum + Number(item.qty || 0),
        0
    );

    button.style.display = total > 0 ? "flex" : "none";
    count.textContent = total;
}


/* =========================================================
   20. ADD TO CART
========================================================= */

function addToCart(id) {
    id = clean(id);

    const analyticsItem = jyotiAnalyticsItem(
        getProduct(id),
        1
    );

    if (analyticsItem) {
        jyotiTrack("add_to_cart", {
            currency: "INR",
            value: analyticsItem.price,
            items: [analyticsItem]
        });
    }

    const item = cart.find(p => clean(p.id) === id);

    if (item) {
        item.qty = Number(item.qty || 0) + 1;
    } else {
        cart.push({
            id: id,
            qty: 1
        });
    }

    saveCart();
    updateCartButton();
    updateProductAction(id);
}


/* =========================================================
   21. UPDATE PRODUCT ACTION
========================================================= */

function updateProductAction(id) {
    id = clean(id);

    const box = document.getElementById("cart-" + id);

    if (!box) return;

    const item = cart.find(p => clean(p.id) === id);
    const qty = item ? Number(item.qty) : 0;

    if (qty <= 0) {
        box.innerHTML = `
            <button class="premium-add-btn"
                onclick="addToCart('${id}')">

                <span class="add-symbol">+</span>
                Add

            </button>
        `;
        return;
    }

    box.innerHTML = `
        <div class="premium-quantity">

            <button class="premium-qty-btn"
                onclick="changeQty('${id}',-1)">
                −
            </button>

            <span class="premium-qty-number">
                ${qty}
            </span>

            <button class="premium-qty-btn"
                onclick="changeQty('${id}',1)">
                +
            </button>

        </div>
    `;
}


/* =========================================================
   22. CHANGE QUANTITY
========================================================= */

function changeQty(id, change) {
    id = clean(id);

    const item = cart.find(p => clean(p.id) === id);

    if (!item) {
        if (Number(change) > 0) {
            cart.push({
                id: id,
                qty: 1
            });
        }
    } else {
        item.qty = Number(item.qty) + Number(change);

        if (item.qty <= 0) {
            cart = cart.filter(p => clean(p.id) !== id);
        }
    }

    saveCart();
    updateCartButton();
    updateProductAction(id);
    loadCart();
}


/* =========================================================
   23. CART PAGE
========================================================= */

function loadCart() {
    const list = document.getElementById("cartList");

    if (!list) return;

    if (cart.length === 0) {
        list.innerHTML = `
            <div class="empty-cart">

                <div class="empty-cart-icon">🛒</div>

                <h2>Your Cart is Empty</h2>

            </div>
        `;

        if (window.location.pathname.includes("cart.html")) {
            jyotiTrack("view_cart", {
                currency: "INR",
                value: 0,
                items: []
            });
        }

        updateCartButton();
        return;
    }

    let total = 0;
    const html = [];

    cart.forEach(item => {
        const row = getProduct(item.id);

        if (!row) return;

        const product = clean(row[3]);
        const weight = clean(row[4]);
        const price = Number(row[5]) || 0;
        const image = clean(row[7]) || "placeholder.webp";
        const qty = Number(item.qty) || 0;

        const itemTotal = price * qty;

        total += itemTotal;

        html.push(`
            <div class="cart-item">

                <img
                    src="${image}"
                    alt="${product}"
                    onerror="this.src='placeholder.webp'"
                >

                <div class="cart-info">

                    <h3>${product}</h3>

                    <p>${weight}</p>

                    <div class="cart-price">
                        ₹${price} × ${qty} = ₹${itemTotal}
                    </div>

                    <div class="qty-box">

                        <button class="qty-btn"
                            onclick="changeQty('${item.id}',-1)">
                            −
                        </button>

                        <span class="qty-number">
                            ${qty}
                        </span>

                        <button class="qty-btn"
                            onclick="changeQty('${item.id}',1)">
                            +
                        </button>

                    </div>

                </div>

            </div>
        `);
    });

    html.push(`
        <div class="cart-total">

            <h2>Grand Total</h2>

            <div class="total-price">
                ₹${total}
            </div>

            <button class="whatsapp-btn"
                onclick="orderWhatsApp()">

                📲 Order on WhatsApp

            </button>

        </div>
    `);

    list.innerHTML = html.join("");

    if (window.location.pathname.includes("cart.html")) {
        const analyticsItems = cart
            .map(item =>
                jyotiAnalyticsItem(
                    getProduct(item.id),
                    item.qty
                )
            )
            .filter(Boolean);

        jyotiTrack("view_cart", {
            currency: "INR",
            value: total,
            items: analyticsItems
        });
    }

    updateCartButton();
}


/* =========================================================
   24. WHATSAPP ORDER
========================================================= */

async function orderWhatsApp() {
    if (cart.length === 0) return;

    const checkoutItems = cart
        .map(item =>
            jyotiAnalyticsItem(
                getProduct(item.id),
                item.qty
            )
        )
        .filter(Boolean);

    const checkoutValue = checkoutItems.reduce(
        (sum, item) =>
            sum + item.price * item.quantity,
        0
    );

    jyotiTrack("begin_checkout", {
        currency: "INR",
        value: checkoutValue,
        items: checkoutItems
    });

    jyotiTrack("whatsapp_order_click", {
        currency: "INR",
        value: checkoutValue,
        items: checkoutItems
    });

    let total = 0;

    let message =
`🛒 *Jyoti Gruh Udhyog*

નવો ઓર્ડર

`;

    cart.forEach(item => {
        const row = getProduct(item.id);

        if (!row) return;

        const product = clean(row[3]);
        const weight = clean(row[4]);
        const price = Number(row[5]) || 0;
        const qty = Number(item.qty) || 0;

        const itemTotal = price * qty;

        total += itemTotal;

        message +=
`📦 ${product}
⚖️ ${weight}
💰 ₹${price} × ${qty} = ₹${itemTotal}

`;
    });

    message +=
`💵 *Total: ₹${total}*

🙏 આભાર`;

    window.open(
        "https://wa.me/919712149344?text=" +
        encodeURIComponent(message),
        "_blank"
    );

    cart = [];

    saveCart();
    updateCartButton();
    loadCart();
    loadProducts();
}


/* =========================================================
   25. IMAGE MODAL
========================================================= */

function openImage(src) {
    const modal = document.getElementById("imageModal");
    const image = document.getElementById("zoomImage");

    if (!modal || !image) return;

    image.src = src;
    modal.classList.add("show");
}

function closeImage() {
    const modal = document.getElementById("imageModal");

    if (modal) {
        modal.classList.remove("show");
    }
}


/* =========================================================
   26. WELCOME SPEAKER
========================================================= */

function jyotiSpeak(text) {
    if (!("speechSynthesis" in window)) {
        alert("આ બ્રાઉઝરમાં Voice Speaker ઉપલબ્ધ નથી.");
        return;
    }

    window.speechSynthesis.cancel();

    const speech = new SpeechSynthesisUtterance(text);

    speech.lang = "gu-IN";
    speech.rate = 0.88;
    speech.pitch = 1;
    speech.volume = 1;

    window.speechSynthesis.speak(speech);
}

function jyotiWelcomeVoice() {
    jyotiSpeak(
        "જ્યોતિ ગૃહ ઉદ્યોગમાં તમારું સ્વાગત છે. " +
        "અહીં તમને મળશે ઘરના બનાવેલા ખાખરા, " +
        "નમકીન, અથાણા અને મીઠાઈ તેમજ " +
        "દરેક સિટીના ફેમસ નાસ્તા."
    );
}


/* =========================================================
   27. GUJARATI VOICE SEARCH
========================================================= */

let jyotiRecognition = null;
let jyotiListening = false;

function cleanVoiceQuery(text) {
    let query = normalizeSearch(text);

    const removeWords = [
        "બતાવો",
        "દેખાડો",
        "શોધો",
        "જોઈએ",
        "મળશે",
        "બતાવશો",
        "કૃપા કરીને",
        "મને",
        "મારે",
        "છે",
        "ના",
        "નું",
        "ની",
        "નો",
        "વાળા",
        "વાળી",
        "પ્રોડક્ટ",
        "સામાન",
        "કયો",
        "કઈ",
        "ક્યાં"
    ];

    removeWords.forEach(word => {
        const escaped = normalizeSearch(word).replace(
            /[.*+?^${}()|[\]\\]/g,
            "\\$&"
        );

        query = query.replace(
            new RegExp("(^|\\s)" + escaped + "(?=\\s|$)", "g"),
            " "
        );
    });

    return query.replace(/\s+/g, " ").trim();
}

function findVoiceSearchResult(text) {
    const query = cleanVoiceQuery(text);

    if (countSearchCharacters(query) < 3) {
        return { query, products: [] };
    }

    const products = getAllActiveProducts().filter(row => {
        return smartSearchMatch(row, query);
    });

    return { query, products };
}

function jyotiVoiceSearch(text) {
    const result = findVoiceSearchResult(text);
    const query = result.query;

    const status = document.getElementById("jyotiVoiceStatus");
    const searchBox = document.getElementById("searchBox");

    if (!query || countSearchCharacters(query) < 3) {
        if (status) {
            status.textContent = "ફરીથી પ્રોડક્ટનું નામ બોલો";
        }

        jyotiSpeak("કૃપા કરીને પ્રોડક્ટનું નામ ફરીથી બોલો.");
        return;
    }

    if (result.products.length === 0) {
        if (status) {
            status.textContent = "પ્રોડક્ટ મળી નથી";
        }

        jyotiSpeak(
            "માફ કરશો, આ પ્રોડક્ટ મળી નથી. " +
            "કૃપા કરીને પ્રોડક્ટનું નામ ફરીથી બોલો."
        );

        return;
    }

    if (searchBox) {
        searchBox.value = query;
    }

    jyotiTrack("voice_search", {
        search_term: query,
        result_count: result.products.length
    });

    if (document.getElementById("productList")) {
        loadProducts(query);
    } else {
        window.location.href =
            "products.html?search=" +
            encodeURIComponent(query) +
            "&global=1";
    }

    if (status) {
        status.textContent =
            result.products.length + " પ્રોડક્ટ મળી";
    }

    jyotiSpeak(
        "તમારા માટે " + query +
        " ની " + result.products.length +
        " પ્રોડક્ટ મળી છે."
    );
}


/* =========================================================
   28. INITIALIZE VOICE ASSISTANT
========================================================= */

function initVoiceAssistant() {
    const mic = document.getElementById("jyotiMicBtn");
    const speaker = document.getElementById("jyotiSpeakBtn");
    const status = document.getElementById("jyotiVoiceStatus");

    if (speaker) {
        speaker.addEventListener("click", function() {
            jyotiWelcomeVoice();
        });
    }

    if (!mic) return;

    const SpeechRecognition =
        window.SpeechRecognition ||
        window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
        mic.disabled = true;

        if (status) {
            status.textContent = "આ બ્રાઉઝરમાં Voice Search નથી";
        }

        return;
    }

    jyotiRecognition = new SpeechRecognition();

    jyotiRecognition.lang = "gu-IN";
    jyotiRecognition.continuous = false;
    jyotiRecognition.interimResults = false;
    jyotiRecognition.maxAlternatives = 5;

    mic.addEventListener("click", function() {
        if (jyotiListening) {
            jyotiRecognition.stop();
            return;
        }

        try {
            window.speechSynthesis.cancel();

            if (status) {
                status.textContent = "માઇક ચાલુ થઈ રહ્યો છે...";
            }

            jyotiRecognition.start();

        } catch (error) {
            console.log("Voice Start Error:", error);

            if (status) {
                status.textContent = "ફરી પ્રયાસ કરો";
            }
        }
    });

    jyotiRecognition.onstart = function() {
        jyotiListening = true;
        mic.classList.add("listening");

        if (status) {
            status.textContent = "હું સાંભળી રહ્યો છું...";
        }
    };

    jyotiRecognition.onresult = function(event) {
        const alternatives = event.results[0];

        let bestTranscript = "";
        let bestCount = -1;

        for (let i = 0; i < alternatives.length; i++) {
            const transcript = cleanVoiceQuery(
                alternatives[i].transcript
            );

            if (!transcript) continue;

            const match = findVoiceSearchResult(transcript);

            if (match.products.length > bestCount) {
                bestCount = match.products.length;
                bestTranscript = transcript;
            }
        }

        if (!bestTranscript) {
            if (status) {
                status.textContent = "ફરીથી બોલો";
            }

            jyotiSpeak(
                "કૃપા કરીને પ્રોડક્ટનું નામ ફરીથી બોલો."
            );

            return;
        }

        jyotiVoiceSearch(bestTranscript);
    };

    jyotiRecognition.onerror = function(event) {
        console.log("Voice Error:", event.error);

        if (!status) return;

        if (event.error === "not-allowed") {
            status.textContent = "માઇકની પરવાનગી આપો";
        } else if (event.error === "no-speech") {
            status.textContent = "તમારો અવાજ સંભળાયો નથી";
        } else if (event.error === "network") {
            status.textContent = "ઇન્ટરનેટ તપાસો";
        } else {
            status.textContent = "ફરી પ્રયાસ કરો";
        }
    };

    jyotiRecognition.onend = function() {
        jyotiListening = false;
        mic.classList.remove("listening");
    };
}


/* =========================================================
   29. INITIALIZE WEBSITE
========================================================= */

async function initializePage() {
    console.log("Jyoti Gruh Udhyog V49 START");

    try {
        await loadData();

        jyotiTrackPageView();

        loadCategories();
        loadSubCategories();
        loadProducts();
        loadCart();

        updateCartButton();

        initSearch();
        initVoiceAssistant();

        console.log("Jyoti V49 READY");

    } catch (error) {
        console.error("Jyoti V49 ERROR:", error);
    }
}


/* =========================================================
   30. DOM READY
========================================================= */

if (document.readyState === "loading") {
    document.addEventListener(
        "DOMContentLoaded",
        initializePage
    );
} else {
    initializePage();
}

console.log("Jyoti Gruh Udhyog API V49 Loaded");
