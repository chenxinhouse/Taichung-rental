
/*
 * 第一階段：前端版型測試資料。
 * 下列房源全部是 DEMO 示意資料，不是真實出租物件。
 * 第二階段串接 Supabase 後，會改由資料庫讀取正式房源。
 */
const DEMO_PROPERTIES = [
  {
    id: "demo-001", title: "西屯區・明亮舒適兩房", district: "西屯區",
    address: "台中市西屯區（示意地址）", rent: 25000, kind: "兩房", ping: 18,
    floor: "中樓層", pet: ["可談"], features: ["電梯", "陽台", "可開伙", "洗衣機", "可租屋補助"],
    publishedAt: "2026-12-12", isDemo: true
  },
  {
    id: "demo-002", title: "南屯區・溫馨家庭三房", district: "南屯區",
    address: "台中市南屯區（示意地址）", rent: 35000, kind: "三房", ping: 28,
    floor: "高樓層", pet: ["禁寵"], features: ["電梯", "陽台", "可開伙", "汽車位", "可入戶籍"],
    publishedAt: "2026-12-10", isDemo: true
  },
  {
    id: "demo-003", title: "北屯區・採光質感套房", district: "北屯區",
    address: "台中市北屯區（示意地址）", rent: 12000, kind: "套房", ping: 9,
    floor: "低樓層", pet: ["可貓"], features: ["洗衣機", "機車位", "電梯"],
    publishedAt: "2026-12-08", isDemo: true
  },
  {
    id: "demo-004", title: "西區・生活機能一房", district: "西區",
    address: "台中市西區（示意地址）", rent: 18000, kind: "一房", ping: 13,
    floor: "中樓層", pet: ["可狗"], features: ["陽台", "可開伙", "可租屋補助"],
    publishedAt: "2026-12-06", isDemo: true
  },
  {
    id: "demo-005", title: "太平區・寬敞整層住家", district: "太平區",
    address: "台中市太平區（示意地址）", rent: 22000, kind: "整層住家", ping: 24,
    floor: "透天", pet: ["可寵"], features: ["可開伙", "汽車位", "機車位", "可入戶籍"],
    publishedAt: "2026-12-04", isDemo: true
  },
  {
    id: "demo-006", title: "北區・簡約四房家庭宅", district: "北區",
    address: "台中市北區（示意地址）", rent: 42000, kind: "四房以上", ping: 36,
    floor: "高樓層", pet: ["可談"], features: ["電梯", "陽台", "可開伙", "汽車位", "洗衣機"],
    publishedAt: "2026-12-01", isDemo: true
  }
];

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

function selectedValues(name) {
  return $$(`input[name="${name}"]:checked`).map((input) => input.value);
}

function getFilters() {
  return {
    keyword: $("#keyword").value.trim().toLowerCase(),
    district: $("#district").value,
    kinds: selectedValues("kind"),
    pets: selectedValues("pet"),
    features: selectedValues("feature"),
    minRent: Number($("#minRent").value) || 0,
    maxRent: Number($("#maxRent").value) || Infinity,
    sort: $("#sort").value
  };
}

function matchesProperty(property, filters) {
  const searchable = [
    property.title, property.district, property.address, property.kind,
    property.pet.join(" "), property.features.join(" ")
  ].join(" ").toLowerCase();

  return (!filters.keyword || searchable.includes(filters.keyword)) &&
    (!filters.district || property.district === filters.district) &&
    (!filters.kinds.length || filters.kinds.includes(property.kind)) &&
    (!filters.pets.length || filters.pets.some((pet) => property.pet.includes(pet))) &&
    filters.features.every((feature) => property.features.includes(feature)) &&
    property.rent >= filters.minRent &&
    property.rent <= filters.maxRent;
}

function formatRent(amount) {
  return new Intl.NumberFormat("zh-TW").format(amount);
}

function createPropertyCard(property) {
  const article = document.createElement("article");
  article.className = "property-card";

  const photo = document.createElement("div");
  photo.className = "property-photo";
  photo.textContent = "正式房屋照片將於管理後台上傳";
  const photoLabel = document.createElement("span");
  photoLabel.className = "photo-label";
  photoLabel.textContent = "版型示意";
  photo.append(photoLabel);

  const body = document.createElement("div");
  body.className = "property-body";

  const tags = document.createElement("div");
  tags.className = "property-tags";
  [property.kind, ...property.pet].forEach((label) => {
    const tag = document.createElement("span");
    tag.className = "tag";
    tag.textContent = label;
    tags.append(tag);
  });

  const title = document.createElement("h3");
  title.textContent = property.title;
  const location = document.createElement("p");
  location.className = "location";
  location.textContent = property.address;

  const price = document.createElement("div");
  price.className = "price";
  price.textContent = `$${formatRent(property.rent)}`;
  const perMonth = document.createElement("small");
  perMonth.textContent = " / 月";
  price.append(perMonth);

  const meta = document.createElement("p");
  meta.className = "meta";
  meta.textContent = `${property.kind}｜約 ${property.ping} 坪｜${property.floor}`;

  const features = document.createElement("div");
  features.className = "feature-list";
  property.features.forEach((feature) => {
    const item = document.createElement("span");
    item.textContent = feature;
    features.append(item);
  });

  const bottom = document.createElement("div");
  bottom.className = "card-bottom";
  const note = document.createElement("small");
  note.textContent = "測試資料・非實際房源";
  const ask = document.createElement("a");
  ask.className = "ask-link";
  ask.href = "https://lin.ee/p6nuWFY";
  ask.target = "_blank";
  ask.rel = "noopener";
  ask.textContent = "LINE 詢問 →";
  bottom.append(note, ask);

  body.append(tags, title, location, price, meta, features, bottom);
  article.append(photo, body);
  return article;
}

function renderProperties() {
  const filters = getFilters();
  let results = DEMO_PROPERTIES.filter((property) => matchesProperty(property, filters));

  if (filters.sort === "rent-asc") results.sort((a, b) => a.rent - b.rent);
  if (filters.sort === "rent-desc") results.sort((a, b) => b.rent - a.rent);
  if (filters.sort === "newest") results.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

  const grid = $("#propertyGrid");
  grid.replaceChildren(...results.map(createPropertyCard));
  $("#resultCount").textContent = `共 ${results.length} 筆符合條件的物件（目前為測試資料）`;
  $("#emptyState").hidden = results.length !== 0;
  grid.hidden = results.length === 0;
}

function clearAllFilters() {
  $("#keyword").value = "";
  $("#district").value = "";
  $("#minRent").value = "";
  $("#maxRent").value = "";
  $$('input[type="checkbox"]').forEach((input) => { input.checked = false; });
  $("#sort").value = "newest";
  renderProperties();
}

$("#searchButton").addEventListener("click", renderProperties);
$("#applyFilters").addEventListener("click", renderProperties);
$("#sort").addEventListener("change", renderProperties);
$("#district").addEventListener("change", renderProperties);
$("#resetButton").addEventListener("click", clearAllFilters);
$("#clearFilters").addEventListener("click", clearAllFilters);
$("#emptyReset").addEventListener("click", clearAllFilters);
$("#keyword").addEventListener("keydown", (event) => {
  if (event.key === "Enter") renderProperties();
});
$$('input[name="kind"], input[name="pet"], input[name="feature"]').forEach((input) => {
  input.addEventListener("change", renderProperties);
});
$("#minRent").addEventListener("change", renderProperties);
$("#maxRent").addEventListener("change", renderProperties);

$$(".quick-rents button").forEach((button) => {
  button.addEventListener("click", () => {
    $("#maxRent").value = button.dataset.max;
    renderProperties();
  });
});

renderProperties();
