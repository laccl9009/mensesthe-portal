// ============================================================
// ESTEL WORK 管理画面 JavaScript
// ============================================================
'use strict';

const STORAGE_KEY   = 'mensesthe_jobs';
const PASS_KEY      = 'estelwork_admin_pass';
const MEDIA_KEY     = 'estelwork_admin_media';
const DEFAULT_PASS  = 'admin1234';
const MAX_IMG_SIZE  = 4 * 1024 * 1024;  // 4MB
const MAX_VID_SIZE  = 8 * 1024 * 1024;  // 8MB

// ---- 状態 ----
const adminState = {
  jobs:         [],
  mediaFiles:   [],  // 現在編集中のメディア [{type, dataUrl, name}]
  selectedJobs: new Set(),
  editingId:    null,
};

// ============================================================
// ストレージ
// ============================================================
function loadJobs() {
  try {
    adminState.jobs = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  } catch { adminState.jobs = []; }
}

function saveJobs() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(adminState.jobs));
}

function loadMedia(jobId) {
  try {
    return JSON.parse(localStorage.getItem(`${MEDIA_KEY}_${jobId}`) || '[]');
  } catch { return []; }
}

function saveMedia(jobId, mediaArr) {
  try {
    localStorage.setItem(`${MEDIA_KEY}_${jobId}`, JSON.stringify(mediaArr));
  } catch(e) {
    showToast('メディアの保存に失敗しました（容量不足の可能性）', 'error');
  }
}

function deleteMedia(jobId) {
  localStorage.removeItem(`${MEDIA_KEY}_${jobId}`);
}

// ============================================================
// 認証
// ============================================================
function getPassword() {
  return localStorage.getItem(PASS_KEY) || DEFAULT_PASS;
}

function checkLogin() {
  return sessionStorage.getItem('estelwork_admin_auth') === '1';
}

function login(pass) {
  if (pass === getPassword()) {
    sessionStorage.setItem('estelwork_admin_auth', '1');
    return true;
  }
  return false;
}

function logout() {
  sessionStorage.removeItem('estelwork_admin_auth');
  location.reload();
}

// ============================================================
// ナビゲーション
// ============================================================
const PAGE_TITLES = {
  dashboard: 'ダッシュボード',
  jobs:      '求人管理',
  'job-form':'求人を追加 / 編集',
  settings:  '設定・エクスポート',
};

function showPage(pageId) {
  document.querySelectorAll('.page').forEach(p => p.hidden = true);
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  const page = document.getElementById(`page-${pageId}`);
  if (page) page.hidden = false;

  const navItem = document.querySelector(`.nav-item[data-page="${pageId}"]`);
  if (navItem) navItem.classList.add('active');

  document.getElementById('topbar-title').textContent = PAGE_TITLES[pageId] || '';

  if (pageId === 'dashboard') renderDashboard();
  if (pageId === 'jobs')      renderJobList();
  if (pageId === 'settings')  renderSettings();

  // モバイル: サイドバーを閉じる
  document.getElementById('admin-sidebar').classList.remove('open');
}

// ============================================================
// ダッシュボード
// ============================================================
function renderDashboard() {
  const adminJobs = adminState.jobs;
  const published = adminJobs.filter(j => j.is_published !== false);
  const drafts    = adminJobs.filter(j => j.is_published === false);

  // 統計カード（localStorageの実データのみカウント）
  const statsEl = document.getElementById('dashboard-stats');
  statsEl.innerHTML = [
    { icon: '📋', num: adminJobs.length,                          unit: '件', label: '登録済み求人数' },
    { icon: '✅', num: published.length,                          unit: '件', label: '公開中' },
    { icon: '📝', num: drafts.length,                             unit: '件', label: '非公開（下書き）' },
    { icon: '🌸', num: adminJobs.filter(j=>j.is_pickup).length,  unit: '件', label: 'ピックアップ設定中' },
  ].map(s => `
    <div class="stat-card">
      <div class="stat-card-icon">${s.icon}</div>
      <div><span class="stat-card-num">${s.num}</span><span class="stat-card-unit">${s.unit}</span></div>
      <div class="stat-card-label">${s.label}</div>
    </div>`).join('');

  // 最近の求人
  const tbody = document.querySelector('#recent-jobs-table tbody');
  const recent = [...adminState.jobs].sort((a,b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 5);
  tbody.innerHTML = recent.length === 0
    ? `<tr><td colspan="4" style="text-align:center;color:var(--text-muted);padding:20px">まだ求人がありません</td></tr>`
    : recent.map(j => `
      <tr>
        <td class="job-name-cell"><a href="#" class="edit-link" data-id="${j.id}">${escAdm(j.name)}</a></td>
        <td style="font-size:12px;color:var(--text-muted)">${escAdm(j.city || '')}</td>
        <td>${statusBadge(j)}</td>
        <td style="font-size:12px;color:var(--text-muted)">${j.created_at || ''}</td>
      </tr>`).join('');
}

// ============================================================
// 求人一覧
// ============================================================
function renderJobList() {
  const search   = (document.getElementById('jobs-search')?.value || '').toLowerCase();
  const statusF  = document.getElementById('jobs-filter-status')?.value || '';
  const prefF    = document.getElementById('jobs-filter-pref')?.value || '';

  let jobs = [...adminState.jobs];

  if (search)  jobs = jobs.filter(j => (j.name+j.city+j.catchcopy).toLowerCase().includes(search));
  if (statusF === 'published') jobs = jobs.filter(j => j.is_published !== false);
  if (statusF === 'draft')     jobs = jobs.filter(j => j.is_published === false);
  if (prefF)   jobs = jobs.filter(j => j.pref === prefF);

  jobs.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

  const tbody = document.getElementById('jobs-tbody');
  tbody.innerHTML = jobs.length === 0
    ? `<tr><td colspan="8" style="text-align:center;color:var(--text-muted);padding:24px">求人がありません</td></tr>`
    : jobs.map(j => `
      <tr>
        <td><input type="checkbox" class="row-check" data-id="${j.id}" ${adminState.selectedJobs.has(j.id)?'checked':''}></td>
        <td style="font-size:12px;color:var(--text-muted)">${String(j.id).slice(-6)}</td>
        <td class="job-name-cell"><a href="#" class="edit-link" data-id="${j.id}">${escAdm(j.name)}</a></td>
        <td style="font-size:12px">${escAdm(j.city || '')} (${escAdm(prefLabelMap[j.pref] || j.pref || '')})</td>
        <td style="font-size:12px;white-space:nowrap">${(j.salary?.daily_min||0).toLocaleString()}円〜</td>
        <td>${statusBadge(j)}</td>
        <td style="font-size:12px;color:var(--text-muted)">${j.created_at || ''}</td>
        <td>
          <div class="action-btns">
            <button class="btn-edit edit-link" data-id="${j.id}">✏️ 編集</button>
            <button class="btn-del del-link" data-id="${j.id}">🗑</button>
          </div>
        </td>
      </tr>`).join('');

  document.getElementById('jobs-count-label').textContent = `${jobs.length}件`;
  updateBulkActions();
}

function statusBadge(j) {
  if (j.is_published === false) return `<span class="status-badge status-draft">非公開</span>`;
  const badges = [`<span class="status-badge status-published">公開中</span>`];
  if (j.is_new)      badges.push(`<span class="status-badge status-new">NEW</span>`);
  if (j.is_campaign) badges.push(`<span class="status-badge" style="background:#fff8e1;color:#f39c12">CP</span>`);
  return badges.join(' ');
}

function updateBulkActions() {
  const bulk = document.getElementById('bulk-actions');
  if (bulk) bulk.hidden = adminState.selectedJobs.size === 0;
}

// ============================================================
// 求人フォーム
// ============================================================
const FEATURE_TAGS_LIST = [
  '未経験歓迎','経験者優遇','日払いOK','週払いOK','交通費支給',
  '送迎あり','WワークOK','主婦活躍中','20代活躍中','30代活躍中',
  '40代活躍中','50代活躍中','個室あり','寮・住込みOK','昇給あり',
  '社保完備','制服貸与','体験入店あり','遠征あり','在籍数多め',
  '口コミ高評価','即日勤務OK','短期OK','長期希望',
];

function openJobForm(jobId = null) {
  adminState.editingId = jobId;
  adminState.mediaFiles = [];

  const titleEl = document.getElementById('form-page-title');
  const badgeEl = document.getElementById('form-editing-name');

  // フォームリセット
  document.getElementById('job-form').reset();
  document.getElementById('f-job-id').value = '';

  // コース・特徴リセット
  renderCourses([]);
  renderFeatureChips([]);

  // デフォルト値
  document.getElementById('f-hours-start').value = '11:00';
  document.getElementById('f-hours-end').value   = '24:00';
  document.getElementById('f-age-min').value  = '18';
  document.getElementById('f-age-max').value  = '50';
  document.getElementById('f-is-published').checked = true;

  if (jobId) {
    const job = adminState.jobs.find(j => j.id === jobId);
    if (!job) return;
    titleEl.textContent = '求人を編集';
    badgeEl.textContent = job.name;
    badgeEl.hidden = false;
    fillForm(job);
    adminState.mediaFiles = loadMedia(job.id);
  } else {
    titleEl.textContent = '求人を追加';
    badgeEl.hidden = true;
  }

  // タブを最初に戻す
  activateTab('basic');
  renderMediaPreviews();
  showPage('job-form');
}

function fillForm(job) {
  document.getElementById('f-job-id').value    = job.id;
  document.getElementById('f-name').value      = job.name || '';
  document.getElementById('f-catchcopy').value = job.catchcopy || '';
  document.getElementById('f-tel').value       = job.tel || '';
  document.getElementById('f-store-type').value= job.store_type || '';
  document.getElementById('f-area').value      = job.area || '';
  document.getElementById('f-pref').value      = job.pref || '';
  document.getElementById('f-city').value      = job.city || '';
  document.getElementById('f-address').value   = job.address || '';
  document.getElementById('f-access').value    = job.access || '';
  document.getElementById('f-description').value = job.description || '';

  if (job.salary) {
    document.getElementById('f-daily-min').value  = job.salary.daily_min || '';
    document.getElementById('f-daily-max').value  = job.salary.daily_max || '';
    document.getElementById('f-back-rate').value  = job.salary.back_rate || '';
    document.getElementById('f-guarantee').value  = job.salary.guarantee || '';
  }
  document.getElementById('f-bonus').value = job.bonus || '';

  if (job.hours) {
    document.getElementById('f-hours-start').value = job.hours.start || '11:00';
    document.getElementById('f-hours-end').value   = job.hours.end   || '24:00';
    document.getElementById('f-flexible').checked  = !!job.hours.flexible;
  }

  if (job.conditions) {
    document.getElementById('f-age-min').value   = job.conditions.age_min || 18;
    document.getElementById('f-age-max').value   = job.conditions.age_max || 50;
    document.getElementById('f-experience').checked = !!job.conditions.experience;
  }

  document.getElementById('f-is-published').checked = job.is_published !== false;
  document.getElementById('f-is-new').checked       = !!job.is_new;
  document.getElementById('f-is-pickup').checked    = !!job.is_pickup;
  document.getElementById('f-is-campaign').checked  = !!job.is_campaign;

  if (job.local_rank) document.getElementById('f-local-rank').value = job.local_rank;

  document.getElementById('f-video-url').value = job.video_url || '';

  renderCourses(job.courses || []);
  renderFeatureChips(job.features || []);
}

function collectForm(isPublished) {
  const id = document.getElementById('f-job-id').value;
  return {
    id: id || `admin_${Date.now()}`,
    name:       document.getElementById('f-name').value.trim(),
    catchcopy:  document.getElementById('f-catchcopy').value.trim(),
    tel:        document.getElementById('f-tel').value.trim(),
    store_type: document.getElementById('f-store-type').value,
    area:       document.getElementById('f-area').value,
    pref:       document.getElementById('f-pref').value,
    city:       document.getElementById('f-city').value.trim(),
    address:    document.getElementById('f-address').value.trim(),
    access:     document.getElementById('f-access').value.trim(),
    description:document.getElementById('f-description').value.trim(),
    salary: {
      daily_min:  parseInt(document.getElementById('f-daily-min').value) || 0,
      daily_max:  parseInt(document.getElementById('f-daily-max').value) || 0,
      back_rate:  parseInt(document.getElementById('f-back-rate').value) || 0,
      guarantee:  parseInt(document.getElementById('f-guarantee').value) || 0,
    },
    bonus: parseInt(document.getElementById('f-bonus').value) || 0,
    hours: {
      start:    document.getElementById('f-hours-start').value || '11:00',
      end:      document.getElementById('f-hours-end').value   || '24:00',
      flexible: document.getElementById('f-flexible').checked,
    },
    conditions: {
      age_min:    parseInt(document.getElementById('f-age-min').value) || 18,
      age_max:    parseInt(document.getElementById('f-age-max').value) || 50,
      experience: document.getElementById('f-experience').checked,
    },
    features:   collectSelectedFeatures(),
    courses:    collectCourses(),
    local_rank: parseInt(document.getElementById('f-local-rank').value) || null,
    is_published: isPublished,
    is_new:      document.getElementById('f-is-new').checked,
    is_pickup:   document.getElementById('f-is-pickup').checked,
    is_campaign: document.getElementById('f-is-campaign').checked,
    video_url:   document.getElementById('f-video-url').value.trim(),
    created_at:  adminState.editingId
      ? (adminState.jobs.find(j => j.id === adminState.editingId)?.created_at || today())
      : today(),
    updated_at:  today(),
    reviews: { score: 0, count: 0 },
    source: 'admin',
    images: adminState.mediaFiles.filter(m => m.type !== 'video').map(m => m.dataUrl),
  };
}

function validateForm(job) {
  if (!job.name)       { showToast('店舗名を入力してください', 'error'); activateTab('basic'); return false; }
  if (!job.store_type) { showToast('店舗形態を選択してください', 'error'); activateTab('basic'); return false; }
  if (!job.pref)       { showToast('都道府県を選択してください', 'error'); activateTab('basic'); return false; }
  if (!job.city)       { showToast('都市・区を入力してください', 'error'); activateTab('basic'); return false; }
  return true;
}

function saveJobData(isPublished) {
  const job = collectForm(isPublished);
  if (!validateForm(job)) return;

  const idx = adminState.jobs.findIndex(j => j.id === job.id);
  if (idx >= 0) {
    adminState.jobs[idx] = job;
  } else {
    adminState.jobs.push(job);
  }
  saveJobs();
  saveMedia(job.id, adminState.mediaFiles);

  showToast(isPublished ? '求人を保存・公開しました ✓' : '下書きとして保存しました', 'success');
  showPage('jobs');
}

function deleteJob(id) {
  confirm_('この求人を削除しますか？\n「' + (adminState.jobs.find(j=>j.id===id)?.name || id) + '」', () => {
    adminState.jobs = adminState.jobs.filter(j => j.id !== id);
    saveJobs();
    deleteMedia(id);
    showToast('求人を削除しました');
    renderJobList();
  });
}

// ============================================================
// コース（動的追加）
// ============================================================
function renderCourses(courses) {
  const container = document.getElementById('courses-list');
  container.innerHTML = '';
  (courses.length ? courses : []).forEach((c, i) => addCourseRow(c.name, c.price));
  if (!courses.length) addCourseRow('', '');
}

function addCourseRow(name = '', price = '') {
  const container = document.getElementById('courses-list');
  const row = document.createElement('div');
  row.className = 'course-row';
  row.innerHTML = `
    <input type="text"   class="c-name"  placeholder="コース名（例：60分コース）" value="${escAdm(String(name))}">
    <input type="number" class="c-price" placeholder="料金（例：10000）" value="${price || ''}" min="0">
    <button type="button" class="btn-remove-course" title="削除">✕</button>`;
  row.querySelector('.btn-remove-course').addEventListener('click', () => row.remove());
  container.appendChild(row);
}

function collectCourses() {
  return [...document.querySelectorAll('#courses-list .course-row')].map(row => ({
    name:  row.querySelector('.c-name').value.trim(),
    price: parseInt(row.querySelector('.c-price').value) || 0,
  })).filter(c => c.name);
}

// ============================================================
// 特徴チップ
// ============================================================
function renderFeatureChips(selected = []) {
  const container = document.getElementById('feature-chips');
  container.innerHTML = FEATURE_TAGS_LIST.map(tag => `
    <span class="feature-chip ${selected.includes(tag) ? 'selected' : ''}" data-tag="${escAdm(tag)}">${escAdm(tag)}</span>
  `).join('');
  container.querySelectorAll('.feature-chip').forEach(chip => {
    chip.addEventListener('click', () => chip.classList.toggle('selected'));
  });
}

function collectSelectedFeatures() {
  return [...document.querySelectorAll('#feature-chips .feature-chip.selected')].map(c => c.dataset.tag);
}

// ============================================================
// メディアアップロード
// ============================================================
const MAX_IMAGES = 3;

function handleFileUpload(files) {
  Array.from(files).forEach(file => {
    const isVideo = file.type.startsWith('video/');
    const isGif   = file.type === 'image/gif';
    const maxSize = isVideo ? MAX_VID_SIZE : MAX_IMG_SIZE;

    if (!isVideo) {
      const currentImages = adminState.mediaFiles.filter(m => m.type !== 'video').length;
      if (currentImages >= MAX_IMAGES) {
        showToast(`画像は最大${MAX_IMAGES}枚までです`, 'error');
        return;
      }
    }

    if (file.size > maxSize) {
      showToast(`${file.name} はサイズが大きすぎます（${isVideo?'8MB':'4MB'}以下）`, 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = e => {
      adminState.mediaFiles.push({
        type:    isVideo ? 'video' : isGif ? 'gif' : 'image',
        dataUrl: e.target.result,
        name:    file.name,
      });
      renderMediaPreviews();
    };
    reader.readAsDataURL(file);
  });
}

function renderMediaPreviews() {
  const grid  = document.getElementById('media-preview-grid');
  const empty = document.getElementById('media-empty-msg');

  if (!adminState.mediaFiles.length) {
    grid.innerHTML = '<p class="media-empty" id="media-empty-msg">メディアがありません</p>';
    return;
  }

  empty && (empty.remove());
  grid.innerHTML = adminState.mediaFiles.map((m, i) => {
    const typeLabel = m.type === 'video' ? 'VIDEO' : m.type === 'gif' ? 'GIF' : 'IMAGE';
    const mediaEl   = m.type === 'video'
      ? `<video src="${m.dataUrl}" muted playsinline></video>`
      : `<img src="${m.dataUrl}" alt="${escAdm(m.name)}">`;
    return `
      <div class="media-thumb">
        ${mediaEl}
        <span class="media-type-badge">${typeLabel}</span>
        <button class="media-remove-btn" data-index="${i}" title="削除">✕</button>
      </div>`;
  }).join('');

  grid.querySelectorAll('.media-remove-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      adminState.mediaFiles.splice(parseInt(btn.dataset.index), 1);
      renderMediaPreviews();
    });
  });
}

// ============================================================
// タブ
// ============================================================
function activateTab(tabId) {
  document.querySelectorAll('.form-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tabId));
  document.querySelectorAll('.tab-pane').forEach(p => p.classList.toggle('active', p.dataset.tab === tabId));
}

// ============================================================
// 設定ページ
// ============================================================
function renderSettings() {}

function changePassword() {
  const cur  = document.getElementById('s-current-pass').value;
  const nw   = document.getElementById('s-new-pass').value;
  const conf = document.getElementById('s-confirm-pass').value;
  const msg  = document.getElementById('s-pass-msg');

  msg.hidden = false;
  if (cur !== getPassword())     { msg.className = 'form-msg error'; msg.textContent = '現在のパスワードが違います'; return; }
  if (nw.length < 6)             { msg.className = 'form-msg error'; msg.textContent = 'パスワードは6文字以上にしてください'; return; }
  if (nw !== conf)               { msg.className = 'form-msg error'; msg.textContent = '新しいパスワードが一致しません'; return; }

  localStorage.setItem(PASS_KEY, nw);
  msg.className = 'form-msg success';
  msg.textContent = 'パスワードを変更しました';
  document.getElementById('s-current-pass').value = '';
  document.getElementById('s-new-pass').value = '';
  document.getElementById('s-confirm-pass').value = '';
}

function exportJSON() {
  const data = JSON.stringify(adminState.jobs, null, 2);
  const blob = new Blob([data], { type: 'application/json' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url;
  a.download = `estelwork_jobs_${today()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('JSONをダウンロードしました', 'success');
}

function importJSON(file) {
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const imported = JSON.parse(e.target.result);
      if (!Array.isArray(imported)) throw new Error();
      // 既存IDと被らないもの + 上書き
      imported.forEach(job => {
        const idx = adminState.jobs.findIndex(j => j.id === job.id);
        if (idx >= 0) adminState.jobs[idx] = job;
        else adminState.jobs.push(job);
      });
      saveJobs();
      showToast(`${imported.length}件をインポートしました`, 'success');
    } catch {
      showToast('JSONの読み込みに失敗しました', 'error');
    }
  };
  reader.readAsText(file);
}

// ============================================================
// ユーティリティ
// ============================================================
function getAllJobs() {
  // data.js の JOBS と admin jobs をマージして件数取得
  const adminIds = new Set(adminState.jobs.map(j => j.id));
  const builtIn  = (typeof JOBS !== 'undefined') ? JOBS.filter(j => !adminIds.has(j.id)) : [];
  return [...builtIn, ...adminState.jobs.filter(j => j.is_published !== false)];
}

function escAdm(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

const prefLabelMap = {
  hiroshima:'広島', tokyo:'東京', kanagawa:'神奈川',
  osaka:'大阪', aichi:'愛知', fukuoka:'福岡',
};

// トースト
function showToast(msg, type = '') {
  const el = document.getElementById('admin-toast');
  el.textContent = msg;
  el.className   = `admin-toast ${type}`;
  el.hidden = false;
  clearTimeout(el._timer);
  el._timer = setTimeout(() => el.hidden = true, 3200);
}

// 確認モーダル
let _confirmCallback = null;
function confirm_(message, callback) {
  document.getElementById('confirm-message').textContent = message;
  document.getElementById('confirm-modal').classList.add('is-open');
  _confirmCallback = callback;
}

// ============================================================
// イベントバインド
// ============================================================
function bindEvents() {

  // ログイン
  const loginBtn  = document.getElementById('login-btn');
  const loginPass = document.getElementById('login-password');
  const doLogin   = () => {
    if (login(loginPass.value)) {
      document.getElementById('login-screen').style.display = 'none';
      document.getElementById('admin-app').style.display    = 'flex';
      loadJobs();
      showPage('dashboard');
    } else {
      document.getElementById('login-error').style.display = 'block';
      loginPass.value = '';
      loginPass.focus();
    }
  };
  loginBtn.addEventListener('click', doLogin);
  loginPass.addEventListener('keydown', e => e.key === 'Enter' && doLogin());

  // ログアウト
  document.getElementById('logout-btn').addEventListener('click', logout);

  // ナビゲーション（サイドバー）
  document.querySelectorAll('.nav-item[data-page]').forEach(item => {
    item.addEventListener('click', e => {
      e.preventDefault();
      if (item.dataset.page === 'job-form') openJobForm(null);
      else showPage(item.dataset.page);
    });
  });

  // ナビゲーション（data-pageボタン）
  document.addEventListener('click', e => {
    const btn = e.target.closest('[data-page]');
    if (!btn || btn.classList.contains('nav-item')) return;
    e.preventDefault();
    const page = btn.dataset.page;
    if (page === 'job-form' && btn.dataset.new) openJobForm(null);
    else showPage(page);
  });

  // 編集リンク
  document.addEventListener('click', e => {
    const link = e.target.closest('.edit-link');
    if (!link) return;
    e.preventDefault();
    const id = link.dataset.id;
    // IDが数値の場合は数値に変換
    const numId = isNaN(id) ? id : Number(id);
    const job = adminState.jobs.find(j => j.id === numId || j.id === id);
    if (job) openJobForm(job.id);
  });

  // 削除ボタン
  document.addEventListener('click', e => {
    const btn = e.target.closest('.del-link');
    if (!btn) return;
    e.preventDefault();
    const id = btn.dataset.id;
    const numId = isNaN(id) ? id : Number(id);
    deleteJob(adminState.jobs.find(j=>j.id===numId||j.id===id)?.id);
  });

  // サイドバートグル（モバイル）
  document.getElementById('sidebar-toggle').addEventListener('click', () => {
    document.getElementById('admin-sidebar').classList.toggle('open');
  });

  // フォーム送信
  document.getElementById('job-form').addEventListener('submit', e => {
    e.preventDefault();
    saveJobData(document.getElementById('f-is-published').checked);
  });

  document.getElementById('btn-save-draft').addEventListener('click', () => saveJobData(false));
  document.getElementById('btn-form-cancel').addEventListener('click', () => showPage('jobs'));

  // タブ切替
  document.querySelectorAll('.form-tab').forEach(tab => {
    tab.addEventListener('click', () => activateTab(tab.dataset.tab));
  });

  // コース追加
  document.getElementById('btn-add-course').addEventListener('click', () => addCourseRow());

  // メディアアップロード
  const fileInput = document.getElementById('media-file-input');
  fileInput.addEventListener('change', () => handleFileUpload(fileInput.files));

  const dropZone = document.getElementById('media-drop-zone');
  dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('drag-over'); });
  dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drag-over'));
  dropZone.addEventListener('drop', e => {
    e.preventDefault();
    dropZone.classList.remove('drag-over');
    handleFileUpload(e.dataTransfer.files);
  });
  dropZone.addEventListener('click', () => fileInput.click());

  // 求人一覧フィルタ
  ['jobs-search','jobs-filter-status','jobs-filter-pref'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', renderJobList);
    document.getElementById(id)?.addEventListener('change', renderJobList);
  });

  // チェックボックス
  document.getElementById('check-all')?.addEventListener('change', function() {
    document.querySelectorAll('.row-check').forEach(cb => {
      cb.checked = this.checked;
      const id = cb.dataset.id;
      const numId = isNaN(id) ? id : Number(id);
      this.checked ? adminState.selectedJobs.add(numId||id) : adminState.selectedJobs.delete(numId||id);
    });
    updateBulkActions();
  });

  document.addEventListener('change', e => {
    if (!e.target.classList.contains('row-check')) return;
    const id = e.target.dataset.id;
    const numId = isNaN(id) ? id : Number(id);
    const realId = adminState.jobs.find(j=>j.id===numId||j.id===id)?.id;
    if (e.target.checked) adminState.selectedJobs.add(realId);
    else adminState.selectedJobs.delete(realId);
    updateBulkActions();
  });

  // 一括削除
  document.getElementById('btn-bulk-delete')?.addEventListener('click', () => {
    if (!adminState.selectedJobs.size) return;
    confirm_(`選択した${adminState.selectedJobs.size}件を削除しますか？`, () => {
      adminState.selectedJobs.forEach(id => {
        adminState.jobs = adminState.jobs.filter(j => j.id !== id);
        deleteMedia(id);
      });
      adminState.selectedJobs.clear();
      saveJobs();
      showToast('削除しました');
      renderJobList();
    });
  });

  // 確認モーダル
  document.getElementById('confirm-ok').addEventListener('click', () => {
    document.getElementById('confirm-modal').classList.remove('is-open');
    if (_confirmCallback) { _confirmCallback(); _confirmCallback = null; }
  });
  document.getElementById('confirm-cancel').addEventListener('click', () => {
    document.getElementById('confirm-modal').classList.remove('is-open');
  });

  // 設定ページ
  document.getElementById('btn-change-pass')?.addEventListener('click', changePassword);
  document.getElementById('btn-export-json')?.addEventListener('click', exportJSON);
  document.getElementById('qa-export')?.addEventListener('click', exportJSON);

  document.getElementById('import-file-input')?.addEventListener('change', e => {
    if (e.target.files[0]) importJSON(e.target.files[0]);
  });

  document.getElementById('btn-clear-all')?.addEventListener('click', () => {
    confirm_('管理画面で追加した求人データをすべて削除します。この操作は元に戻せません。', () => {
      adminState.jobs = [];
      saveJobs();
      showToast('すべて削除しました');
      showPage('dashboard');
    });
  });

  // ダッシュボードのクイックアクション
  document.querySelector('.qa-btn[data-page="job-form"]')?.addEventListener('click', () => openJobForm(null));
  document.querySelector('.qa-btn[data-page="jobs"]')?.addEventListener('click', () => showPage('jobs'));
}

// ============================================================
// 初期化
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  bindEvents();
  renderFeatureChips([]);

  if (checkLogin()) {
    document.getElementById('login-screen').style.display = 'none';
    document.getElementById('admin-app').style.display    = 'flex';
    loadJobs();
    showPage('dashboard');
  } else {
    document.getElementById('login-password').focus();
  }
});
