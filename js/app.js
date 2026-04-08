// ============================================================
// メンエスNavi - メインアプリケーション
// ============================================================

'use strict';

// --- 設定 ---
const CONFIG = {
  PER_PAGE: 12,
  MAX_BULK: 10,
  STORAGE_KEY_FAV: 'menes_favorites',
  STORAGE_KEY_BULK: 'menes_bulk',
};

// --- 状態管理 ---
const State = {
  currentPage: 1,
  totalPages: 1,
  currentResults: [],
  filters: {},
  viewMode: 'grid', // 'grid' | 'list'
  favorites: new Set(JSON.parse(localStorage.getItem(CONFIG.STORAGE_KEY_FAV) || '[]')),
  bulkSelect: new Set(JSON.parse(localStorage.getItem(CONFIG.STORAGE_KEY_BULK) || '[]')),
};

// --- ユーティリティ ---
const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// 数値IDは数値に、"admin_xxx"形式は文字列のまま返す
function parseJobId(str) {
  const n = parseInt(str, 10);
  return isNaN(n) ? str : n;
}

function saveFavorites() {
  localStorage.setItem(CONFIG.STORAGE_KEY_FAV, JSON.stringify([...State.favorites]));
}

function saveBulk() {
  localStorage.setItem(CONFIG.STORAGE_KEY_BULK, JSON.stringify([...State.bulkSelect]));
}

function renderStars(score) {
  const full = Math.floor(score);
  const half = score % 1 >= 0.5;
  let html = '';
  for (let i = 0; i < 5; i++) {
    if (i < full) html += '★';
    else if (i === full && half) html += '⯨';
    else html += '☆';
  }
  return html;
}

function getAreaLabel(areaKey, prefKey) {
  if (!AREAS[areaKey]) return '';
  const area = AREAS[areaKey];
  if (!prefKey || !area.prefs[prefKey]) return area.label;
  return area.prefs[prefKey].label;
}

// トースト通知
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span>${type === 'success' ? '✓' : 'ℹ'}</span> ${escapeHtml(message)}`;
  container.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('show'));
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// ============================================================
// カード描画
// ============================================================
function buildBadges(job) {
  let html = '<div class="card-badges">';
  if (job.is_new)      html += '<span class="badge badge-new">NEW</span>';
  if (job.is_pickup)   html += '<span class="badge badge-pickup">★ピックアップ</span>';
  if (job.is_campaign) html += '<span class="badge badge-campaign">キャンペーン</span>';
  html += `<span class="badge badge-type">${escapeHtml(job.store_type)}</span>`;
  html += '</div>';
  return html;
}

function buildTagsHtml(tags, max = 5) {
  return tags.slice(0, max).map(t => `<span class="tag">${escapeHtml(t)}</span>`).join('');
}

function buildJobCardGrid(job) {
  const isFav = State.favorites.has(job.id);
  const isBulk = State.bulkSelect.has(job.id);
  const areaLabel = getAreaLabel(job.area, job.pref);

  return `
  <article class="job-card" data-id="${job.id}">
    ${buildBadges(job)}
    <button class="card-fav-btn ${isFav ? 'active' : ''}" data-id="${job.id}" aria-label="お気に入り">
      ${isFav ? '♥' : '♡'}
    </button>
    <a href="detail.html?id=${job.id}" class="card-image-link">
      ${(job.images && job.images.length > 0)
        ? `<img class="card-image" src="${job.images[0]}" alt="${escapeHtml(job.name)}" loading="lazy">`
        : `<div class="card-image-placeholder">🏪</div>`}
    </a>
    <div class="card-body">
      <div class="card-area">📍 ${escapeHtml(areaLabel)} / ${escapeHtml(job.city)}</div>
      <div class="card-name"><a href="detail.html?id=${job.id}">${escapeHtml(job.name)}</a></div>
      <p class="card-catchcopy">${escapeHtml(job.catchcopy)}</p>
      <div class="card-salary">
        <div>
          <div class="salary-main">日給 <span class="amount">${job.salary.daily_min.toLocaleString()}</span>円〜</div>
          <div class="salary-sub">最大 ${job.salary.daily_max.toLocaleString()}円 / バック${job.salary.back_rate}%</div>
        </div>
        <div class="salary-guarantee">保証 ${job.salary.guarantee.toLocaleString()}円</div>
      </div>
      <div class="card-bonus">🎁 お祝い金 ${job.bonus.toLocaleString()}円</div>
      <div class="card-tags">${buildTagsHtml(job.features)}</div>
      <div class="card-meta">
        <span class="meta-stars">${renderStars(job.reviews.score)} <span class="meta-count">(${job.reviews.count}件)</span></span>
        <span>👩 在籍 ${job.in_staff}名</span>
      </div>
    </div>
    <div class="card-footer">
      <a href="detail.html?id=${job.id}" class="btn-detail btn-detail-primary">詳細を見る</a>
      <button class="btn-detail btn-detail-outline btn-bulk-toggle ${isBulk ? 'active' : ''}" data-id="${job.id}">
        ${isBulk ? '✓ 選択中' : '一括応募に追加'}
      </button>
    </div>
  </article>`;
}

function buildJobCardList(job) {
  const isFav = State.favorites.has(job.id);
  const isBulk = State.bulkSelect.has(job.id);
  const areaLabel = getAreaLabel(job.area, job.pref);

  return `
  <article class="job-card-list" data-id="${job.id}">
    <a href="detail.html?id=${job.id}" class="card-image-link">
      ${(job.images && job.images.length > 0)
        ? `<img class="list-card-image" src="${job.images[0]}" alt="${escapeHtml(job.name)}" loading="lazy" style="object-fit:cover">`
        : `<div class="list-card-image">🏪</div>`}
    </a>
    <div class="list-card-body">
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:6px">
        ${job.is_new ? '<span class="badge badge-new">NEW</span>' : ''}
        ${job.is_campaign ? '<span class="badge badge-campaign">キャンペーン</span>' : ''}
        <span class="badge badge-type">${escapeHtml(job.store_type)}</span>
      </div>
      <div class="card-area">📍 ${escapeHtml(areaLabel)} / ${escapeHtml(job.city)}</div>
      <div class="card-name" style="margin-bottom:4px"><a href="detail.html?id=${job.id}">${escapeHtml(job.name)}</a></div>
      <p class="card-catchcopy">${escapeHtml(job.catchcopy)}</p>
      <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
        <span class="salary-main" style="font-size:16px">日給 ${job.salary.daily_min.toLocaleString()}円〜${job.salary.daily_max.toLocaleString()}円</span>
        <span class="card-bonus" style="margin-bottom:0">🎁 お祝い金 ${job.bonus.toLocaleString()}円</span>
      </div>
      <div class="card-tags" style="margin-top:8px">${buildTagsHtml(job.features, 4)}</div>
    </div>
    <div class="list-card-actions">
      <a href="detail.html?id=${job.id}" class="btn-detail btn-detail-primary" style="width:100%;display:block;text-align:center">詳細を見る</a>
      <button class="btn-detail btn-detail-outline btn-bulk-toggle ${isBulk ? 'active' : ''}" data-id="${job.id}" style="width:100%">
        ${isBulk ? '✓ 選択中' : '+ 一括応募'}
      </button>
      <button class="card-fav-btn ${isFav ? 'active' : ''}" data-id="${job.id}" style="position:static;margin:0 auto">
        ${isFav ? '♥' : '♡'}
      </button>
    </div>
  </article>`;
}

// ============================================================
// 一覧ページ
// ============================================================
function initListPage() {
  const jobsContainer = document.getElementById('jobs-container');
  const paginationEl   = document.getElementById('pagination');
  const resultCount    = document.getElementById('result-count');
  const sortSelect     = document.getElementById('sort-select');
  const viewBtns       = $$('.view-btn');
  const filterForm     = document.getElementById('filter-form');
  const bulkBanner     = document.getElementById('bulk-banner');
  const bulkCount      = document.getElementById('bulk-count');
  const btnBulkApply   = document.getElementById('btn-bulk-apply');
  const btnBulkClear   = document.getElementById('btn-bulk-clear');
  const btnFilterMobile = document.getElementById('btn-filter-mobile');
  const sidebar        = document.getElementById('sidebar');

  if (!jobsContainer) return;

  // URLパラメーター読み込み
  const params = new URLSearchParams(location.search);
  if (params.get('area'))    State.filters.area = params.get('area');
  if (params.get('pref'))    State.filters.pref = params.get('pref');
  if (params.get('city'))    State.filters.city = params.get('city');
  if (params.get('keyword')) State.filters.keyword = params.get('keyword');
  if (params.get('feature')) State.filters.features = [params.get('feature')];

  // 初期フォーム値セット
  if (filterForm) syncFormToFilters(filterForm);

  renderList();
  updateBulkBanner();

  // ソート変更
  if (sortSelect) {
    sortSelect.addEventListener('change', () => {
      State.filters.sort = sortSelect.value;
      State.currentPage = 1;
      renderList();
    });
  }

  // 表示切替
  viewBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      viewBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      State.viewMode = btn.dataset.view;
      renderList();
    });
  });

  // フィルター変更
  if (filterForm) {
    filterForm.addEventListener('change', () => {
      collectFilters(filterForm);
      State.currentPage = 1;
      renderList();
    });
  }

  // 一括応募操作
  if (btnBulkApply) {
    btnBulkApply.addEventListener('click', () => {
      if (State.bulkSelect.size === 0) return;
      const ids = [...State.bulkSelect].join(',');
      window.location.href = `apply.html?ids=${ids}`;
    });
  }

  if (btnBulkClear) {
    btnBulkClear.addEventListener('click', () => {
      State.bulkSelect.clear();
      saveBulk();
      updateBulkBanner();
      $$('.btn-bulk-toggle').forEach(btn => {
        btn.classList.remove('active');
        btn.textContent = '一括応募に追加';
      });
    });
  }

  // モバイルフィルター
  if (btnFilterMobile && sidebar) {
    btnFilterMobile.addEventListener('click', () => {
      sidebar.classList.toggle('mobile-open');
    });
  }

  // イベント委任: お気に入り・一括応募
  jobsContainer.addEventListener('click', e => {
    const favBtn = e.target.closest('.card-fav-btn');
    if (favBtn) {
      const id = parseJobId(favBtn.dataset.id);
      toggleFavorite(id, favBtn);
      return;
    }
    const bulkBtn = e.target.closest('.btn-bulk-toggle');
    if (bulkBtn) {
      const id = parseJobId(bulkBtn.dataset.id);
      toggleBulk(id, bulkBtn);
      return;
    }
  });

  // サイドバーアコーディオン
  $$('.sidebar-title').forEach(title => {
    title.addEventListener('click', () => {
      title.closest('.sidebar-box').classList.toggle('collapsed');
    });
  });

  // リセットボタン
  const btnReset = document.getElementById('btn-filter-reset');
  if (btnReset) {
    btnReset.addEventListener('click', () => {
      State.filters = {};
      if (filterForm) filterForm.reset();
      $$('.filter-chip').forEach(c => c.classList.remove('active'));
      State.currentPage = 1;
      renderList();
    });
  }

  // フィルターチップ（特徴タグ）
  $$('.filter-chip[data-feature]').forEach(chip => {
    chip.addEventListener('click', () => {
      chip.classList.toggle('active');
      const selected = $$('.filter-chip[data-feature].active').map(c => c.dataset.feature);
      State.filters.features = selected.length > 0 ? selected : undefined;
      State.currentPage = 1;
      renderList();
    });
  });
}

function collectFilters(form) {
  const data = new FormData(form);
  State.filters.keyword    = data.get('keyword') || undefined;
  State.filters.area       = data.get('area') || undefined;
  State.filters.pref       = data.get('pref') || undefined;
  State.filters.city       = data.get('city') || undefined;
  State.filters.store_type = data.get('store_type') || undefined;
  State.filters.daily_min  = data.get('daily_min') || undefined;

  // チェックボックス
  State.filters.is_new      = form.querySelector('[name="is_new"]')?.checked || undefined;
  State.filters.is_campaign = form.querySelector('[name="is_campaign"]')?.checked || undefined;
}

function syncFormToFilters(form) {
  if (State.filters.keyword && form.querySelector('[name="keyword"]'))
    form.querySelector('[name="keyword"]').value = State.filters.keyword;
  if (State.filters.area && form.querySelector('[name="area"]'))
    form.querySelector('[name="area"]').value = State.filters.area;
}

function renderList() {
  const jobsContainer = document.getElementById('jobs-container');
  const paginationEl   = document.getElementById('pagination');
  const resultCount    = document.getElementById('result-count');
  if (!jobsContainer) return;

  const results = searchJobs(State.filters);
  State.currentResults = results;
  State.totalPages = Math.max(1, Math.ceil(results.length / CONFIG.PER_PAGE));
  if (State.currentPage > State.totalPages) State.currentPage = State.totalPages;

  const start = (State.currentPage - 1) * CONFIG.PER_PAGE;
  const pageItems = results.slice(start, start + CONFIG.PER_PAGE);

  if (resultCount) {
    resultCount.innerHTML = `<strong>${results.length}</strong> 件の求人が見つかりました
      <span style="font-size:13px;color:var(--text-muted)">（${start + 1}〜${Math.min(start + CONFIG.PER_PAGE, results.length)}件目を表示）</span>`;
  }

  if (pageItems.length === 0) {
    jobsContainer.innerHTML = `
      <div class="empty-state">
        <div class="icon">🔍</div>
        <h3>条件に合う求人が見つかりませんでした</h3>
        <p>検索条件を変更してみてください。</p>
      </div>`;
    if (paginationEl) paginationEl.innerHTML = '';
    return;
  }

  if (State.viewMode === 'grid') {
    jobsContainer.className = 'jobs-grid';
    jobsContainer.innerHTML = pageItems.map(buildJobCardGrid).join('');
  } else {
    jobsContainer.className = 'jobs-list';
    jobsContainer.innerHTML = pageItems.map(buildJobCardList).join('');
  }

  if (paginationEl) renderPagination(paginationEl);
}

function renderPagination(container) {
  const total = State.totalPages;
  const cur   = State.currentPage;
  if (total <= 1) { container.innerHTML = ''; return; }

  let html = '';
  html += `<button class="page-btn" data-page="${cur - 1}" ${cur === 1 ? 'disabled' : ''}>‹ 前へ</button>`;

  const pages = buildPageRange(cur, total);
  pages.forEach(p => {
    if (p === '...') {
      html += `<span class="page-btn" style="cursor:default;border:none">…</span>`;
    } else {
      html += `<button class="page-btn ${p === cur ? 'active' : ''}" data-page="${p}">${p}</button>`;
    }
  });

  html += `<button class="page-btn" data-page="${cur + 1}" ${cur === total ? 'disabled' : ''}>次へ ›</button>`;

  container.innerHTML = html;
  container.querySelectorAll('.page-btn[data-page]').forEach(btn => {
    if (!btn.disabled) {
      btn.addEventListener('click', () => {
        State.currentPage = parseInt(btn.dataset.page);
        renderList();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }
  });
}

function buildPageRange(cur, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = [1];
  if (cur > 3) pages.push('...');
  for (let i = Math.max(2, cur - 1); i <= Math.min(total - 1, cur + 1); i++) pages.push(i);
  if (cur < total - 2) pages.push('...');
  pages.push(total);
  return pages;
}

// ============================================================
// 詳細ページ
// ============================================================
function initDetailPage() {
  const params = new URLSearchParams(location.search);
  const id = parseJobId(params.get("id"));
  if (!id) { location.href = 'jobs.html'; return; }

  const job = getJobById(id);
  if (!job) { location.href = 'jobs.html'; return; }

  renderDetail(job);
}

function renderDetail(job) {
  document.title = `${job.name} | ESTEL WORK`;

  const areaLabel = getAreaLabel(job.area, job.pref);

  // パンくず
  const bc = document.getElementById('breadcrumb');
  if (bc) {
    bc.innerHTML = `<ol>
      <li><a href="index.html">トップ</a></li>
      <li><a href="jobs.html?area=${job.area}">${escapeHtml(areaLabel)}</a></li>
      <li><a href="jobs.html?pref=${job.pref}">${escapeHtml(getAreaLabel(job.area, job.pref))}</a></li>
      <li>${escapeHtml(job.name)}</li>
    </ol>`;
  }

  // 画像ギャラリー
  const gallery = document.getElementById('detail-gallery');
  if (gallery) {
    if (job.images && job.images.length > 0) {
      gallery.innerHTML = `<div class="detail-images">${job.images.map(src =>
        `<img src="${src}" alt="${escapeHtml(job.name)}" class="detail-image" loading="lazy">`
      ).join('')}</div>`;
      gallery.style.display = '';
    } else {
      gallery.style.display = 'none';
    }
  }

  // ヘッダー
  const header = document.getElementById('detail-header');
  if (header) {
    const salaryHtml = (job.salary && (job.salary.daily_min > 0 || job.salary.daily_max > 0)) ? `
      <div class="detail-salary-block">
        ${job.salary.daily_min > 0 ? `<div><div class="salary-item-label">日給（最小）</div><div class="salary-item-value">${job.salary.daily_min.toLocaleString()}円</div></div>` : ''}
        ${job.salary.daily_max > 0 ? `<div><div class="salary-item-label">日給（最大）</div><div class="salary-item-value">${job.salary.daily_max.toLocaleString()}円</div></div>` : ''}
        ${job.bonus > 0 ? `<div><div class="salary-item-label">お祝い金</div><div class="salary-item-value accent">${job.bonus.toLocaleString()}円</div></div>` : ''}
      </div>` : '';
    header.innerHTML = `
      <div class="detail-badges">
        ${job.is_new ? '<span class="badge badge-new">NEW</span>' : ''}
        ${job.is_pickup ? '<span class="badge badge-pickup">★ピックアップ</span>' : ''}
        ${job.is_campaign ? '<span class="badge badge-campaign">キャンペーン</span>' : ''}
        ${job.store_type ? `<span class="badge badge-type">${escapeHtml(job.store_type)}</span>` : ''}
      </div>
      <div class="detail-meta">
        ${(job.area || job.city) ? `<span>📍 ${escapeHtml(areaLabel)}${job.city ? ' / ' + escapeHtml(job.city) : ''}</span>` : ''}
        ${(job.hours && job.hours.start) ? `<span>⏱ ${escapeHtml(job.hours.start)}〜${escapeHtml(job.hours.end)}</span>` : ''}
        ${(job.hours && job.hours.flexible) ? '<span style="color:var(--success);font-weight:700">シフト自由</span>' : ''}
      </div>
      <h1 class="detail-name">${escapeHtml(job.name)}</h1>
      ${job.catchcopy ? `<p class="detail-catchcopy">${escapeHtml(job.catchcopy)}</p>` : ''}
      ${salaryHtml}`;
  }

  // 基本情報
  const info = document.getElementById('detail-info');
  if (info) {
    const rows = [
      job.store_type ? `<tr><th>店舗形態</th><td>${escapeHtml(job.store_type)}</td></tr>` : '',
      job.address ? `<tr><th>勤務地</th><td>${escapeHtml(job.address)}</td></tr>` : '',
      job.access ? `<tr><th>アクセス</th><td>${escapeHtml(job.access)}</td></tr>` : '',
      (job.hours && job.hours.start) ? `<tr><th>営業時間</th><td>${escapeHtml(job.hours.start)}〜${escapeHtml(job.hours.end)}${job.hours.flexible ? '（シフト柔軟）' : ''}</td></tr>` : '',
      (job.salary && (job.salary.daily_min > 0 || job.salary.daily_max > 0)) ? `<tr><th>日給</th><td>${job.salary.daily_min.toLocaleString()}円〜${job.salary.daily_max.toLocaleString()}円</td></tr>` : '',
      (job.salary && job.salary.back_rate > 0) ? `<tr><th>バック率</th><td>${job.salary.back_rate}%</td></tr>` : '',
      (job.salary && job.salary.guarantee > 0) ? `<tr><th>日給保証</th><td>${job.salary.guarantee.toLocaleString()}円</td></tr>` : '',
      (job.bonus > 0) ? `<tr><th>お祝い金</th><td><strong style="color:var(--accent)">${job.bonus.toLocaleString()}円</strong></td></tr>` : '',
      (job.conditions) ? `<tr><th>応募資格</th><td>${job.conditions.age_min}歳〜${job.conditions.age_max}歳${job.conditions.experience ? '' : '（未経験歓迎）'}</td></tr>` : '',
      job.tel ? `<tr><th>連絡先</th><td>${escapeHtml(job.tel)}</td></tr>` : '',
    ].filter(Boolean).join('');
    info.innerHTML = `
      <div class="detail-box-title">📋 基本情報</div>
      <table class="detail-table"><tbody>${rows}</tbody></table>`;
  }

  // 仕事内容
  const desc = document.getElementById('detail-desc');
  if (desc) {
    if (job.description) {
      desc.innerHTML = `
        <div class="detail-box-title">💆 仕事内容</div>
        <p style="font-size:15px;line-height:1.8;color:var(--text-light)">${escapeHtml(job.description)}</p>`;
      desc.style.display = '';
    } else {
      desc.style.display = 'none';
    }
  }

  // 特徴タグ
  const tags = document.getElementById('detail-tags');
  if (tags) {
    if (job.features && job.features.length > 0) {
      tags.innerHTML = `
        <div class="detail-box-title">✨ こんな方に向いています</div>
        <div class="card-tags" style="gap:10px">${job.features.map(t =>
          `<span class="tag" style="font-size:13px;padding:6px 14px">${escapeHtml(t)}</span>`
        ).join('')}</div>`;
      tags.style.display = '';
    } else {
      tags.style.display = 'none';
    }
  }

  // コース表
  const courses = document.getElementById('detail-courses');
  if (courses) {
    const validCourses = (job.courses || []).filter(c => c.name && c.price > 0);
    if (validCourses.length > 0) {
      const showBack = job.salary && job.salary.back_rate > 0;
      courses.innerHTML = `
        <div class="detail-box-title">💰 コース・料金</div>
        <table class="course-table" style="border-radius:8px;overflow:hidden">
          <thead><tr><th>コース名</th><th>料金</th>${showBack ? '<th>セラピスト取分（目安）</th>' : ''}</tr></thead>
          <tbody>${validCourses.map(c => `
            <tr>
              <td>${escapeHtml(c.name)}</td>
              <td class="price">${c.price.toLocaleString()}円</td>
              ${showBack ? `<td>${Math.round(c.price * job.salary.back_rate / 100).toLocaleString()}円（バック${job.salary.back_rate}%）</td>` : ''}
            </tr>`).join('')}</tbody>
        </table>`;
      courses.style.display = '';
    } else {
      courses.style.display = 'none';
    }
  }

  // 口コミ
  const reviews = document.getElementById('detail-reviews');
  if (reviews) {
    reviews.innerHTML = `
      <div class="detail-box-title">⭐ 口コミ・評判</div>
      <div style="text-align:center;padding:32px 16px;color:var(--text-muted)">
        <div style="font-size:32px;margin-bottom:8px">💬</div>
        <div style="font-size:15px;font-weight:700;margin-bottom:4px">口コミはまだありません</div>
        <div style="font-size:13px">近日公開予定</div>
      </div>`;
  }

  // サイドバー
  const sidebar = document.getElementById('detail-sidebar');
  if (sidebar) {
    const jobId = String(job.id);
    const isFav = State.favorites.has(parseJobId(jobId));
    const bonusHtml = job.bonus > 0 ? `<div class="apply-box-bonus">🎁 お祝い金 ${job.bonus.toLocaleString()}円</div>` : '';
    sidebar.innerHTML = `
      <div class="apply-box">
        <div class="apply-box-header">
          <div class="apply-box-name">${escapeHtml(job.name)}</div>
          ${bonusHtml}
        </div>
        <div class="apply-box-body">
          ${(job.salary && (job.salary.daily_min > 0 || job.salary.daily_max > 0)) ? `
          <div class="apply-salary">
            <div class="label">日給</div>
            <div class="value">${job.salary.daily_min.toLocaleString()}円〜<span class="max">${job.salary.daily_max.toLocaleString()}円</span></div>
          </div>` : ''}
          <button class="btn-apply" id="btn-apply-main" data-id="${jobId}">📩 今すぐ応募する</button>
          <button class="btn-fav-detail ${isFav ? 'active' : ''}" id="btn-fav-detail" data-id="${jobId}">
            ${isFav ? '♥ お気に入り済み' : '♡ お気に入りに追加'}
          </button>
        </div>
      </div>
      ${job.tel ? `
      <div class="sidebar-box" style="background:#fff;padding:16px">
        <div style="font-size:13px;font-weight:800;color:var(--text);margin-bottom:10px">📞 電話で問い合わせ</div>
        <div style="font-size:20px;font-weight:900;color:var(--primary);margin-bottom:8px">${escapeHtml(job.tel)}</div>
        ${(job.hours && job.hours.start) ? `<div style="font-size:12px;color:var(--text-muted)">受付時間：${escapeHtml(job.hours.start)}〜${escapeHtml(job.hours.end)}</div>` : ''}
      </div>` : ''}`;

    document.getElementById('btn-apply-main')?.addEventListener('click', () => {
      openApplyModal(job);
    });

    const favBtn = document.getElementById('btn-fav-detail');
    favBtn?.addEventListener('click', () => {
      const id = parseJobId(favBtn.dataset.id);
      toggleFavorite(id, favBtn);
      favBtn.innerHTML = State.favorites.has(id) ? '♥ お気に入り済み' : '♡ お気に入りに追加';
    });
  }
}

// ============================================================
// お気に入り・一括応募
// ============================================================
function toggleFavorite(id, btn) {
  if (State.favorites.has(id)) {
    State.favorites.delete(id);
    showToast('お気に入りから削除しました');
  } else {
    State.favorites.add(id);
    showToast('お気に入りに追加しました', 'success');
  }
  saveFavorites();
  if (btn) {
    btn.classList.toggle('active', State.favorites.has(id));
    btn.textContent = State.favorites.has(id) ? '♥' : '♡';
  }
  updateFavCount();
}

function toggleBulk(id, btn) {
  if (State.bulkSelect.has(id)) {
    State.bulkSelect.delete(id);
    if (btn) { btn.classList.remove('active'); btn.textContent = '一括応募に追加'; }
    showToast('一括応募リストから削除しました');
  } else {
    if (State.bulkSelect.size >= CONFIG.MAX_BULK) {
      showToast(`一括応募は最大${CONFIG.MAX_BULK}件までです`);
      return;
    }
    State.bulkSelect.add(id);
    if (btn) { btn.classList.add('active'); btn.textContent = '✓ 選択中'; }
    showToast('一括応募リストに追加しました', 'success');
  }
  saveBulk();
  updateBulkBanner();
}

function updateBulkBanner() {
  const banner = document.getElementById('bulk-banner');
  const countEl = document.getElementById('bulk-count');
  if (!banner) return;
  if (State.bulkSelect.size > 0) {
    banner.classList.add('visible');
    if (countEl) countEl.textContent = State.bulkSelect.size;
  } else {
    banner.classList.remove('visible');
  }
}

function updateFavCount() {
  const el = document.getElementById('fav-count');
  if (el) el.textContent = State.favorites.size;
}

// ============================================================
// 応募モーダル
// ============================================================
function openApplyModal(job) {
  const overlay = document.getElementById('apply-modal');
  if (!overlay) return;
  document.getElementById('modal-job-name').textContent = job.name;
  overlay.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeApplyModal() {
  const overlay = document.getElementById('apply-modal');
  if (!overlay) return;
  overlay.classList.remove('open');
  document.body.style.overflow = '';
}

// ============================================================
// ランキングカード
// ============================================================
function buildRankingCard(job, rank) {
  const isFav = State.favorites.has(job.id);
  const isBulk = State.bulkSelect.has(job.id);
  const rankClass = rank === 1 ? 'rank-gold' : rank === 2 ? 'rank-silver' : rank === 3 ? 'rank-bronze' : '';
  return `
  <article class="ranking-card ${rankClass}" data-id="${job.id}">
    <div class="ranking-num-wrap">
      <div class="ranking-num">${rank}</div>
      ${rank <= 3 ? '<div class="ranking-crown">' + (rank===1?'👑':rank===2?'🥈':'🥉') + '</div>' : ''}
    </div>
    <a href="detail.html?id=${job.id}" class="ranking-img-link">
      ${(job.images && job.images.length > 0)
        ? `<img class="ranking-img" src="${job.images[0]}" alt="${escapeHtml(job.name)}" loading="lazy">`
        : `<div class="ranking-img ranking-img-placeholder">🏪</div>`}
    </a>
    <div class="ranking-body">
      <div class="ranking-head">
        ${job.is_new ? '<span class="badge badge-new">NEW</span>' : ''}
        ${job.is_campaign ? '<span class="badge badge-campaign">キャンペーン</span>' : ''}
        <span class="badge badge-type">${escapeHtml(job.store_type)}</span>
      </div>
      <div class="ranking-name"><a href="detail.html?id=${job.id}">${escapeHtml(job.name)}</a></div>
      <p class="ranking-catchcopy">${escapeHtml(job.catchcopy)}</p>
      <div class="ranking-info">
        <span class="ri-area">📍 ${escapeHtml(job.city)}</span>
        <span class="ri-stars">${renderStars(job.reviews.score)} <em>(${job.reviews.count}件)</em></span>
      </div>
    </div>
    <div class="ranking-salary">
      <div class="rs-label">日給</div>
      <div class="rs-value">${job.salary.daily_min.toLocaleString()}円〜</div>
      <div class="rs-max">最大 ${job.salary.daily_max.toLocaleString()}円</div>
      <div class="rs-bonus">🎁 ${job.bonus.toLocaleString()}円</div>
    </div>
    <div class="ranking-actions">
      <a href="detail.html?id=${job.id}" class="btn-detail btn-detail-primary">詳細を見る</a>
      <button class="btn-detail btn-detail-outline btn-bulk-toggle ${isBulk ? 'active' : ''}" data-id="${job.id}">
        ${isBulk ? '✓ 選択中' : '+ 一括応募'}
      </button>
      <button class="card-fav-btn ${isFav ? 'active' : ''}" data-id="${job.id}" style="position:static;margin:4px auto 0">
        ${isFav ? '♥' : '♡'}
      </button>
    </div>
  </article>`;
}

// ============================================================
// トップページ
// ============================================================
function initIndexPage() {
  const region = REGION_CONFIG;

  // エリア名をDOMに反映
  ['local-area-name', 'ranking-area-label', 'pickup-area-label'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.textContent = region.label;
  });

  // 実データから集計（localStorageマージ済みのJOBSを使用）
  const localJobs = getLocalJobs(region);

  // 掲載件数
  const countEl = document.getElementById('lh-count');
  if (countEl) countEl.textContent = localJobs.length;

  // バック率最高値（実データのみ）
  const backRateEl = document.getElementById('lh-back-rate');
  if (backRateEl) {
    const maxBack = localJobs.length
      ? Math.max(...localJobs.map(j => j.salary?.back_rate || 0))
      : 0;
    backRateEl.textContent = maxBack > 0 ? maxBack : '—';
  }

  // お祝い金最高値（実データのみ）
  const bonusEl = document.getElementById('lh-bonus');
  if (bonusEl) {
    const maxBonus = localJobs.length
      ? Math.max(...localJobs.map(j => j.bonus || 0))
      : 0;
    if (maxBonus >= 10000) bonusEl.textContent = Math.floor(maxBonus / 10000) + '万';
    else if (maxBonus > 0) bonusEl.textContent = maxBonus.toLocaleString();
    else bonusEl.textContent = '—';
  }

  // 都市チップ
  const cityChips = document.getElementById('local-city-chips');
  if (cityChips) {
    cityChips.innerHTML = region.cities.map(c =>
      `<a href="jobs.html?pref=${region.pref}&city=${encodeURIComponent(c)}" class="city-chip">${escapeHtml(c)}</a>`
    ).join('') + `<a href="jobs.html?pref=${region.pref}" class="city-chip city-chip-all">すべて</a>`;
  }

  // ランキングリンク
  const rankMoreLink = document.getElementById('ranking-more-link');
  if (rankMoreLink) rankMoreLink.href = `jobs.html?pref=${region.pref}`;

  // ランキング描画
  const rankingContainer = document.getElementById('local-ranking');
  if (rankingContainer) {
    const ranked = getLocalRanking(region, 10);
    if (ranked.length === 0) {
      rankingContainer.innerHTML = `
        <div class="empty-state">
          <div class="icon">📋</div>
          <h3>現在掲載中の求人はありません</h3>
          <p>管理画面から求人を追加すると、ここに表示されます。</p>
        </div>`;
    } else {
      rankingContainer.innerHTML = ranked.map((j, i) => buildRankingCard(j, i + 1)).join('');
      bindCardEvents(rankingContainer);
    }
  }

  // おすすめ求人
  const pickupContainer = document.getElementById('local-pickup');
  if (pickupContainer) {
    const pickups = getLocalPickup(region, 4);
    if (pickups.length === 0) {
      pickupContainer.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1">
          <div class="icon">🌸</div>
          <h3>おすすめ求人はまだありません</h3>
          <p>管理画面で「ピックアップ」に設定した求人がここに表示されます。</p>
        </div>`;
    } else {
      pickupContainer.innerHTML = pickups.map(buildJobCardGrid).join('');
      bindCardEvents(pickupContainer);
    }
  }

  // 全国検索フォーム
  const heroForm = document.getElementById('hero-search-form');
  if (heroForm) {
    heroForm.addEventListener('submit', e => {
      e.preventDefault();
      const kw   = heroForm.querySelector('[name="keyword"]').value.trim();
      const area = heroForm.querySelector('[name="area"]').value;
      const params = new URLSearchParams();
      if (kw)   params.set('keyword', kw);
      if (area) params.set('area', area);
      window.location.href = `jobs.html?${params.toString()}`;
    });
  }

  // 特集タグクリック
  $$('.tag-chip[data-feature]').forEach(chip => {
    chip.addEventListener('click', () => {
      const f = chip.dataset.feature;
      window.location.href = `jobs.html?pref=${region.pref}&feature=${encodeURIComponent(f)}`;
    });
  });
}

function bindCardEvents(container) {
  container.addEventListener('click', e => {
    const favBtn = e.target.closest('.card-fav-btn');
    if (favBtn) { toggleFavorite(parseJobId(favBtn.dataset.id), favBtn); return; }
    const bulkBtn = e.target.closest('.btn-bulk-toggle');
    if (bulkBtn) { toggleBulk(parseJobId(bulkBtn.dataset.id), bulkBtn); return; }
  });
}

// ============================================================
// 共通初期化
// ============================================================
function initCommon() {
  // スクロールトップ
  const scrollTopBtn = document.getElementById('scroll-top');
  if (scrollTopBtn) {
    window.addEventListener('scroll', () => {
      scrollTopBtn.classList.toggle('visible', window.scrollY > 400);
    });
    scrollTopBtn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  }

  // ハンバーガーメニュー
  const hamburger = document.getElementById('hamburger');
  const nav = document.querySelector('.header-nav');
  if (hamburger && nav) {
    hamburger.addEventListener('click', () => nav.classList.toggle('mobile-open'));
    document.addEventListener('click', e => {
      if (!hamburger.contains(e.target) && !nav.contains(e.target)) {
        nav.classList.remove('mobile-open');
      }
    });
  }

  // ヘッダー検索
  const headerForm = document.getElementById('header-search-form');
  if (headerForm) {
    headerForm.addEventListener('submit', e => {
      e.preventDefault();
      const kw = headerForm.querySelector('input').value.trim();
      if (kw) window.location.href = `jobs.html?keyword=${encodeURIComponent(kw)}`;
    });
  }

  // モーダル閉じる
  const modalOverlay = document.getElementById('apply-modal');
  if (modalOverlay) {
    modalOverlay.addEventListener('click', e => {
      if (e.target === modalOverlay) closeApplyModal();
    });
    document.getElementById('modal-close')?.addEventListener('click', closeApplyModal);
  }

  // 応募フォーム送信
  const applyForm = document.getElementById('apply-form');
  if (applyForm) {
    applyForm.addEventListener('submit', e => {
      e.preventDefault();
      closeApplyModal();
      showToast('応募が完了しました！担当者からご連絡いたします。', 'success');
    });
  }

  // お気に入り数表示
  updateFavCount();
  updateBulkBanner();
}

// ============================================================
// エントリーポイント
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  initCommon();

  const page = document.body.dataset.page;
  if (page === 'index')  initIndexPage();
  if (page === 'list')   initListPage();
  if (page === 'detail') initDetailPage();
});
