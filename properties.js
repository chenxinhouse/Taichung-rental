
const DEMO_PROPERTIES = [
  {id:"demo-001",title:"西屯區・明亮舒適兩房",district:"西屯區",address:"台中市西屯區（示意地址）",rent:25000,kind:"兩房",ping:18,floor:"中樓層",pet:["可談"],features:["電梯","陽台","可開伙","洗衣機","可租屋補助"],publishedAt:"2026-12-12"},
  {id:"demo-002",title:"南屯區・溫馨家庭三房",district:"南屯區",address:"台中市南屯區（示意地址）",rent:35000,kind:"三房",ping:28,floor:"高樓層",pet:["禁寵"],features:["電梯","陽台","可開伙","汽車位","可入戶籍"],publishedAt:"2026-12-10"},
  {id:"demo-003",title:"北屯區・採光質感套房",district:"北屯區",address:"台中市北屯區（示意地址）",rent:12000,kind:"套房",ping:9,floor:"低樓層",pet:["可貓"],features:["洗衣機","機車位","電梯"],publishedAt:"2026-12-08"},
  {id:"demo-004",title:"西區・生活機能一房",district:"西區",address:"台中市西區（示意地址）",rent:18000,kind:"一房",ping:13,floor:"中樓層",pet:["可狗"],features:["陽台","可開伙","可租屋補助"],publishedAt:"2026-12-06"},
  {id:"demo-005",title:"太平區・寬敞整層住家",district:"太平區",address:"台中市太平區（示意地址）",rent:22000,kind:"整層住家",ping:24,floor:"透天",pet:["可寵"],features:["可開伙","汽車位","機車位","可入戶籍"],publishedAt:"2026-12-04"},
  {id:"demo-006",title:"北區・簡約四房家庭宅",district:"北區",address:"台中市北區（示意地址）",rent:42000,kind:"四房以上",ping:36,floor:"高樓層",pet:["可談"],features:["電梯","陽台","可開伙","汽車位","洗衣機"],publishedAt:"2026-12-01"}
];

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

function selectedValues(name) {
  return $$(`input[name="${name}"]:checked`).map(x => x.value);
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

function matchesProperty(p, f) {
  const words = [
    p.title,p.district,p.address,p.kind,
    p.pet.join(" "),p.features.join(" ")
  ].join(" ").toLowerCase();

  return (!f.keyword || words.includes(f.keyword)) &&
    (!f.district || p.district === f.district) &&
    (!f.kinds.length || f.kinds.includes(p.kind)) &&
    (!f.pets.length || f.pets.some(x => p.pet.includes(x))) &&
    f.features.every(x => p.features.includes(x)) &&
    p.rent >= f.minRent && p.rent <= f.maxRent;
}

function createPropertyCard(p) {
  const article = document.createElement("article");
  article.className = "property-card";

  const photo = document.createElement("div");
  photo.className = "property-photo";
  photo.textContent = "正式房屋照片將於管理後台上傳";

  const label = document.createElement("span");
  label.className = "photo-label";
  label.textContent = "版型示意";
  photo.append(label);

  const body = document.createElement("div");
  body.className = "property-body";

  const tags = document.createElement("div");
  tags.className = "property-tags";

  [p.kind,...p.pet].forEach(x => {
    const tag = document.createElement("span");
    tag.className = "tag";
    tag.textContent = x;
    tags.append(tag);
  });

  const title = document.createElement("h3");
  title.textContent = p.title;

  const location = document.createElement("p");
  location.className = "location";
  location.textContent = p.address;

  const price = document.createElement("div");
  price.className = "price";
  price.textContent = "$" + p.rent.toLocaleString("zh-TW");

  const month = document.createElement("small");
  month.textContent = " / 月";
  price.append(month);

  const meta = document.createElement("p");
  meta.className = "meta";
  meta.textContent = `${p.kind}｜約 ${p.ping} 坪｜${p.floor}`;

  const features = document.createElement("div");
  features.className = "feature-list";

  p.features.forEach(x => {
    const item = document.createElement("span");
    item.textContent = x;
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

  bottom.append(note,ask);
  body.append(tags,title,location,price,meta,features,bottom);
  article.append(photo,body);

  return article;
}

function renderProperties() {
  const f = getFilters();
  let results = DEMO_PROPERTIES.filter(p => matchesProperty(p,f));

  if (f.sort === "rent-asc") {
    results.sort((a,b) => a.rent-b.rent);
  }

  if (f.sort === "rent-desc") {
    results.sort((a,b) => b.rent-a.rent);
  }

  if (f.sort === "newest") {
    results.sort((a,b) => b.publishedAt.localeCompare(a.publishedAt));
  }

  const grid = $("#propertyGrid");
  grid.replaceChildren(...results.map(createPropertyCard));

  $("#resultCount").textContent =
    `共 ${results.length} 筆符合條件的物件（目前為測試資料）`;

  $("#emptyState").hidden = results.length !== 0;
  grid.hidden = results.length === 0;
}

function clearAllFilters() {
  $("#keyword").value = "";
  $("#district").value = "";
  $("#minRent").value = "";
  $("#maxRent").value = "";

  $$('input[type="checkbox"]').forEach(x => {
    x.checked = false;
  });

  $("#sort").value = "newest";
  renderProperties();
}

$("#searchButton").addEventListener("click",renderProperties);
$("#applyFilters").addEventListener("click",renderProperties);
$("#sort").addEventListener("change",renderProperties);
$("#district").addEventListener("change",renderProperties);

$("#resetButton").addEventListener("click",clearAllFilters);
$("#clearFilters").addEventListener("click",clearAllFilters);
$("#emptyReset").addEventListener("click",clearAllFilters);

$("#keyword").addEventListener("keydown",event => {
  if (event.key === "Enter") renderProperties();
});

$$('input[name="kind"],input[name="pet"],input[name="feature"]')
  .forEach(x => x.addEventListener("change",renderProperties));

$("#minRent").addEventListener("change",renderProperties);
$("#maxRent").addEventListener("change",renderProperties);

$$(".quick-rents button").forEach(button => {
  button.addEventListener("click",() => {
    $("#maxRent").value = button.dataset.max;
    renderProperties();
  });
});

renderProperties();
