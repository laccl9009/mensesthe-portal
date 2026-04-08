// ============================================================
// ESTEL WORK - サンプル求人データ
// ============================================================

const AREAS = {
  kanto: {
    label: '関東',
    prefs: {
      tokyo: {
        label: '東京',
        cities: ['新宿', '渋谷', '池袋', '銀座', '上野', '品川', '六本木', '秋葉原', '吉祥寺', '立川']
      },
      kanagawa: {
        label: '神奈川',
        cities: ['横浜', '川崎', '横須賀', '藤沢', '厚木']
      },
      saitama: {
        label: '埼玉',
        cities: ['大宮', '浦和', '川越', '所沢']
      },
      chiba: {
        label: '千葉',
        cities: ['千葉', '船橋', '柏', '松戸']
      }
    }
  },
  kansai: {
    label: '関西',
    prefs: {
      osaka: {
        label: '大阪',
        cities: ['梅田', '難波', '心斎橋', '天王寺', '堺']
      },
      kyoto: {
        label: '京都',
        cities: ['京都駅前', '四条河原町', '烏丸']
      },
      hyogo: {
        label: '兵庫',
        cities: ['神戸', '三宮', '姫路']
      }
    }
  },
  tokai: {
    label: '東海',
    prefs: {
      aichi: {
        label: '愛知',
        cities: ['名古屋', '栄', '錦', '一宮', '豊橋']
      }
    }
  },
  chugoku: {
    label: '中国・四国',
    prefs: {
      hiroshima: {
        label: '広島',
        cities: ['広島市', '福山', '呉', '東広島']
      }
    }
  },
  kyushu: {
    label: '九州',
    prefs: {
      fukuoka: {
        label: '福岡',
        cities: ['博多', '中洲', '天神', '小倉']
      }
    }
  }
};

const FEATURE_TAGS = [
  '未経験歓迎', '経験者優遇', '日払いOK', '週払いOK', '交通費支給',
  '送迎あり', 'WワークOK', '主婦活躍中', '20代活躍中', '30代活躍中',
  '40代活躍中', '50代活躍中', '個室あり', '寮・住込みOK', '昇給あり',
  '社保完備', '制服貸与', '体験入店あり', '遠征あり', '在籍数多め',
  '口コミ高評価', '即日勤務OK', '短期OK', '長期希望'
];

const STORE_TYPES = ['マンション個室', '派遣・出張', '店舗型', 'ホテル派遣'];

// 求人データ（管理画面から登録した実データのみ使用）
const JOBS = [];

// 検索・フィルター関数
function searchJobs(filters = {}) {
  let results = [...JOBS];

  if (filters.keyword) {
    const kw = filters.keyword.toLowerCase();
    results = results.filter(j =>
      j.name.toLowerCase().includes(kw) ||
      j.catchcopy.toLowerCase().includes(kw) ||
      j.description.toLowerCase().includes(kw) ||
      j.city.includes(kw) ||
      j.area.includes(kw)
    );
  }

  if (filters.area) {
    results = results.filter(j => j.area === filters.area);
  }

  if (filters.pref) {
    results = results.filter(j => j.pref === filters.pref);
  }

  if (filters.city) {
    results = results.filter(j => j.city === filters.city);
  }

  if (filters.store_type) {
    results = results.filter(j => j.store_type === filters.store_type);
  }

  if (filters.daily_min) {
    results = results.filter(j => j.salary.daily_max >= parseInt(filters.daily_min));
  }

  if (filters.features && filters.features.length > 0) {
    results = results.filter(j =>
      filters.features.every(f => j.features.includes(f))
    );
  }

  if (filters.age) {
    const age = parseInt(filters.age);
    results = results.filter(j =>
      age >= j.conditions.age_min && age <= j.conditions.age_max
    );
  }

  if (filters.is_new) {
    results = results.filter(j => j.is_new);
  }

  if (filters.is_campaign) {
    results = results.filter(j => j.is_campaign);
  }

  // ソート
  switch (filters.sort) {
    case 'salary_desc':
      results.sort((a, b) => b.salary.daily_max - a.salary.daily_max);
      break;
    case 'bonus_desc':
      results.sort((a, b) => b.bonus - a.bonus);
      break;
    case 'review_desc':
      results.sort((a, b) => b.reviews.score - a.reviews.score);
      break;
    case 'new':
      results.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      break;
    default:
      // デフォルト: ピックアップ優先
      results.sort((a, b) => (b.is_pickup ? 1 : 0) - (a.is_pickup ? 1 : 0));
  }

  return results;
}

// 管理画面から追加・編集された求人をマージ
(function mergeAdminJobs() {
  try {
    const adminJobs = JSON.parse(localStorage.getItem('mensesthe_jobs') || '[]');
    adminJobs.filter(j => j.is_published !== false).forEach(job => {
      const idx = JOBS.findIndex(j => String(j.id) === String(job.id));
      if (idx >= 0) JOBS[idx] = { ...JOBS[idx], ...job };
      else JOBS.push(job);
    });
  } catch(e) {}
})();

function getJobById(id) {
  return JOBS.find(j => String(j.id) === String(id));
}

function formatSalary(salary) {
  return `日給 ${salary.daily_min.toLocaleString()}円〜${salary.daily_max.toLocaleString()}円`;
}

function formatBonus(bonus) {
  return `お祝い金 ${bonus.toLocaleString()}円`;
}

// ============================================================
// リージョン設定
// 将来的にはURLパラメータやIPジオロケーションで自動切替
// ============================================================
const REGION_CONFIG = {
  area:  'chugoku',
  pref:  'hiroshima',
  label: '広島',
  cities: ['広島市中区', '広島市西区', '広島市南区', '福山市', '呉市', '東広島市'],
};

function getLocalJobs(regionConfig) {
  return JOBS
    .filter(j => j.pref === regionConfig.pref)
    .sort((a, b) => (a.local_rank || 99) - (b.local_rank || 99));
}

function getLocalRanking(regionConfig, limit = 10) {
  return getLocalJobs(regionConfig).slice(0, limit);
}

function getLocalPickup(regionConfig, limit = 4) {
  return JOBS
    .filter(j => j.pref === regionConfig.pref && j.is_pickup)
    .sort((a, b) => b.reviews.score - a.reviews.score)
    .slice(0, limit);
}
