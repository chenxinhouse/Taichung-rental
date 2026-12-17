(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  let db;
  let photos = [];
  let currentIndex = 0;
  let currentProperty = null;

  const money = (value) => Number(value || 0).toLocaleString('zh-TW');

  function fail(message) {
    $('loading').hidden = true;
    $('propertyDetail').hidden = true;
    $('errorState').hidden = false;
    $('errorMessage').textContent = message;
  }

  function photoUrl(path) {
    if (!path) return '';
    if (/^https?:\/\//i.test(path)) return path;
    return db.storage.from('property-photos').getPublicUrl(path).data.publicUrl;
  }

  function drawPhotos() {
    const cover = $('coverPhoto');
    const thumbs = $('photoThumbs');

    if (!photos.length) {
      cover.hidden = true;
      $('photoCount').textContent = '尚無房屋照片';
      $('photoPrev').hidden = true;
      $('photoNext').hidden = true;
      thumbs.hidden = true;
      return;
    }

    cover.hidden = false;
    thumbs.hidden = false;
    cover.src = photos[currentIndex].url;
    cover.alt = `${currentProperty?.title || '房屋'}照片 ${currentIndex + 1}`;
    $('photoCount').textContent = `${photos.length} 張照片 · ${currentIndex + 1}/${photos.length}`;
    $('photoPrev').hidden = photos.length < 2;
    $('photoNext').hidden = photos.length < 2;
    thumbs.replaceChildren();

    photos.forEach((photo, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = index === currentIndex ? 'active' : '';
      button.setAttribute('aria-label', `查看第 ${index + 1} 張照片`);

      const image = document.createElement('img');
      image.src = photo.url;
      image.alt = '';
      image.loading = 'lazy';
      button.append(image);
      button.addEventListener('click', () => setPhoto(index));
      thumbs.append(button);
    });
  }

  function setPhoto(index) {
    if (!photos.length) return;
    currentIndex = (index + photos.length) % photos.length;
    drawPhotos();
  }

  function openLightbox() {
    if (!photos.length) return;
    $('lightboxImage').src = photos[currentIndex].url;
    $('lightboxCount').textContent = `${currentIndex + 1} / ${photos.length}`;
    $('lightbox').classList.add('open');
    $('lightbox').setAttribute('aria-hidden', 'false');
  }

  function stepLightbox(step) {
    if (!photos.length) return;
    setPhoto(currentIndex + step);
    $('lightboxImage').src = photos[currentIndex].url;
    $('lightboxCount').textContent = `${currentIndex + 1} / ${photos.length}`;
  }

  function closeLightbox() {
    $('lightbox').classList.remove('open');
    $('lightbox').setAttribute('aria-hidden', 'true');
  }

  function renderFacts(property) {
    const facts = $('quickFacts');
    facts.replaceChildren();

    [
      ['房型', property.room_type],
      ['坪數', property.ping ? `${property.ping} 坪` : ''],
      ['樓層', property.floor]
    ].filter((item) => item[1]).forEach(([label, value]) => {
      const box = document.createElement('div');
      box.className = 'fact';
      const small = document.createElement('small');
      small.textContent = label;
      const strong = document.createElement('strong');
      strong.textContent = value;
      box.append(small, strong);
      facts.append(box);
    });
  }

  async function copyText(value, successMessage) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(value);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = value;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.append(textarea);
        textarea.select();
        const copied = document.execCommand('copy');
        textarea.remove();
        if (!copied) throw new Error('copy failed');
      }
      $('copyFeedback').textContent = successMessage;
    } catch (error) {
      $('copyFeedback').textContent = '複製未成功，請長按文字自行複製。';
    }
  }

  function renderProperty(property) {
    currentProperty = property;
    document.title = `${property.title || '房屋詳細介紹'}｜蜂築 BEE LIVING`;

    $('district').textContent = property.district || '台中租屋';
    $('propertyTitle').textContent = property.title || property.room_type || '房屋出租';
    $('address').textContent = property.address || `台中市${property.district || ''}`;
    $('rent').textContent = `$${money(property.rent)}`;
    $('description').textContent = property.description || '歡迎透過 LINE 詢問此物件詳細資訊。';

    // 房屋狀態由 Supabase properties.availability_status 欄位控制。
    const allowedStatuses = ['出租中・可預約看屋', '空屋・可預約看屋'];
    const availabilityStatus = allowedStatuses.includes(property.availability_status)
      ? property.availability_status
      : '出租中・可預約看屋';
    $('availabilityStatus').textContent = availabilityStatus;
    $('availabilityStatus').classList.toggle('vacant', availabilityStatus === '空屋・可預約看屋');

    // 合併寵物條件與其他特色，拆分欄位內多個項目並清除重複值。
    const seenConditions = new Set();
    const options = [
      ...(Array.isArray(property.pet_options) ? property.pet_options : []),
      ...(Array.isArray(property.features) ? property.features : [])
    ].filter((value) => value != null)
      .flatMap((value) => String(value).normalize('NFKC').split(/[、,，;；\n\r]/))
      .map((value) => value
        .replace(/[\u200B-\u200D\uFEFF]/g, '')
        .replace(/\s+/g, ' ')
        .trim())
      .filter((value) => {
        if (!value) return false;
        const key = value.replace(/[\s、,，;；]/g, '').toLocaleLowerCase('zh-TW');
        if (seenConditions.has(key)) return false;
        seenConditions.add(key);
        return true;
      });
    $('featureList').replaceChildren();
    (options.length ? options : ['尚未設定房屋特色']).forEach((feature) => {
      const tag = document.createElement('span');
      tag.textContent = feature;
      $('featureList').append(tag);
    });

    $('subsidyBox').hidden = !options.some((item) => ['可租補', '可租屋補助'].includes(item));
    renderFacts(property);

    // 使用真正的換行字元，避免畫面出現反斜線與 n。
    const inquiryMessage =
      `您好，我想詢問這間物件：\n\n` +
      `物件名稱：${property.title || '房屋出租'}\n` +
      `租金：NT$ ${money(property.rent)}\n` +
      `房屋狀態：${availabilityStatus}`;

    $('copyText').textContent = inquiryMessage;
    $('lineButton').href = `https://line.me/R/msg/text/?${encodeURIComponent(inquiryMessage)}`;
    $('copyInquiry').onclick = () => copyText(inquiryMessage, '詢問內容已複製');
    $('copyTitle').onclick = () => copyText(property.title || '房屋出租', '物件名稱已複製');
    $('copyRent').onclick = () => copyText(`NT$ ${money(property.rent)} / 月`, '租金已複製');
  }

  async function renderRelated(property) {
    if (!property.district) return;

    const { data, error } = await db
      .from('properties')
      .select('id,title,district,rent,room_type')
      .eq('status', 'published')
      .eq('district', property.district)
      .neq('id', property.id)
      .order('published_at', { ascending: false })
      .limit(3);

    if (error || !data?.length) return;

    const ids = data.map((item) => item.id);
    const { data: photoRows } = await db
      .from('property_photos')
      .select('property_id,storage_path,sort_order')
      .in('property_id', ids)
      .order('sort_order', { ascending: true });

    $('relatedGrid').replaceChildren();

    data.forEach((item) => {
      const photo = (photoRows || []).find((row) => row.property_id === item.id);
      const link = document.createElement('a');
      link.className = 'related-card';
      link.href = `property.html?id=${encodeURIComponent(item.id)}`;

      const image = document.createElement('img');
      if (photo) image.src = photoUrl(photo.storage_path);
      image.alt = item.title || '房屋照片';

      const info = document.createElement('div');
      info.className = 'related-info';
      const title = document.createElement('strong');
      title.textContent = item.title || item.room_type || '房屋出租';
      const price = document.createElement('span');
      price.textContent = `$${money(item.rent)} / 月`;
      info.append(title, price);
      link.append(image, info);
      $('relatedGrid').append(link);
    });

    $('relatedHeading').textContent = `${property.district} 其他物件`;
    $('relatedSection').hidden = false;
  }

  async function start() {
    const id = new URLSearchParams(window.location.search).get('id');
    if (!id) {
      fail('網址缺少房屋 ID，請從找房專區點選房屋進入。');
      return;
    }

    if (!window.supabase || !window.SUPABASE_URL || !window.SUPABASE_PUBLISHABLE_KEY) {
      fail('Supabase 設定未載入，請確認 supabase-config.js。');
      return;
    }

    db = window.supabase.createClient(
      window.SUPABASE_URL,
      window.SUPABASE_PUBLISHABLE_KEY
    );

    const { data: property, error } = await db
      .from('properties')
      .select('*')
      .eq('id', id)
      .eq('status', 'published')
      .maybeSingle();

    if (error) {
      fail(`房屋資料讀取失敗：${error.message}`);
      return;
    }
    if (!property) {
      fail('找不到這間房屋，或此物件目前已下架。');
      return;
    }

    const { data: rows, error: photoError } = await db
      .from('property_photos')
      .select('id,property_id,storage_path,sort_order')
      .eq('property_id', id)
      .order('sort_order', { ascending: true });

    if (photoError) {
      fail(`房屋照片讀取失敗：${photoError.message}`);
      return;
    }

    photos = (rows || []).map((row) => ({
      ...row,
      url: photoUrl(row.storage_path)
    }));

    renderProperty(property);
    drawPhotos();
    $('loading').hidden = true;
    $('propertyDetail').hidden = false;

    // 同區物件讀取失敗不影響主要物件頁面。
    try {
      await renderRelated(property);
    } catch (error) {
      console.warn('同區物件載入失敗：', error);
    }
  }

  $('photoPrev').onclick = () => setPhoto(currentIndex - 1);
  $('photoNext').onclick = () => setPhoto(currentIndex + 1);
  $('coverPhoto').onclick = openLightbox;
  $('lightboxClose').onclick = closeLightbox;
  $('lightboxPrev').onclick = () => stepLightbox(-1);
  $('lightboxNext').onclick = () => stepLightbox(1);
  $('lightbox').onclick = (event) => {
    if (event.target === $('lightbox')) closeLightbox();
  };

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeLightbox();
    if ($('lightbox').classList.contains('open') && event.key === 'ArrowLeft') stepLightbox(-1);
    if ($('lightbox').classList.contains('open') && event.key === 'ArrowRight') stepLightbox(1);
  });

  let touchStartX = 0;
  $('lightbox').addEventListener('touchstart', (event) => {
    touchStartX = event.changedTouches[0].screenX;
  }, { passive: true });
  $('lightbox').addEventListener('touchend', (event) => {
    const deltaX = event.changedTouches[0].screenX - touchStartX;
    if (Math.abs(deltaX) > 45) stepLightbox(deltaX < 0 ? 1 : -1);
  }, { passive: true });

  $('mobileMenu').onclick = () => {
    const isOpen = $('mobileNav').classList.toggle('open');
    $('mobileMenu').setAttribute('aria-expanded', String(isOpen));
  };

  start().catch((error) => {
    console.error(error);
    fail('載入時發生錯誤，請重新整理頁面。');
  });
})();
