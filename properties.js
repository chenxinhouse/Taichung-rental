
(() => {
  'use strict';

  const $ = (selector, root = document) =>
    root.querySelector(selector);

  const $$ = (selector, root = document) =>
    [...root.querySelectorAll(selector)];

  const grid = $('#propertyGrid');
  const count = $('#resultCount');
  const emptyState = $('#emptyState');
  const demoNotice = $('#demoNotice');

  let db = null;
  let properties = [];
  let photos = [];

  const money = value =>
    Number(value || 0).toLocaleString('zh-TW');

  function normalizeText(value) {
    return String(value || '').trim().toLowerCase();
  }

  function getOptions(property) {
    const pets = Array.isArray(property.pet_options)
      ? property.pet_options
      : [];

    const features = Array.isArray(property.features)
      ? property.features
      : [];

    return [...new Set([...pets, ...features].filter(Boolean))];
  }

  function normalizeKind(value = '') {
    const text = String(value);

    if (text.includes('套房')) return '套房';
    if (text.includes('四房')) return '四房以上';
    if (text.includes('三房')) return '三房';
    if (text.includes('兩房') || text.includes('2房')) return '兩房';
    if (text.includes('一房') || text.includes('1房')) return '一房';
    if (text.includes('整層')) return '整層住家';

    return text;
  }

  // 取得 Supabase 房屋照片網址
  function photoUrl(path) {
    if (!path) return '';

    if (/^https?:\/\//i.test(path)) {
      return path;
    }

    const result = db.storage
      .from('property-photos')
      .getPublicUrl(path);

    return result.data?.publicUrl || '';
  }

  // 取得每間房屋的照片
  function getPropertyPhotos(propertyId) {
    return photos
      .filter(photo => photo.property_id === propertyId)
      .sort((a, b) =>
        Number(a.sort_order || 0) -
        Number(b.sort_order || 0)
      )
      .map(photo => photoUrl(photo.storage_path))
      .filter(Boolean);
  }

  // 建立房屋卡片
  function createCard(property) {
    const options = getOptions(property);
    const images = getPropertyPhotos(property.id);

    const card = document.createElement('article');
    card.className = 'property-card';

    // 房屋照片區
    const photoArea = document.createElement('div');
    photoArea.className = 'property-card-photo';

    if (images.length > 0) {
      const image = document.createElement('img');

      image.src = images[0];
      image.alt = property.title || '房屋照片';
      image.loading = 'lazy';

      image.onerror = () => {
        image.style.display = 'none';

        const placeholder = document.createElement('div');
        placeholder.className = 'photo-placeholder';
        placeholder.textContent = '照片暫時無法載入';

        photoArea.appendChild(placeholder);
      };

      photoArea.appendChild(image);

      if (images.length > 1) {
        const photoCount = document.createElement('span');

        photoCount.className = 'photo-count';
        photoCount.textContent = `${images.length} 張照片`;

        photoArea.appendChild(photoCount);
      }
    } else {
      const placeholder = document.createElement('div');

      placeholder.className = 'photo-placeholder';
      placeholder.textContent = '暫無房屋照片';

      photoArea.appendChild(placeholder);
    }

    // 房屋文字區
    const body = document.createElement('div');
    body.className = 'property-card-body';

    const district = document.createElement('p');
    district.className = 'property-district';
    district.textContent = property.district
      ? `台中市${property.district}`
      : '台中市';

    const title = document.createElement('h3');
    title.className = 'property-title';
    title.textContent =
      property.title || property.room_type || '房屋出租';

    const rent = document.createElement('p');
    rent.className = 'property-rent';
    rent.textContent = `$${money(property.rent)} / 月`;

    const featureList = document.createElement('div');
    featureList.className = 'property-features';

    options.slice(0, 4).forEach(feature => {
      const tag = document.createElement('span');

      tag.className = 'feature-tag';
      tag.textContent = feature;

      featureList.appendChild(tag);
    });

    body.append(district, title, rent, featureList);
    card.append(photoArea, body);

    // 點擊卡片進入獨立房屋詳細頁
    card.tabIndex = 0;
    card.setAttribute('role', 'link');
    card.setAttribute(
      'aria-label',
      `查看${title.textContent}詳細資料`
    );

    const detailUrl =
      `property.html?id=${encodeURIComponent(property.id)}`;

    card.style.cursor = 'pointer';

    card.addEventListener('click', event => {
      if (event.target.closest('button')) return;

      window.location.href = detailUrl;
    });

    card.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        window.location.href = detailUrl;
      }
    });

    return card;
  }

  // 取得已勾選的條件
  function selectedValues(name) {
    return $$(`input[name="${name}"]:checked`)
      .map(input => input.value);
  }

  // 判斷房屋是否符合篩選條件
  function matchesProperty(property) {
    const district = $('#district')?.value || '';

    const kinds = selectedValues('kind');
    const pets = selectedValues('pet');
    const features = selectedValues('feature');

    const minRent = Number($('#minRent')?.value || 0);
    const maxRent = Number($('#maxRent')?.value || 0);

    const keyword = normalizeText(
      $('#keyword')?.value || ''
    );

    const rent = Number(property.rent || 0);
    const options = getOptions(property);
    const kind = normalizeKind(property.room_type || '');

    if (district && property.district !== district) {
      return false;
    }

    if (kinds.length && !kinds.includes(kind)) {
      return false;
    }

    if (minRent && rent < minRent) {
      return false;
    }

    if (maxRent && rent > maxRent) {
      return false;
    }

    if (pets.some(value => !options.includes(value))) {
      return false;
    }

    if (features.some(value => !options.includes(value))) {
      return false;
    }

    if (keyword) {
      const searchable = normalizeText([
        property.title,
        property.district,
        property.address,
        property.room_type,
        property.description,
        ...options
      ].join(' '));

      if (!searchable.includes(keyword)) {
        return false;
      }
    }

    return true;
  }

  // 房屋排序
  function sortProperties(items) {
    const sort = $('#sort')?.value || 'newest';
    const result = [...items];

    if (sort === 'rent-asc') {
      result.sort((a, b) =>
        Number(a.rent || 0) - Number(b.rent || 0)
      );
    } else if (sort === 'rent-desc') {
      result.sort((a, b) =>
        Number(b.rent || 0) - Number(a.rent || 0)
      );
    } else {
      result.sort((a, b) => {
        const dateA = new Date(
          a.published_at || a.created_at || 0
        ).getTime();

        const dateB = new Date(
          b.published_at || b.created_at || 0
        ).getTime();

        return dateB - dateA;
      });
    }

    return result;
  }

  // 顯示房屋列表
  function render() {
    if (!grid) return;

    const filtered = sortProperties(
      properties.filter(matchesProperty)
    );

    grid.replaceChildren();

    filtered.forEach(property => {
      grid.appendChild(createCard(property));
    });

    if
