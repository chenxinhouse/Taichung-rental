(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  const grid = $('#propertyGrid');
  const count = $('#resultCount');
  const emptyState = $('#emptyState');
  const demoNotice = $('#demoNotice');

  let db = null;
  let properties = [];
  let photos = [];

  const money = value => Number(value || 0).toLocaleString('zh-TW');

  function normalizeText(value) {
    return String(value || '').trim().toLowerCase();
  }

  function getOptions(property) {
    const pets = Array.isArray(property.pet_options)
      ? property.pet_options : [];
    const features = Array.isArray(property.features)
      ? property.features : [];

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

  function getPropertyPhotos(propertyId) {
    return photos
      .filter(photo => photo.property_id === propertyId)
      .sort((a, b) =>
        Number(a.sort_order || 0) - Number(b.sort_order || 0)
      )
      .map(photo => photoUrl(photo.storage_path))
      .filter(Boolean);
  }

  function createCard(property) {
    const options = getOptions(property);
    const images = getPropertyPhotos(property.id);

    const card = document.createElement('article');
    card.className = 'property-card';

    const photoArea = document.createElement('div');
    photoArea.className = 'property-card-photo';

    if (images.length) {
      const image = document.createElement('img');

      image.src = images[0];
      image.alt = property.title || '房屋照片';
      image.loading = 'lazy';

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

    card.tabIndex = 0;
    card.setAttribute('role', 'link');
    card.setAttribute(
      'aria-label',
      `查看${title.textContent}詳細資料`
    );

    const detailUrl =
      `property.html?id=${encodeURIComponent(property.id)}`;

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

  function selectedValues(name) {
    return $$(`input[name="${name}"]:checked`)
      .map(input => input.value);
  }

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

  function render() {
    if (!grid) return;

    const filtered = sortProperties(
      properties.filter(matchesProperty)
    );

    grid.replaceChildren();

    filtered.forEach(property => {
      grid.appendChild(createCard(property));
    });

    if (count) {
      count.textContent = `共 ${filtered.length} 間物件`;
    }

    const noResults = filtered.length === 0;

    if (emptyState) {
      emptyState.hidden = !noResults;
    }

    grid.hidden = noResults;
  }

  function clearFilters() {
    if ($('#district')) {
      $('#district').value = '';
    }

    if ($('#minRent')) {
      $('#minRent').value = '';
    }

    if ($('#maxRent')) {
      $('#maxRent').value = '';
    }

    if ($('#keyword')) {
      $('#keyword').value = '';
    }

    $$(
      'input[name="kind"], input[name="pet"], input[name="feature"]'
    ).forEach(input => {
      input.checked = false;
    });

    if ($('#sort')) {
      $('#sort').value = 'newest';
    }

    render();
  }

  function bindEvents() {
    $('#applyFilters')?.addEventListener('click', render);
    $('#searchButton')?.addEventListener('click', render);
    $('#resetButton')?.addEventListener('click', clearFilters);
    $('#clearFilters')?.addEventListener('click', clearFilters);
    $('#emptyReset')?.addEventListener('click', clearFilters);

    $('#keyword')?.addEventListener('keydown', event => {
      if (event.key === 'Enter') {
        render();
      }
    });

    $('#sort')?.addEventListener('change', render);

    $$('[data-max]').forEach(button => {
      button.addEventListener('click', () => {
        if ($('#minRent')) {
          $('#minRent').value = '';
        }

        if ($('#maxRent')) {
          $('#maxRent').value = button.dataset.max;
        }

        render();
      });
    });
  }

  async function loadProperties() {
    if (!grid) return;

    try {
      if (
        !window.supabase ||
        !window.SUPABASE_URL ||
        !window.SUPABASE_PUBLISHABLE_KEY
      ) {
        throw new Error(
          'Supabase 設定未載入，請確認 supabase-config.js。'
        );
      }

      db = window.supabase.createClient(
        window.SUPABASE_URL,
        window.SUPABASE_PUBLISHABLE_KEY
      );

      const [propertyResult, photoResult] = await Promise.all([
        db.from('properties')
          .select('*')
          .eq('status', 'published')
          .order('published_at', { ascending: false }),

        db.from('property_photos')
          .select('id,property_id,storage_path,sort_order')
          .order('sort_order', { ascending: true })
      ]);

      if (propertyResult.error) {
        throw propertyResult.error;
      }

      if (photoResult.error) {
        throw photoResult.error;
      }

      properties = propertyResult.data || [];
      photos = photoResult.data || [];

      if (demoNotice) {
        demoNotice.hidden = true;
      }

      if (!properties.length) {
        grid.innerHTML =
          '<p class="empty-message">目前沒有已上架的房屋。</p>';

        if (count) {
          count.textContent = '共 0 間物件';
        }

        if (emptyState) {
          emptyState.hidden = true;
        }

        return;
      }

      render();

    } catch (error) {
      console.error('房屋列表載入失敗：', error);

      grid.innerHTML =
        '<p class="empty-message">房屋資料載入失敗，請稍後重新整理。若持續發生，請確認 Supabase 設定及資料表權限。</p>';

      if (count) {
        count.textContent = '房屋資料載入失敗';
      }

      if (demoNotice) {
        demoNotice.hidden = false;
        demoNotice.textContent =
          '目前無法讀取正式房源，請確認 Supabase 設定與資料表權限。';
      }
    }
  }

  bindEvents();
  loadProperties();

})();
