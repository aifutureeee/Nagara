const { buildAdvice } = require("./advice");
const {
  daysLabel,
  formatINR,
  formatLongDate,
  formatWarrantyLength,
  nextMonthPrefix,
} = require("./dates");

const BRANDS = [
  ["blue star", "Blue Star"],
  ["oneplus", "OnePlus"],
  ["whirlpool", "Whirlpool"],
  ["panasonic", "Panasonic"],
  ["samsung", "Samsung"],
  ["godrej", "Godrej"],
  ["lenovo", "Lenovo"],
  ["xiaomi", "Xiaomi"],
  ["realme", "realme"],
  ["motorola", "Motorola"],
  ["hitachi", "Hitachi"],
  ["crompton", "Crompton"],
  ["philips", "Philips"],
  ["nothing", "Nothing"],
  ["carrier", "Carrier"],
  ["siemens", "Siemens"],
  ["toshiba", "Toshiba"],
  ["voltas", "Voltas"],
  ["daikin", "Daikin"],
  ["bosch", "Bosch"],
  ["haier", "Haier"],
  ["redmi", "Redmi"],
  ["apple", "Apple"],
  ["sony", "Sony"],
  ["dell", "Dell"],
  ["asus", "ASUS"],
  ["acer", "Acer"],
  ["oppo", "OPPO"],
  ["vivo", "vivo"],
  ["lloyd", "Lloyd"],
  ["bajaj", "Bajaj"],
  ["nokia", "Nokia"],
  ["ifb", "IFB"],
  ["lg", "LG"],
  ["hp", "HP"],
];

const MONTHS = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  sept: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

function normalize(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/₹/g, " rs ")
    .replace(/\ba\/c\b/g, " ac ")
    .replace(/[^a-z0-9.'/,\s-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchBrand(text) {
  const ordered = [...BRANDS].sort((a, b) => b[0].length - a[0].length);
  for (const [needle, label] of ordered) {
    const pattern = new RegExp(`\\b${escapeRegex(needle).replace(/\\ /g, "\\s+")}\\b`, "i");
    if (pattern.test(text)) return label;
  }
  if (/\biphones?\b|\bmacbooks?\b/.test(text)) return "Apple";
  if (/\bgalaxy\b/.test(text)) return "Samsung";
  if (/\bbravia\b/.test(text)) return "Sony";
  if (/\bnord\b/.test(text)) return "OnePlus";
  return null;
}

function matchCategory(text, loose = false) {
  if (/\bwashing\s*machines?\b|\bwasher\b|\bwashin\b/.test(text)) return "washing_machine";
  if (/\bair\s*conditioners?\b|\bacs?\b|\bsplit\s+ac\b/.test(text)) return "air_conditioner";
  if (/\brefrigerators?\b|\bfridges?\b|\brefrig\b/.test(text)) return "refrigerator";
  if (/\btelevisions?\b|\btelevison\b|\btvs?\b/.test(text)) return "television";
  if (/\blaptops?\b|\bnotebooks?\b/.test(text)) return "laptop";
  if (/\bsmart\s*phones?\b|\bphones?\b|\bmobiles?\b/.test(text)) return "phone";
  if (!loose) return null;
  if (/\biphones?\b|\bgalaxy\b|\bnord\b|\bpixel\b/.test(text)) return "phone";
  if (/\bmacbooks?\b|\binspiron\b/.test(text)) return "laptop";
  if (/\bbravia\b/.test(text)) return "television";
  return null;
}

function matchPrice(text) {
  const lakh = text.match(/\b(\d+(?:\.\d+)?)\s*lakhs?\b/);
  if (lakh) return Math.round(Number(lakh[1]) * 100000);

  const withCurrency = text.match(/\b(?:rs\.?|inr|rupees?)\s*([\d,]+(?:\.\d+)?)/);
  if (withCurrency) return Math.round(Number(withCurrency[1].replace(/,/g, "")));

  const trailing = text.match(/\b([\d,]{3,9}(?:\.\d+)?)\s*(?:rupees|rs\.?|inr)\b/);
  if (trailing) return Math.round(Number(trailing[1].replace(/,/g, "")));

  const labelled = text.match(/\b(?:price|cost|costs|costing|priced)\s*(?:is|of|at)?\s*(?:rs\.?|inr|rupees?)?\s*([\d,]{3,9})\b/);
  if (labelled) return Math.round(Number(labelled[1].replace(/,/g, "")));

  const forNumber = text.match(/\b(?:for|at)\s+(?:rs\.?|inr|rupees?)?\s*([\d,]{4,9})\b/);
  if (forNumber) return Math.round(Number(forNumber[1].replace(/,/g, "")));

  const thousands = text.match(/\b(\d+(?:\.\d+)?)\s*k\b/);
  if (thousands && !(thousands[1] === "4" && /\b(tv|television)\b/.test(text))) {
    const value = Math.round(Number(thousands[1]) * 1000);
    if (value >= 1000 && value <= 100000000) return value;
  }

  return null;
}

function matchWarrantyMonths(text) {
  const year = text.match(/\b(\d+)\s*(?:year|years|yr|yrs)\b(?!\s*ago)/);
  const month = text.match(/\b(\d+)\s*(?:month|months)\b(?!\s*ago)/);
  if (year && /\bwarrant|\bcover|\bguarantee|\bgarantee/.test(text)) return Number(year[1]) * 12;
  if (month && /\bwarrant|\bcover|\bguarantee|\bgarantee/.test(text) && !year) return Number(month[1]);
  if (year && !/\bago\b/.test(text)) return Number(year[1]) * 12;
  return null;
}

function isoFromParts(year, month, day) {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date.toISOString().slice(0, 10);
}

function matchDate(text, today) {
  const { addDaysISO, addMonthsISO } = require("./dates");
  if (/\btoday\b/.test(text)) return today;
  if (/\byesterday\b/.test(text)) return addDaysISO(today, -1);
  if (/\blast week\b/.test(text)) return addDaysISO(today, -7);
  if (/\blast month\b/.test(text)) return addMonthsISO(today, -1);
  if (/\blast year\b/.test(text)) return addMonthsISO(today, -12);

  const ago = text.match(/\b(\d+)\s*(day|days|week|weeks|month|months|year|years)\s*ago\b/);
  if (ago) {
    const count = Number(ago[1]);
    const unit = ago[2];
    if (unit.startsWith("day")) return addDaysISO(today, -count);
    if (unit.startsWith("week")) return addDaysISO(today, -count * 7);
    if (unit.startsWith("month")) return addMonthsISO(today, -count);
    return addMonthsISO(today, -count * 12);
  }

  const numeric = text.match(/\b(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})\b/);
  if (numeric) {
    let day = Number(numeric[1]);
    let month = Number(numeric[2]);
    let year = Number(numeric[3]);
    if (year < 100) year += 2000;
    if (month > 12 && day <= 12) {
      const swap = day;
      day = month;
      month = swap;
    }
    return isoFromParts(year, month, day);
  }

  const dayMonth = text.match(/\b(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+(\d{4})\b/);
  if (dayMonth) return isoFromParts(Number(dayMonth[3]), MONTHS[dayMonth[2]], Number(dayMonth[1]));

  const monthYear = text.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+(\d{4})\b/);
  if (monthYear) return isoFromParts(Number(monthYear[2]), MONTHS[monthYear[1]], 1);

  return null;
}

function matchSerial(original) {
  const match = String(original || "").match(/serial(?:\s*number)?\s*(?:is|:|=)?\s*([A-Za-z0-9-]{4,})/i);
  return match ? match[1] : null;
}

function titleModel(value) {
  const titled = value
    .split(" ")
    .filter(Boolean)
    .map((word) => {
      if (/^\d/.test(word)) return word;
      if (word.length <= 4 && /\d/.test(word)) return word.toUpperCase();
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ");
  return titled.replace(/\bInch\b/g, "inch");
}

function matchModel(text, known) {
  let words = text;
  words = words.replace(/serial(?:\s*number)?\s*(?:is|:|=)?\s*[a-z0-9-]{4,}/g, " ");
  words = words.replace(/\b\d+\s*(?:year|years|yr|yrs|month|months)\b(?:\s*warranty)?/g, " ");
  words = words.replace(/\b\d+\s*(?:day|days|week|weeks|month|months|year|years)\s*ago\b/g, " ");
  words = words.replace(/\b(?:rs\.?|inr|rupees?)\s*[\d,]+(?:\.\d+)?/g, " ");
  words = words.replace(/\b[\d,]+(?:\.\d+)?\s*(?:rs\.?|inr|rupees?|lakhs?)\b/g, " ");
  words = words.replace(/\b(?:price|cost|costs|costing|priced)\s*(?:is|of|at)?\s*[\d,]+\b/g, " ");
  words = words.replace(/\b(?:for|at)\s+[\d,]{4,}\b/g, " ");
  words = words.replace(/\b\d+(?:\.\d+)?\s*k\b/g, " ");
  words = words.replace(/\b(bought|purchased|on|dated)\s+(today|yesterday)\b/g, " ");
  words = words.replace(/\b(today|yesterday|last week|last month|last year)\b/g, " ");
  words = words.replace(/\b\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}\b/g, " ");
  words = words.replace(/\b\d{1,2}\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+\d{4}\b/g, " ");
  words = words.replace(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+\d{4}\b/g, " ");
  if (known.brand) {
    words = words.replace(new RegExp(`\\b${escapeRegex(known.brand.toLowerCase())}\\b`, "g"), " ");
  }
  words = words.replace(/\bwashing\s*machines?\b|\bwashers?\b|\bwashin\b|\bair\s*conditioners?\b|\bacs?\b|\brefrigerators?\b|\bfridges?\b|\brefrig\b|\btelevisions?\b|\btelevison\b|\btvs?\b|\blaptops?\b|\bmacbooks?\b|\bnotebooks?\b|\bsmart\s*phones?\b|\bphones?\b|\bmobiles?\b|\biphones?\b/g, " ");
  words = words.replace(/\b(add|save|register|record|insert|my|our|new|a|an|the|please|kindly|with|for|and|of|is|it|to|into|home|household|product|products|bought|purchased|buy|warranty|guarantee|cover|serial|number|price|cost)\b/g, " ");
  words = words.replace(/[^a-z0-9.+ ]+/g, " ").replace(/\s+/g, " ").trim();
  if (!words) return null;
  return titleModel(words);
}

function extractProduct(original, today) {
  const text = normalize(original);
  const found = {};
  const brand = matchBrand(text);
  const category = matchCategory(text, true);
  const purchasePrice = matchPrice(text);
  const warrantyMonths = matchWarrantyMonths(text);
  const purchaseDate = matchDate(text, today);
  const serialNumber = matchSerial(original);
  if (brand) found.brand = brand;
  if (category) found.category = category;
  if (purchasePrice != null && purchasePrice >= 0 && purchasePrice <= 100000000) found.purchasePrice = purchasePrice;
  if (warrantyMonths != null && warrantyMonths >= 0 && warrantyMonths <= 180) found.warrantyMonths = warrantyMonths;
  if (purchaseDate) found.purchaseDate = purchaseDate;
  if (serialNumber) found.serialNumber = serialNumber;
  const model = matchModel(text, { brand });
  if (model) found.model = model;
  return found;
}

function mergeDraft(draft, extracted) {
  const next = { ...(draft || {}) };
  for (const [key, value] of Object.entries(extracted || {})) {
    if (value !== undefined && value !== null && value !== "") next[key] = value;
  }
  return next;
}

function toSpeech(reply) {
  const clean = reply.replace(/\s+/g, " ").trim();
  if (clean.length <= 380) return clean;
  return `${clean.slice(0, 360).replace(/\s+\S*$/, "")}. The rest is on the screen.`;
}

function result(partial) {
  const reply = partial.reply;
  return {
    reply,
    speech: partial.speech || toSpeech(reply),
    suggestions: partial.suggestions || [
      "Which of my warranties expire next month?",
      "What do I own?",
      "My washing machine is leaking. What should I do?",
    ],
    pending: partial.pending === undefined ? null : partial.pending,
    effects: partial.effects || [],
    highlightProductIds: partial.highlightProductIds || [],
    highlightCentreQuery: partial.highlightCentreQuery || null,
  };
}

function isAddIntent(text) {
  return /\b(add|bought|purchased|register|record)\b/.test(text) && Boolean(matchCategory(text, true) || matchBrand(text) || /\b(product|appliance|device)\b/.test(text));
}

function isWarrantyQuestion(text) {
  if (isAddIntent(text)) return false;
  return /\bwarrant|\bwarrent|\bguarantee|\bgarantee|\bexpir|\bamc\b|\bcovered\b/.test(text);
}

function looksLikeProblem(text) {
  return /leak|not cooling|no cool|not working|isn't working|is not working|broken|won't|does not|doesn't|issue|problem|noise|smell|heating|battery|display|screen|drain|error|smoke|spark|warm air|dripping|shaking|loud|rattle|charge/.test(text);
}

function isAffirmative(text) {
  return /^(yes|yeah|yep|yup|ok|okay|sure|please do|do it|go ahead|confirm)\b/.test(text)
    || /\b(raise|create|book|log|make)\b.*\brepair\b/.test(text)
    || /\brepair request\b/.test(text);
}

function isNegative(text) {
  return text === "no" || /^(no thanks|nope|cancel|stop|never mind|nevermind|don't|do not)\b/.test(text);
}

function isListIntent(text) {
  return /what do i own|my products|list (my )?(products|appliances)|show (me )?(my )?(products|appliances|devices)|what('s| is) in my (home|house)/.test(text);
}

function isServiceIntent(text) {
  return /service centres?|service centers?|sample centres|sample centers|repair shops?|authori[sz]ed centres?|authori[sz]ed centers?/.test(text);
}

function isHelp(text) {
  return /what can you do|how do i use|how does (this|nagara) work|^help\b/.test(text);
}

function isGreeting(text) {
  return /^(hi|hello|hey|namaste|good morning|good evening|good afternoon)\b/.test(text);
}

function matchOwnedProducts(text, products) {
  const category = matchCategory(text, false);
  const brand = matchBrand(text);
  let pool = products;
  if (category) pool = pool.filter((product) => product.category === category);
  if (brand) pool = pool.filter((product) => product.brand.toLowerCase() === brand.toLowerCase());
  if (!category && !brand) {
    pool = products.filter((product) => {
      const model = product.model.toLowerCase();
      const name = product.displayName.toLowerCase();
      return (model.length > 3 && text.includes(model)) || text.includes(name);
    });
  }
  return pool;
}

function describeWarranty(product) {
  return `${product.displayName} — ends ${formatLongDate(product.warrantyExpiry)} (${daysLabel(product.daysLeft)})`;
}

function finishAdd(draft, today) {
  const missing = [];
  if (!draft.category) missing.push("what it is (phone, laptop, television, refrigerator, washing machine, or air conditioner)");
  if (!draft.brand) missing.push("the brand");
  if (missing.length) {
    const example = draft.category === "television"
      ? "Samsung 55 inch, bought today for ₹62,000, with 2 years warranty"
      : "the brand, model, price, and warranty";
    return result({
      reply: `I can add this to your home. I still need ${missing.join(" and ")}. For example: ${example}.`,
      pending: { type: "add_product", draft },
      suggestions: ["Samsung television bought today for ₹62,000 with 2 year warranty"],
    });
  }

  const data = {
    brand: draft.brand,
    category: draft.category,
    model: draft.model || "Not specified",
    purchaseDate: draft.purchaseDate || today,
    warrantyMonths: draft.warrantyMonths == null ? 12 : draft.warrantyMonths,
    purchasePrice: draft.purchasePrice == null ? null : draft.purchasePrice,
    serialNumber: draft.serialNumber || null,
    notes: draft.notes || null,
  };
  const assumptions = [];
  if (!draft.model) assumptions.push("I left the model as “Not specified”. You can edit it on the product page.");
  if (!draft.purchaseDate) assumptions.push("I set the purchase date to today because I didn't hear one.");
  if (draft.warrantyMonths == null) assumptions.push("I set the warranty to 12 months because I didn't hear a duration. Change it if the bill says something else.");

  const priceText = data.purchasePrice == null ? "I left the price blank." : `Price: ${formatINR(data.purchasePrice)}.`;
  const extra = assumptions.length ? ` ${assumptions.join(" ")}` : "";
  return result({
    reply: `I've added your ${data.brand} ${data.model} to the home. ${priceText} Warranty: ${formatWarrantyLength(data.warrantyMonths)}, starting ${formatLongDate(data.purchaseDate)}.${extra} You can change any of this on the product page.`,
    effects: [{ op: "create_product", data }],
    pending: null,
    suggestions: ["Which of my warranties expire next month?", "What do I own?"],
  });
}

function warrantyAnswer(text, products, today) {
  let window = "summary";
  if (/next month/.test(text)) window = "next_month";
  else if (/this month/.test(text)) window = "this_month";
  else if (/soon|expiring|coming up|within (a|one|1) month|30 days|next 30/.test(text)) window = "soon";
  else if (/still (under|in) warranty|under warranty|still covered|in warranty/.test(text)) window = "in_warranty";
  else if (/expired|already ended|run out|lapsed|no longer covered/.test(text)) window = "expired";
  else if (/\bactive\b/.test(text)) window = "active";

  const category = matchCategory(text, false);
  const scoped = category ? products.filter((product) => product.category === category) : products;
  const prefix = nextMonthPrefix(today);
  let chosen = scoped;
  let title = "Here is the warranty picture.";

  if (window === "next_month") {
    chosen = scoped.filter((product) => product.warrantyExpiry.startsWith(prefix));
    title = "These warranties end next month:";
  } else if (window === "this_month") {
    chosen = scoped.filter((product) => product.warrantyExpiry.startsWith(today.slice(0, 7)));
    title = "These warranties end this month:";
  } else if (window === "soon") {
    chosen = scoped.filter((product) => product.warrantyStatus === "expiring");
    title = "These warranties end within 30 days:";
  } else if (window === "expired") {
    chosen = scoped.filter((product) => product.warrantyStatus === "expired");
    title = "These warranties have already ended:";
  } else if (window === "in_warranty") {
    chosen = scoped.filter((product) => product.warrantyStatus !== "expired");
    title = "These products are still under warranty:";
  } else if (window === "active") {
    chosen = scoped.filter((product) => product.warrantyStatus === "active");
    title = "These still have more than 30 days of warranty:";
  } else {
    const active = scoped.filter((product) => product.warrantyStatus === "active").length;
    const expiring = scoped.filter((product) => product.warrantyStatus === "expiring");
    const expired = scoped.filter((product) => product.warrantyStatus === "expired").length;
    const lines = [
      `In warranty, with more than 30 days left: ${active}.`,
      `Ending within 30 days: ${expiring.length}.`,
      `Already expired: ${expired}.`,
    ];
    if (expiring.length) {
      lines.push("", "Ending soon:", ...expiring.map(describeWarranty));
    }
    return result({
      reply: lines.join("\n"),
      highlightProductIds: expiring.map((product) => product.id),
      suggestions: ["Which of my warranties expire next month?", "Which warranties have expired?"],
    });
  }

  if (!chosen.length) {
    const upcoming = scoped
      .filter((product) => product.daysLeft >= 0)
      .sort((a, b) => a.daysLeft - b.daysLeft)[0];
    const follow = upcoming ? ` The next one to watch is ${describeWarranty(upcoming)}.` : " Every saved warranty has already ended.";
    return result({
      reply: `None of your warranties match that.${follow}`,
      highlightProductIds: upcoming ? [upcoming.id] : [],
      suggestions: ["Which warranties are still under warranty?", "What do I own?"],
    });
  }

  const alsoSoon = window === "active"
    ? scoped.filter((product) => product.warrantyStatus === "expiring")
    : [];
  const extra = alsoSoon.length
    ? `\n\nAlso ending within 30 days:\n${alsoSoon.map(describeWarranty).join("\n")}`
    : "";
  return result({
    reply: `${title}\n${chosen.map(describeWarranty).join("\n")}${extra}`,
    highlightProductIds: [...chosen, ...alsoSoon].map((product) => product.id),
    suggestions: ["Which warranties have expired?", "What do I own?"],
  });
}

function repairAdvice(product, problem) {
  const steps = buildAdvice(problem, product, product.warrantyStatus);
  const numbered = steps.map((step, index) => `${index + 1}. ${step}`).join("\n");
  return result({
    reply: `This sounds like your ${product.displayName}.\n\nWhat I would do:\n${numbered}\n\nI have not saved a repair request yet. Say “raise a repair request” and I will. Saving it only tracks the job in Nagara. It does not call a service centre.`,
    pending: { type: "repair", draft: { productId: product.id, problem } },
    highlightProductIds: [product.id],
    suggestions: ["Raise a repair request", "Show sample service centres"],
  });
}

function startRepair(text, products) {
  const matches = matchOwnedProducts(text, products);
  const problem = text;
  if (matches.length === 0) {
    return result({
      reply: "I can help with a repair, but I couldn't tell which product you mean. Try “my Voltas air conditioner is not cooling” or “my washing machine is leaking”.",
      suggestions: ["My washing machine is leaking. What should I do?", "My air conditioner is not cooling"],
    });
  }
  if (matches.length > 1) {
    return result({
      reply: `I found more than one match: ${matches.map((product) => product.displayName).join(", ")}. Which one has the problem?`,
      pending: { type: "choose_product", draft: { problem, candidateIds: matches.map((product) => product.id) } },
      suggestions: matches.slice(0, 3).map((product) => `My ${product.displayName} has the problem`),
    });
  }
  return repairAdvice(matches[0], problem);
}

function savedRepairReply(product) {
  return result({
    reply: `I've saved a repair request for your ${product.displayName}. The status is “Request saved”. Open it in Repairs to follow the steps and update the demo status. Nagara does not contact a real service centre.`,
    effects: [{ op: "create_repair", data: { productId: product.id, problem: "" } }],
    pending: null,
    highlightProductIds: [product.id],
    suggestions: ["Show sample service centres", "Which warranties expire soon?"],
  });
}

function createFromPendingRepair(pending, products) {
  const draft = pending.draft || {};
  const product = products.find((item) => item.id === draft.productId);
  if (!product || !draft.problem) {
    return result({
      reply: "I still need the product and the problem before I can save a repair request.",
      pending: null,
    });
  }
  const answer = savedRepairReply(product);
  answer.effects = [{ op: "create_repair", data: { productId: product.id, problem: draft.problem } }];
  return answer;
}

function productSummary(product) {
  const price = product.purchasePrice == null ? "Price not added." : `Bought for ${formatINR(product.purchasePrice)}.`;
  const serial = product.serialNumber ? ` Serial number: ${product.serialNumber}.` : " No serial number saved.";
  return result({
    reply: `${product.displayName} is your ${product.categoryLabel.toLowerCase()}. You bought it on ${formatLongDate(product.purchaseDate)}. ${price} Warranty: ${formatWarrantyLength(product.warrantyMonths)}, ending ${formatLongDate(product.warrantyExpiry)} (${daysLabel(product.daysLeft)}).${serial}`,
    highlightProductIds: [product.id],
    suggestions: ["Which of my warranties expire next month?", "Show sample service centres"],
  });
}

function interpret(message, ctx) {
  const original = String(message || "").trim();
  const text = normalize(original);
  const today = ctx.today;
  const products = ctx.products || [];
  const household = ctx.household || { name: "your household", city: "Bengaluru" };
  const pending = ctx.pending && typeof ctx.pending === "object" ? ctx.pending : null;

  if (!text) {
    return result({ reply: "Type or say something, and I will help with this home." });
  }

  if (pending?.type === "repair" && !isWarrantyQuestion(text) && !isAddIntent(text) && !isListIntent(text) && !isServiceIntent(text)) {
    if (isNegative(text)) {
      return result({
        reply: "Okay. I didn't save a repair request.",
        pending: null,
      });
    }
    if (isAffirmative(text) && !looksLikeProblem(text)) {
      return createFromPendingRepair(pending, products);
    }
  }

  if (pending?.type === "choose_product" && !isWarrantyQuestion(text) && !isAddIntent(text)) {
    const candidates = products.filter((product) => (pending.draft.candidateIds || []).includes(product.id));
    const narrowed = matchOwnedProducts(text, candidates.length ? candidates : products);
    if (narrowed.length === 1) return repairAdvice(narrowed[0], pending.draft.problem || text);
    if (narrowed.length > 1) {
      return result({
        reply: `I still need one product. I heard: ${narrowed.map((product) => product.displayName).join(", ")}.`,
        pending,
        suggestions: narrowed.slice(0, 3).map((product) => product.displayName),
      });
    }
  }

  const extracted = extractProduct(original, today);
  const fillingAdd = pending?.type === "add_product"
    && Object.keys(extracted).length > 0
    && !isWarrantyQuestion(text)
    && !looksLikeProblem(text);
  if (isAddIntent(text) || fillingAdd) {
    const base = pending?.type === "add_product" ? pending.draft : {};
    return finishAdd(mergeDraft(base, extracted), today);
  }

  if (isWarrantyQuestion(text)) return warrantyAnswer(text, products, today);

  if (looksLikeProblem(text) || (/\brepair request\b/.test(text) && matchOwnedProducts(text, products).length > 0)) {
    const answer = startRepair(text, products);
    if (isAffirmative(text) && answer.pending?.type === "repair") {
      const draft = answer.pending.draft;
      const product = products.find((item) => item.id === draft.productId);
      return result({
        reply: `${answer.reply.replace("I have not saved a repair request yet. Say “raise a repair request” and I will. Saving it only tracks the job in Nagara. It does not call a service centre.", "I've also saved a repair request so you can track it in Repairs. This does not call a service centre.")}`,
        effects: [{ op: "create_repair", data: draft }],
        pending: null,
        highlightProductIds: product ? [product.id] : [],
        suggestions: ["Show sample service centres"],
      });
    }
    if (/\brepair request\b/.test(text) && !looksLikeProblem(text)) {
      return result({
        reply: "Tell me the product and what is wrong. For example: “My washing machine is leaking. Please raise a repair request.”",
      });
    }
    return answer;
  }

  if (/\btell me about\b|\bhow old is\b|\bwhen did i buy\b|\bwarranty status\b/.test(text)) {
    const matches = matchOwnedProducts(text, products);
    if (matches.length === 1) return productSummary(matches[0]);
    if (matches.length > 1) {
      return result({
        reply: `Which one do you mean? ${matches.map((product) => product.displayName).join(", ")}.`,
        suggestions: matches.slice(0, 3).map((product) => `Tell me about my ${product.displayName}`),
      });
    }
  }

  if (isListIntent(text)) {
    if (!products.length) {
      return result({
        reply: "There are no products in this home yet. You can say “add my new television”.",
        suggestions: ["Add my new television"],
      });
    }
    return result({
      reply: `You have ${products.length} products in ${household.name}:\n${products.map((product) => `${product.displayName} (${product.categoryLabel}, ${daysLabel(product.daysLeft)})`).join("\n")}`,
      highlightProductIds: products.map((product) => product.id),
      suggestions: ["Which of my warranties expire next month?"],
    });
  }

  if (isServiceIntent(text)) {
    const category = matchCategory(text, true);
    const brand = matchBrand(text);
    return result({
      reply: `I can show sample service centres for ${household.city}. They are fictional places for this demo, not real shops, and the phone numbers are not real. Please do not call them.`,
      highlightCentreQuery: { city: household.city, brand, category },
      suggestions: ["Which of my warranties expire next month?", "What do I own?"],
    });
  }

  if (isHelp(text) || isGreeting(text)) {
    const hello = isGreeting(text) ? `Hello. I'm here for ${household.name}. ` : "";
    return result({
      reply: `${hello}I can check warranties, add a product, and help when something breaks. Try: “Which of my warranties expire next month?”, “Add my new television”, or “My washing machine is leaking. What should I do?” You can speak or type.`,
      suggestions: [
        "Which of my warranties expire next month?",
        "Add my new television",
        "My washing machine is leaking. What should I do?",
      ],
    });
  }

  if (pending?.type === "add_product") {
    return result({
      reply: "I'm still adding a product. Tell me the brand and model, or say cancel.",
      pending,
      suggestions: ["Samsung television bought today for ₹62,000 with 2 year warranty", "Cancel"],
    });
  }

  return result({
    reply: "I didn't quite catch a home task in that. You can ask “Which of my warranties expire next month?”, “Add my new television”, or “My washing machine is leaking. What should I do?”",
    suggestions: [
      "Which of my warranties expire next month?",
      "Add my new television",
      "My washing machine is leaking. What should I do?",
    ],
  });
}

module.exports = {
  interpret,
  extractProduct,
  mergeDraft,
  normalize,
};
