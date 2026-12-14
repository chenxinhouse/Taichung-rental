(() => {
  const $ = (id) => document.getElementById(id);
  const grid = $("propertyGrid");
  const notice = $("notice");
  let allProperties = [];
  let photosByProperty = {};

  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[c]));

  function publicPhotoUrl(path) {
    if (!path) return "";
    if (/^https?:\/\//i.test(path)) return path;
    const { data } = window.supabaseClient.storage.from("property-photos").getPublicUrl(path);
    return data?.publicUrl || "";
  }

  function renderPhoto(property, index) {
    const photos = photosByProperty[property.id] || [];
    if (!photos.length) return '<div class="photo-placeholder">尚未提供照片</div>';
    const photo = photos[index % photos.length];
    const url = publicPhotoUrl(photo.storage_path);
    return `<img src="${escapeHtml(url)}" alt="${escapeHtml(property.title)} 房屋照片" loading="lazy">`;
  }

  function render() {
    const district = $("district").value;
    const roomType = $("roomType").value;
    const maxRent = Number($("maxRent").value) || Infinity;
    const keyword = $("keyword").value.trim().toLowerCase();
    const sort = $("sort").value;

    let rows = allProperties.filter(p => {
      const text = [p.title,p.address,p.district,p.description].join(" ").toLowerCase();
      return (!district || p.district === district)
        && (!roomType || p.room_type === roomType)
        && Number(p.rent) <= maxRent
        && (!keyword || text.includes(keyword));
    });
    if (sort === "rent-asc") rows.sort((a,b) => Number(a.rent)-Number(b.rent));
    else if (sort === "rent-desc") rows.sort((a,b) => Number(b.rent)-Number(a.rent));
    else rows.sort((a,b) => new Date(b.published_at || b.created_at)-new Date(a.published_at || a.created_at));

    $("resultCount").textContent = `找到 ${rows.length} 間房屋`;
    if (!rows.length) {
      grid.innerHTML = '<div class="empty">目前沒有符合條件的已公開房屋。</div>';
      return;
    }
    grid.innerHTML = rows.map(p => {
      const photos = photosByProperty[p.id] || [];
      const room = p.room_type ? escapeHtml(p.room_type) : "房型未提供";
      const ping = p.ping ? `${escapeHtml(p.ping)} 坪` : "";
      const floor = p.floor ? `${escapeHtml(p.floor)} 樓` : "";
      return `<article class="property-card">
        <div class="photo-wrap" data-photo-card="${escapeHtml(p.id)}">
          <div class="photo-content">${renderPhoto(p,0)}</div>
          ${photos.length > 1 ? `<div class="photo-count">1 / ${photos.length}</div><div class="photo-controls"><button type="button" data-prev="${escapeHtml(p.id)}" aria-label="上一張">‹</button><button type="button" data-next="${escapeHtml(p.id)}" aria-label="下一張">›</button></div>` : ""}
        </div>
        <div class="card-body">
          <div class="district-tag">${escapeHtml(p.district || "台中市")}</div>
          <h2>${escapeHtml(p.title || "房屋出租")}</h2>
          <div class="meta">${room}${ping ? " ・ "+ping : ""}${floor ? " ・ "+floor : ""}<br>${escapeHtml(p.address || "")}</div>
          <div class="rent">${Number(p.rent).toLocaleString("zh-TW")} <small>元／月</small></div>
          ${p.description ? `<p class="description">${escapeHtml(p.description)}</p>` : ""}
        </div>
      </article>`;
    }).join("");
    grid.querySelectorAll("[data-prev],[data-next]").forEach(btn => btn.addEventListener("click", () => {
      const id = btn.dataset.prev || btn.dataset.next;
      const photos = photosByProperty[id] || [];
      if (!photos.length) return;
      const wrap = grid.querySelector(`[data-photo-card="${CSS.escape(id)}"]`);
      let current = Number(wrap.dataset.index || 0);
      current = btn.dataset.next ? (current+1)%photos.length : (current-1+photos.length)%photos.length;
      wrap.dataset.index = current;
      wrap.querySelector(".photo-content").innerHTML = renderPhoto(allProperties.find(p=>p.id===id), current);
      wrap.querySelector(".photo-count").textContent = `${current+1} / ${photos.length}`;
    }));
  }

  async function load() {
    if (!window.supabase?.createClient) {
      notice.textContent = "Supabase SDK 載入失敗，請確認網路連線。";
      return;
    }
    if (!window.SUPABASE_URL || window.SUPABASE_URL.includes("請貼上")
      || !window.SUPABASE_PUBLISHABLE_KEY || window.SUPABASE_PUBLISHABLE_KEY.includes("請貼上")) {
      notice.textContent = "尚未設定 Supabase。請先編輯 supabase-config.js，填入 Project URL 和 Publishable key。";
      return;
    }
    window.supabaseClient = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_PUBLISHABLE_KEY);
    notice.textContent = "正在連線並讀取已公開房屋…";
    const { data, error } = await window.supabaseClient
      .from("properties").select("*").eq("status","published")
      .order("published_at",{ascending:false,nullsFirst:false});
    if (error) {
      notice.textContent = `讀取房屋失敗：${error.message}`;
      return;
    }
    allProperties = data || [];
    if (allProperties.length) {
      const ids = allProperties.map(p=>p.id);
      const { data: photoRows, error: photoError } = await window.supabaseClient
        .from("property_photos").select("id,property_id,storage_path,sort_order")
        .in("property_id",ids).order("sort_order",{ascending:true});
      if (photoError) notice.textContent = `房屋已載入，但照片資料讀取失敗：${photoError.message}`;
      (photoRows || []).forEach(photo => {
        (photosByProperty[photo.property_id] ||= []).push(photo);
      });
    }
    const districts = [...new Set(allProperties.map(p=>p.district).filter(Boolean))].sort();
    $("district").innerHTML = '<option value="">全部行政區</option>' + districts.map(d=>`<option value="${escapeHtml(d)}">${escapeHtml(d)}</option>`).join("");
    if (!notice.textContent.startsWith("房屋已載入")) notice.textContent = allProperties.length ? "" : "目前資料庫沒有 status = published 的房屋。";
    render();
  }

  ["district","roomType","maxRent","keyword","sort"].forEach(id => $(id).addEventListener(id==="keyword"||id==="maxRent"?"input":"change",render));
  $("reset").addEventListener("click",()=>{["district","roomType","maxRent","keyword"].forEach(id=>$(id).value="");$("sort").value="newest";render();});
  load();
})();
