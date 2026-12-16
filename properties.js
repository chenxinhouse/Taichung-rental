
/* 蜂築 BEE LIVING｜正式房源讀取版 */

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

let db = null;
let allProperties = [];
let galleryPhotos = [];
let galleryIndex = 0;

function selectedValues(name) {
  return $$(`input[name="${name}"]:checked`).map(input => input.value);
}

function normalizeText(value) {
  return String(value || "").trim().toLowerCase();
}

// 將資料庫房型轉成網站篩選使用的分類
function getKind(roomType) {
  const value = String(roomType || "");

  if (value.includes("套房")) return "套房";
  if (value.includes("四房") || value.includes("五房")) return "四房以上";
  if (value.includes("三房")) return "三房";
  if (value.includes("兩房") || value.includes("二房")) return "兩房";
  if (value.includes("一房")) return "一房";
  if (value.includes("整層")) return "整層住家";

  return value;
}

// 將資料庫特色名稱與篩選器名稱對應
function hasOption(options, selected) {
  const aliases = {
    "可租屋補助": ["可租屋補助", "可租補"],
    "電梯": ["電梯", "有電梯"],
    "可談": ["可談", "寵物可談"]
  };

  const accepted = aliases[selected] || [selected];
  return accepted.some(value => options.includes(value));
}

function getFilters() {
  return {
    keyword: normalizeText($("#keyword").value),
    district: $("#district").value,
    kinds: selectedValues("kind"),
    pets: selectedValues("pet"),
    features: selectedValues("feature"),
    minRent: Number($("#minRent").value) || 0,
    maxRent: Number($("#maxRent").value) || Infinity,
    sort: $("#sort").value
  };
}

function getOptions(property) {
  const pets = Array.isArray(property.pet_options)
    ? property.pet_options : [];
  const features = Array.isArray(property.features)
    ? property.features : [];

  return [...new Set([...pets, ...features])];
}

function matchesProperty(property, filters) {
  const options = getOptions(property);
  const kind = getKind(property.room_type);

  const searchable = [
    property.title,
    property.district,
    property.address,
    property.room_type,
    property.description,
    ...options
  ].join(" ").toLowerCase();

  return (
    (!filters.keyword || searchable.includes(filters.keyword)) &&
    (!filters.district || property.district === filters.district) &&
    (!filters.kinds.length || filters.kinds.includes(kind)) &&
    (!filters.pets.length ||
      filters.pets.some(pet => hasOption(options, pet))) &&
    filters.features.every(feature => hasOption(options, feature)) &&
    Number(property.rent || 0) >= filters.minRent &&
    Number(property.rent || 0) <= filters.maxRent
  );
}

function formatRent(amount) {
  return new Intl.NumberFormat("zh-TW").format(Number(amount || 0));
}

function getPhotoUrls(property, photos) {
  return photos
    .filter(photo => photo.property_id === property.id)
    .map(photo => {
      const result = db.storage
        .from("property-photos")
        .getPublicUrl(photo.storage_path);

      return result.data?.publicUrl || "";
    })
    .filter(Boolean);
}

// 建立照片放大檢視
function createGallery() {
  if ($("#photoGallery")) return;

  const dialog = document.createElement("dialog");
  dialog.id = "photoGallery";
  dialog.style.cssText =
    "border:0;padding:12px;background:#191919;color:white;" +
    "width:min(94vw,900px);max-width:94vw;border-radius:14px;";

  dialog.innerHTML = `
    <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
      <button id="galleryClose" type="button"
        style="font-size:24px;background:none;color:white;border:0">✕</button>
    </div>
    <div style="display:flex;align-items:center;gap:8px">
      <button id="galleryPrev" type="button"
        style="font-size:25px;background:none;color:white;border:0">‹</button>
      <img id="galleryImage" alt="房屋照片"
        style="width:100%;max-height:75vh;object-fit:contain">
      <button id="galleryNext" type="button"
        style="font-size:25px;background:none;color:white;border:0">›</button>
    </div>
    <p id="galleryCount" style="text-align:center;margin:8px 0 0"></p>
  `;

  document.body.appendChild(dialog);

  $("#galleryClose").addEventListener("click", () => dialog.close());
  $("#galleryPrev").addEventListener("click", () => changeGallery(-1));
  $("#galleryNext").addEventListener("click", () => changeGallery(1));

  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });

  dialog.addEventListener("keydown", event => {
    if (event.key === "ArrowLeft") changeGallery(-1);
    if (event.key === "ArrowRight") changeGallery(1);
  });
}

function showGalleryImage() {
  $("#galleryImage").src = galleryPhotos[galleryIndex];
  $("#galleryCount").textContent =
    `${galleryIndex + 1} / ${galleryPhotos.length}`;
}

function changeGallery(direction) {
  if (!galleryPhotos.length) return;
  galleryIndex =
    (galleryIndex + direction + galleryPhotos.length) %
    galleryPhotos.length;
  showGalleryImage();
}

function openGallery(urls, index) {
  if (!urls.length) return;
  galleryPhotos = urls;
  galleryIndex = index;
  showGalleryImage();
  $("#photoGallery").showModal();
}

function createPropertyCard(property, photos) {
  const article = document.createElement("article");
  article.className = "property-card";

  const photoBox = document.createElement("div");
  photoBox.className = "property-photo";

  const urls = getPhotoUrls(property, photos);

  if (urls.length) {
    const track = document.createElement("div");
    track.style.cssText =
      "display:flex;width:100%;height:100%;overflow-x:auto;" +
      "scroll-snap-type:x mandatory;scrollbar-width:none;";

    urls.forEach((url, index) => {
      const img = document.createElement("img");
      img.src = url;
      img.alt = `${property.title || "房屋照片"} 第 ${index + 1} 張`;
      img.loading = "lazy";
      img.style.cssText =
        "width:100%;height:100%;flex:0 0 100%;" +
        "object-fit:cover;scroll-snap-align:start;cursor:zoom-in;";

      img.addEventListener("click", () => openGallery(urls, index));
      track.appendChild(img);
    });

    photoBox.appendChild(track);

    if (urls.length > 1) {
      const label = document.createElement("span");
      label.className = "photo-label";
      label.textContent = `${urls.length} 張照片`;
      photoBox.appendChild(label);
    }
  } else {
    photoBox.textContent = "目前沒有房屋照片";
  }

  const body = document.createElement("div");
  body.className = "property-body";

  const options = getOptions(property);
  const tags = document.createElement("div");
  tags.className = "property-tags";

  [getKind(property.room_type), ...options].forEach(label => {
    const tag = document.createElement("span");
    tag.className = "tag";
    tag.textContent = label;
    tags.appendChild(tag);
  });

  const title = document.createElement("h3");
  title.textContent = property.title || property.room_type || "房屋出租";

  const location = document.createElement("p");
  location.className = "location";
  location.textContent =
    property.address || `台中市${property.district || ""}`;

  const price = document.createElement("div");
  price.className = "price";
  price.textContent = `$${formatRent(property.rent)}`;

  const perMonth = document.createElement("small");
  perMonth.textContent = " / 月";
  price.appendChild(perMonth);

  const meta = document.createElement("p");
  meta.className = "meta";

  const metaParts = [];
  if (property.room_type) metaParts.push(property.room_type);
  if (property.ping) metaParts.push(`約 ${property.ping} 坪`);
  if (property.floor) metaParts.push(`${property.floor} 樓`);

  meta.textContent = metaParts.join("｜");

  const features = document.createElement("div");
  features.className = "feature-list";

  options.forEach(feature => {
    const item = document.createElement("span");
    item.textContent = feature;
    features.appendChild(item);
  });

  const bottom = document.createElement("div");
  bottom.className = "card-bottom";

  const note = document.createElement("small");
  note.textContent = "蜂築 BEE LIVING";

  const ask = document.createElement("a");
  ask.className = "ask-link";
  ask.href = "https://lin.ee/p6nuWFY";
  ask.target = "_blank";
  ask.rel = "noopener";
  ask.textContent = "LINE 詢問 →";
  const detail = document.createElement("a");
detail.className = "detail-link";
detail.href = `property.html?id=${encodeURIComponent(property.id)}`;
detail.textContent = "查看物件詳情 →";
  bottom.append(note, ask, detail);
  body.append(tags, title, location, price, meta, features, bottom);
  article.append(photoBox, body);

  return article;
}

function renderProperties() {
  const filters = getFilters();

  let results = allProperties.filter(property =>
    matchesProperty(property, filters)
  );

  if (filters.sort === "rent-asc") {
    results.sort((a, b) => Number(a.rent) - Number(b.rent));
  }

  if (filters.sort === "rent-desc") {
    results.sort((a, b) => Number(b.rent) - Number(a.rent));
  }

  if (filters.sort === "newest") {
    results.sort((a, b) =>
      String(b.published_at || b.created_at || "")
        .localeCompare(String(a.published_at || a.created_at || ""))
    );
  }

  const grid = $("#propertyGrid");
  grid.replaceChildren(
    ...results.map(property =>
      createPropertyCard(
        property,
        window.propertyPhotoRecords || []
      )
    )
  );

  $("#resultCount").textContent =
    `共 ${results.length} 筆符合條件的物件`;

  $("#emptyState").hidden = results.length !== 0;
  grid.hidden = results.length === 0;
}

function clearAllFilters() {
  $("#keyword").value = "";
  $("#district").value = "";
  $("#minRent").value = "";
  $("#maxRent").value = "";

  $$('input[type="checkbox"]').forEach(input => {
    input.checked = false;
  });

  $("#sort").value = "newest";
  renderProperties();
}

async function loadProperties() {
  const grid = $("#propertyGrid");
  const count = $("#resultCount");
  const notice = $("#demoNotice");

  try {
    if (
      !window.supabase ||
      !window.SUPABASE_URL ||
      !window.SUPABASE_PUBLISHABLE_KEY
    ) {
      throw new Error(
        "Supabase 設定未載入，請確認 supabase-config.js。"
      );
    }

    db = window.supabase.createClient(
      window.SUPABASE_URL,
      window.SUPABASE_PUBLISHABLE_KEY
    );

    count.textContent = "正在載入正式房源…";

    const [propertyResult, photoResult] = await Promise.all([
      db.from("properties")
        .select("*")
        .eq("status", "published")
        .order("published_at", { ascending: false }),

      db.from("property_photos")
        .select("*")
        .order("sort_order", { ascending: true })
    ]);

    if (propertyResult.error) throw propertyResult.error;
    if (photoResult.error) throw photoResult.error;

    allProperties = propertyResult.data || [];
    window.propertyPhotoRecords = photoResult.data || [];

    if (notice) notice.hidden = true;

    createGallery();

    if (!allProperties.length) {
      grid.replaceChildren();
      grid.hidden = true;
      $("#emptyState").hidden = false;
      count.textContent = "目前沒有已上架的房屋";
      return;
    }

    renderProperties();

  } catch (error) {
    console.error("蜂築房源載入失敗：", error);

    grid.replaceChildren();
    grid.hidden = true;
    $("#emptyState").hidden = true;

    count.textContent = "房屋資料載入失敗，請稍後再試。";

    if (notice) {
      notice.hidden = false;
      notice.textContent =
        "目前無法讀取正式房源，請確認 Supabase 設定及資料表讀取權限。";
    }
  }
}

// 搜尋與篩選事件
$("#searchButton").addEventListener("click", renderProperties);
$("#applyFilters").addEventListener("click", renderProperties);
$("#sort").addEventListener("change", renderProperties);
$("#district").addEventListener("change", renderProperties);

$("#resetButton").addEventListener("click", clearAllFilters);
$("#clearFilters").addEventListener("click", clearAllFilters);
$("#emptyReset").addEventListener("click", clearAllFilters);

$("#keyword").addEventListener("keydown", event => {
  if (event.key === "Enter") renderProperties();
});

$$('input[name="kind"], input[name="pet"], input[name="feature"]')
  .forEach(input => input.addEventListener("change", renderProperties));

$("#minRent").addEventListener("change", renderProperties);
$("#maxRent").addEventListener("change", renderProperties);

$$(".quick-rents button").forEach(button => {
  button.addEventListener("click", () => {
    $("#maxRent").value = button.dataset.max;
    renderProperties();
  });
});

// 開始讀取 Supabase 正式房源
loadProperties();
