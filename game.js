  /* ============================================================
   CONFIG
   ============================================================ */
const MINUTES_PER_DAY   = 24 * 60;
const TICK_MS           = 100;
const START_AGE         = 18;
const DAYS_PER_YEAR     = 365;
const START_MONEY       = 100;

const EXP_PER_HOUR_BASE = 1;
const LAZING_BASE       = 180;
const GLOBAL_COST_FLOOR = 0.2;
const GI_BILL_DAYS      = DAYS_PER_YEAR * 3;

const HEALTH_FLOOR              = -100;
const HEALTH_DEATH_SCALE        = 101;
const HEALTH_DECAY_BASE         = 0.02;
const HEALTH_DECAY_AGE_FACTOR   = 1.5;
const HEALTH_GAIN_DIMINISH_TAU  = 150;
const HEALTH_ENERGY_PER_POINT   = 0.001;

const STEPS = [
  { min: 240, label: '4h'  },
  { min: 60,  label: '1h'  },
  { min: 15,  label: '15m' },
  { min: 5,   label: '5m'  },
  { min: 1,   label: '1m'  },
];

const CATEGORIES = [
  { id: 'sleep',      name: 'Sleep',      color: '#5b8def', kind: 'manual'    },
  { id: 'work',       name: 'Work',       color: '#e0a458', kind: 'manual'    },
  { id: 'study',      name: 'Study',      color: '#7ec699', kind: 'manual'    },
  { id: 'recreation', name: 'Recreation', color: '#c792ea', kind: 'residual'  },
  { id: 'chores',     name: 'Chores',     color: '#ff7c7c', kind: 'mandatory' },
  { id: 'food',       name: 'Food',       color: '#4dd0c1', kind: 'mandatory' },
  { id: 'exercise',   name: 'Exercise',   color: '#e06c9f', kind: 'mandatory' },
  { id: 'lazing',     name: 'Lazing',     color: '#6b7280', kind: 'fixed'     },
];

const TABS = [
  { id: 'jobs',         label: 'Jobs' },
  { id: 'research',     label: 'Research' },
  { id: 'health',       label: 'Health and Fitness' },
  { id: 'shopping',     label: 'Shopping' },
  { id: 'achievements', label: 'Achievements' },
];

/* ============================================================
   XP CURVES
   ============================================================ */
/* ============================================================
   XP CURVES
   ============================================================ */
const DEFAULT_XP_MODEL = 'exponential'; // 'exponential' | 'linearBlock')

// Named presets for the linear-block model. Assign via `xpConfig: 'moderate'`
// on any job/skill def. Shape is fixed (interval 10, rate 20%); tiers scale
// magnitude by 2x each.
const XP_PRESETS = {
  trivial:    { startCost:  50, gainPerLevel:  25, changeInterval: 50, slopeChangeRate: 0.50 },
  easy:       { startCost: 100, gainPerLevel: 75, changeInterval: 25, slopeChangeRate: 0.75 },
  moderate:   { startCost: 250, gainPerLevel: 200, changeInterval: 10, slopeChangeRate: 1.00 },
  severe:     { startCost: 500, gainPerLevel: 500, changeInterval: 5, slopeChangeRate: 1.25 },
  impossible: { startCost: 1000, gainPerLevel: 1000, changeInterval: 2, slopeChangeRate: 1.50 },
};

const DEFAULT_LINEAR_BLOCK_CONFIG = XP_PRESETS.moderate;

const _xpPresetWarned = new Set();

function resolveXpConfig(cfg) {
  if (!cfg) return DEFAULT_LINEAR_BLOCK_CONFIG;
  if (typeof cfg === 'string') {
    const key = cfg.toLowerCase();
    const preset = XP_PRESETS[key];
    if (!preset) {
      if (!_xpPresetWarned.has(key)) {
        _xpPresetWarned.add(key);
        console.warn(`Unknown xpConfig preset "${cfg}". Using moderate.`);
      }
      return DEFAULT_LINEAR_BLOCK_CONFIG;
    }
    return preset;
  }
  return cfg; // already an object
}

function getXpModel(def) {
  if (def.xpModel) return def.xpModel;          // explicit override wins
  if (def.xpConfig) return 'linearBlock';       // presence of xpConfig implies linear-block
  return DEFAULT_XP_MODEL;
}

function computeLinearBlockXp(targetLevel, cfg) {
  if (targetLevel <= 1) return cfg.startCost;
  let total = cfg.startCost;
  for (let n = 2; n <= targetLevel; n++) {
    const block = Math.floor((n - 1) / cfg.changeInterval);
    total += cfg.gainPerLevel * Math.pow(1 + cfg.slopeChangeRate, block);
  }
  return total;
}

function computeXpNeeded(currentLevel, def) {
  const model = getXpModel(def);
  if (model === 'linearBlock') {
    const cfg = resolveXpConfig(def.xpConfig);
    return computeLinearBlockXp(currentLevel + 1, cfg);
  }
  return def.expBase * Math.pow(1 + def.expRate, currentLevel);
}

/* ============================================================
   JOB Definitions
   ============================================================ */
const JOB_DEFS = [
  /* ---------- Burger Dictator ---------- */
  { id: 'burger_flipper', name: 'Burger Flipper', group: 'Burger Dictator', xpConfig: 'trivial', basePay: 7.25,  requires: [] },
  { id: 'line_cook', name: 'Line Cook', group: 'Burger Dictator', basePay: 12.00, xpConfig: 'easy', requires: [{ kind: 'job', id: 'burger_flipper', level: 10 }] },
  { id: 'shift_leader', name: 'Shift Leader', group: 'Burger Dictator', basePay: 15.50, xpConfig: 'easy', requires: [{ kind: 'job', id: 'line_cook', level: 10 }] },
  { id: 'assistant_manager', name: 'Assistant Manager', group: 'Burger Dictator', basePay: 20.00, xpConfig: 'moderate', requires: [{ kind: 'job', id: 'shift_leader', level: 10 }, { kind: 'skill', id: 'elbow_grease', level: 20 }] },
  { id: 'restaurant_manager', name: 'Restaurant Manager', group: 'Burger Dictator', basePay: 27.00, xpConfig: 'moderate', requires: [{ kind: 'job', id: 'assistant_manager', level: 10 }] },
  { id: 'district_manager', name: 'District Manager', group: 'Burger Dictator', basePay: 37.00, xpConfig: 'moderate', requires: [{ kind: 'job', id: 'restaurant_manager', level: 10 }] },
  { id: 'regional_director', name: 'Regional Director', group: 'Burger Dictator', basePay: 52.00, xpConfig: 'moderate', requires: [{ kind: 'job', id: 'district_manager', level: 10 }, { kind: 'skill', id: 'elbow_grease', level: 50 }] },
  { id: 'vp_operations', name: 'VP of Operations', group: 'Burger Dictator', basePay: 75.00, xpConfig: 'severe', requires: [{ kind: 'job', id: 'regional_director', level: 10 }] },
  { id: 'coo', name: 'COO', group: 'Burger Dictator', basePay: 110.00, xpConfig: 'severe', requires: [{ kind: 'job', id: 'vp_operations', level: 10 }, { kind: 'skill', id: 'elbow_grease', level: 100 }] },
  { id: 'ceo', name: 'CEO', group: 'Burger Dictator', basePay: 160.00, xpConfig: 'severe', requires: [{ kind: 'job', id: 'coo', level: 10 }] },

  /* ----------- AstralDollars Coffee ---------- */
  { id: 'barista', name: 'Barista', group: 'AstralDollars', xpConfig: 'trivial', basePay: 7.25,  requires: [] },
  { id: 'senbarista', name: 'Senior Barista', group: 'AstralDollars', xpConfig: 'trivial', basePay: 10.00,  requires: [{ kind: 'job', id: 'barista', level: 10 }] },
  { id: 'Cook', name: 'Pastry Slinger', group: 'AstralDollars', xpConfig: 'easy', basePay: 15.00,  requires: [{ kind: 'job', id: 'senbarista', level: 10 }] },
  { id: 'Caf_shift_leader', name: 'Shift Leader', group: 'AstralDollars', basePay: 18.00, xpConfig: 'easy', requires: [{ kind: 'job', id: 'Cook', level: 10 }] },
  { id: 'Caf_assistant_manager', name: 'Assistant Manager', group: 'AstralDollars', basePay: 25.00, xpConfig: 'moderate', requires: [{ kind: 'job', id: 'Caf_shift_leader', level: 10 }, {kind: 'skill', id: 'elbow_grease', level:15}]},
  { id: 'Caf_store_manager', name: 'Store Manager', group: 'AstralDollars', basePay: 35.00, xpConfig: 'moderate', requires: [{ kind: 'job', id: 'Caf_assistant_manager', level: 10 }, {kind: 'skill', id: 'elbow_grease', level:25}]},
  { id: 'Caf_district_manager', name: 'District Manager', group: 'AstralDollars', basePay: 50.00, xpConfig: 'moderate', requires: [{ kind: 'job', id: 'Caf_store_manager', level: 10 }, {kind: 'skill', id: 'elbow_grease', level:35}]},
  { id: 'Caf_regional_director', name: 'Regional Director', group: 'AstralDollars', basePay: 73.00, xpConfig: 'severe', requires: [{ kind: 'job', id: 'Caf_district_manager', level: 10 }, {kind: 'skill', id: 'elbow_grease', level:45}]},
  { id: 'Caf_VP', name: 'VP', group: 'AstralDollars',basePay: 105.00, xpConfig: 'severe', requires: [{ kind: 'job', id: 'Caf_regional_director', level: 10 }, {kind: 'skill', id: 'elbow_grease', level:55}]},
  { id: 'Caf_Pres', name: 'President', group: 'AstralDollars', basePay: 150.00, xpConfig: 'severe', requires: [{ kind: 'job', id: 'Caf_VP', level: 25 }, {kind: 'skill', id: 'elbow_grease', level:65}]},
  { id: 'Coffee_Master', name: 'Coffee Master', group: 'AstralDollars',secret: true, basePay: 250.00, xpConfig: 'severe', requires: [{ kind: 'job', id: 'Caf_Pres', level: 50 }]},
  { id: 'Coffee_Magnate', name: 'Coffee Magnate', group: 'AstralDollars',secret: true, basePay: 500.00, xpConfig: 'impossible', requires: [{ kind: 'job', id: 'Coffee_Master', level: 25 }]},


 

  /* ---------- Military — Enlisted ---------- */
  { id: 'mil_e1', name: 'E-1 Private', group: 'Military — Enlisted', tag: 'military', basePay: 5.00, xpConfig: 'easy', locks: { work: 720, sleep: 360 }, requires: [{ kind: 'health', value: 50 }] },
  { id: 'mil_e2', name: 'E-2 Private First Class', group: 'Military — Enlisted', tag: 'military', basePay: 5.50, xpConfig: 'easy', locks: { work: 720, sleep: 360 }, requires: [{ kind: 'job', id: 'mil_e1', level: 10}, {kind: 'health', value: 100}]},
  { id: 'mil_e3', name: 'E-3 Specialist', group: 'Military — Enlisted', tag: 'military', basePay: 6.00, xpConfig: 'easy', locks: { work: 720, sleep: 360 }, requires: [{ kind: 'job', id: 'mil_e2', level: 10}, {kind: 'health', value: 150 }] },
  { id: 'mil_e4', name: 'E-4 Corporal', group: 'Military — Enlisted', tag: 'military', basePay: 7.00, xpConfig: 'easy', locks: { work: 660, sleep: 360 }, requires: [{ kind: 'job', id: 'mil_e3', level: 10}, {kind: 'health', value: 200 }] },
  { id: 'mil_e5', name: 'E-5 Sergeant', group: 'Military — Enlisted', tag: 'military', basePay: 7.50, xpConfig: 'moderate', locks: { work: 660, sleep: 360 }, requires: [{ kind: 'job', id: 'mil_e4', level: 10}, {kind: 'health', value: 250 }] },
  { id: 'mil_e6', name: 'E-6 Staff Sergeant', group: 'Military — Enlisted', tag: 'military', basePay: 8.00, xpConfig: 'moderate', locks: { work: 660, sleep: 360 }, requires: [{ kind: 'job', id: 'mil_e5', level: 10}, {kind: 'health', value: 300 }] },
  { id: 'mil_e7', name: 'E-7 Sergeant First Class', group: 'Military — Enlisted', tag: 'military', basePay: 9.00, xpConfig: 'moderate', locks: { work: 600, sleep: 420 }, requires: [{ kind: 'job', id: 'mil_e6', level: 10}, {kind: 'health', value: 350 }] },
  { id: 'mil_e8', name: 'E-8 Master Sergeant', group: 'Military — Enlisted', tag: 'military', basePay: 10.00, xpConfig: 'moderate', locks: { work: 600, sleep: 420 }, requires: [{ kind: 'job', id: 'mil_e7', level: 10}, {kind: 'health', value: 400 }] },
  { id: 'mil_e9', name: 'E-9 Sergeant Major', group: 'Military — Enlisted', tag: 'military', basePay: 12.00, xpConfig: 'severe', locks: { work: 600, sleep: 420 }, requires: [{ kind: 'job', id: 'mil_e8', level: 10}, {kind: 'health', value: 500 }] },

  /* ---------- Military — OCS ---------- */
  { id: 'mil_ocs', name: 'Officer Candidate', group: 'Military — OCS', tag: 'military', basePay: 8.00, xpConfig: 'severe', locks: { work: 720, sleep: 360 }, requires: [{ kind: 'job', id: 'mil_e5', level: 10 }] },

  /* ---------- Military — Officer ---------- */
  { id: 'mil_o1', name: 'O-1 Second Lieutenant', group: 'Military — Officer', tag: 'military', basePay: 14.00, xpConfig: 'moderate', locks: { work: 540, sleep: 420 }, requires: [{ anyOf: [{ kind: 'skill', id: 'military_science', level: 30 }, { kind: 'job', id: 'mil_ocs', level: 10 }] }] },
  { id: 'mil_o2', name: 'O-2 First Lieutenant', group: 'Military — Officer', tag: 'military', basePay: 16.00, xpConfig: 'moderate', locks: { work: 540, sleep: 420 }, requires: [{ kind: 'job', id: 'mil_o1', level: 10 }, { anyOf: [{ kind: 'skill', id: 'military_science', level: 30 }, { kind: 'job', id: 'mil_ocs', level: 10 }] }] },
  { id: 'mil_o3', name: 'O-3 Captain', group: 'Military — Officer', tag: 'military', basePay: 18.00, xpConfig: 'moderate', locks: { work: 540}, requires: [{ kind: 'job', id: 'mil_o2', level: 10 }, { anyOf: [{ kind: 'skill', id: 'military_science', level: 30 }, { kind: 'job', id: 'mil_ocs', level: 10 }] }] },
  { id: 'mil_o4', name: 'O-4 Major', group: 'Military — Officer', tag: 'military', basePay: 22.00, xpConfig: 'moderate', locks: { work: 480}, requires: [{ kind: 'job', id: 'mil_o3', level: 10 }, { anyOf: [{ kind: 'skill', id: 'military_science', level: 30 }, { kind: 'job', id: 'mil_ocs', level: 10 }] }] },
  { id: 'mil_o5', name: 'O-5 Lieutenant Colonel', group: 'Military — Officer', tag: 'military', basePay: 26.00, xpConfig: 'severe', locks: { work: 480 }, requires: [{ kind: 'job', id: 'mil_o4', level: 10 }, { anyOf: [{ kind: 'skill', id: 'military_science', level: 30 }, { kind: 'job', id: 'mil_ocs', level: 10 }] }] },
  { id: 'mil_o6', name: 'O-6 Colonel', group: 'Military — Officer', tag: 'military', basePay: 32.00, xpConfig: 'severe', locks: { work: 480 }, requires: [{ kind: 'job', id: 'mil_o5', level: 10 }, { kind: 'skill', id: 'military_science', level: 100 }] },
  { id: 'mil_o7', name: 'O-7 Brigadier General', group: 'Military — Officer', tag: 'military', basePay: 40.00, xpConfig: 'severe', locks: { work: 360}, requires: [{ kind: 'job', id: 'mil_o6', level: 10 }, { kind: 'skill', id: 'military_science', level: 100 }] },
  { id: 'mil_o8', name: 'O-8 Major General', group: 'Military — Officer', tag: 'military', basePay: 50.00, xpConfig: 'severe', locks: { work: 360 }, requires: [{ kind: 'job', id: 'mil_o7', level: 10 }, { kind: 'skill', id: 'military_science', level: 100 }] },
  { id: 'mil_o9', name: 'O-9 Lieutenant General', group: 'Military — Officer', tag: 'military', basePay: 62.00, xpConfig: 'severe', locks: { work: 360 }, requires: [{ kind: 'job', id: 'mil_o8', level: 10 }, { kind: 'skill', id: 'military_science', level: 100 }] },
  { id: 'mil_o10', name: 'O-10 General', group: 'Military — Officer', tag: 'military', basePay: 80.00, xpConfig: 'impossible', locks: { work: 360}, requires: [{ kind: 'job', id: 'mil_o9', level: 10 }, { kind: 'skill', id: 'military_science', level: 100 }] },

  /* ---------- Trades ---------- */
  { id: 'trade_laborer', name: 'Laborer', group: 'Trades', tag: 'trade', basePay: 14.00, xpConfig: 'easy', healthPenalty: -0.04, requires: [{kind: 'health', value: 25}] },
  { id: 'trade_construction', name: 'Construction Worker', group: 'Trades', tag: 'trade', basePay: 18.00, xpConfig: 'moderate', healthPenalty: -0.05, requires: [{ kind: 'job', id: 'trade_laborer', level: 10 }] },
  { id: 'trade_electrician', name: 'Electrician', group: 'Trades', tag: 'trade', basePay: 22.00,  xpConfig: 'moderate', healthPenalty: -0.06, requires: [{ kind: 'job', id: 'trade_construction', level: 10 }, { kind: 'skill', id: 'trade_school', level: 5 }] },
  { id: 'trade_plumber', name: 'Plumber', group: 'Trades', tag: 'trade', basePay: 24.00, xpConfig: 'moderate', healthPenalty: -0.06, requires: [{ kind: 'job', id: 'trade_construction', level: 10 }, { kind: 'skill', id: 'trade_school', level: 8 }] },
  { id: 'trade_foreman', name: 'Foreman', group: 'Trades', tag: 'trade', basePay: 30.00,  xpConfig: 'moderate', healthPenalty: -0.03, requires: [{ anyOf: [{ kind: 'job', id: 'trade_electrician', level: 5 }, { kind: 'job', id: 'trade_plumber', level: 5 }] }, { kind: 'skill', id: 'trade_school', level: 12 }] },
  { id: 'trade_site_manager', name: 'Site Manager', group: 'Trades', tag: 'trade', basePay: 38.00,  xpConfig: 'moderate', healthPenalty: -0.02, requires: [{ kind: 'job', id: 'trade_foreman', level: 10 }, { kind: 'skill', id: 'trade_school', level: 18 }] },
  { id: 'trade_project_manager', name: 'Project Manager', group: 'Trades', tag: 'trade', basePay: 48.00,  xpConfig: 'severe', healthPenalty: -0.01, requires: [{ kind: 'job', id: 'trade_site_manager', level: 10 }, { kind: 'skill', id: 'trade_school', level: 25 }] },
  { id: 'trade_contractor', name: 'Contractor', group: 'Trades', tag: 'trade', basePay: 65.00, xpConfig: 'severe', healthPenalty: 0, requires: [{ kind: 'job', id: 'trade_project_manager', level: 10 }, { kind: 'skill', id: 'trade_school', level: 32 }] },
  { id: 'trade_master', name: 'Master Tradesman', group: 'Trades', tag: 'trade', basePay: 90.00, xpConfig: 'impossible', healthPenalty: 0, requires: [{ kind: 'job', id: 'trade_contractor', level: 10 }, { kind: 'skill', id: 'trade_school', level: 40 }] },

  /* ---------- Engineering ---------- */
  { id: 'eng_intern', name: 'Unpaid Intern', group: 'Engineering', basePay: 0.00, xpConfig: 'moderate', requires: [] },
  { id: 'eng_junior', name: 'Junior Engineer', group: 'Engineering', basePay: 18.00, xpConfig: 'moderate', requires: [{ kind: 'job', id: 'eng_intern', level: 10 }, { kind: 'skill', id: 'engineering', level: 5 }] },
  { id: 'eng_engineer', name: 'Engineer', group: 'Engineering', basePay: 28.00,xpConfig: 'moderate', requires: [{ kind: 'job', id: 'eng_junior', level: 10 }, { kind: 'skill', id: 'engineering', level: 15 }] },
  { id: 'eng_senior', name: 'Senior Engineer', group: 'Engineering', basePay: 42.00, xpConfig: 'severe', requires: [{ kind: 'job', id: 'eng_engineer', level: 10 }, { kind: 'skill', id: 'engineering', level: 25 }] },
  { id: 'eng_lead', name: 'Lead Engineer', group: 'Engineering', basePay: 60.00, xpConfig: 'severe', requires: [{ kind: 'job', id: 'eng_senior', level: 10 }, { kind: 'skill', id: 'engineering', level: 35 }] },
  { id: 'eng_manager', name: 'Engineering Manager', group: 'Engineering', basePay: 85.00, xpConfig: 'severe', requires: [{ kind: 'job', id: 'eng_lead', level: 10 }, { kind: 'skill', id: 'engineering', level: 50 }] },
  { id: 'eng_cto', name: 'CTO', group: 'Engineering', basePay: 130.00, xpConfig: 'impossible', requires: [{ kind: 'job', id: 'eng_manager', level: 10 }, { kind: 'skill', id: 'engineering', level: 65 }] },

  /* ---------- Programming (Daintree Web Serverces) ---------- */
  { id: 'DWS_intern', name: 'Unpaid Intern', group: 'DWS', basePay: 0.00,  xpConfig: 'moderate', requires: [{kind: 'skill', id: 'programming', level: 30}] },
  { id: 'DWS_junior', name: 'Junior Developer', group: 'DWS', basePay: 18.00,  xpConfig: 'moderate', requires: [{ kind: 'job', id: 'DWS_intern', level: 10 }, { kind: 'skill', id: 'programming', level: 50 }] },
  { id: 'DWS_dev', name: 'Developer', group: 'DWS', basePay: 30.00, xpConfig: 'severe', requires: [{ kind: 'job', id: 'DWS_junior', level: 10 }, { kind: 'skill', id: 'programming', level: 60 }] },
  { id: 'DWS_senior', name: 'Senior Developer', group: 'DWS', basePay: 48.00, xpConfig: 'severe', requires: [{ kind: 'job', id: 'DWS_dev', level: 10 }, { kind: 'skill', id: 'programming', level: 70 }] },
  { id: 'DWS_lead', name: 'Lead Developer', group: 'DWS', basePay: 70.00, xpConfig: 'severe', requires: [{ kind: 'job', id: 'DWS_senior', level: 10 }, { kind: 'skill', id: 'programming', level: 80 }] },
  { id: 'DWS_manager', name: 'Engineering Manager', group: 'DWS', basePay: 200.00, xpConfig: 'severe', requires: [{ kind: 'job', id: 'DWS_lead', level: 10 }, { kind: 'skill', id: 'programming', level: 90 }] },
  { id: 'DWS_cto', name: 'CTO', group: 'DWS', basePay: 500.00, xpConfig: 'impossible', requires: [{ kind: 'job', id: 'DWS_manager', level: 10 }, { kind: 'skill', id: 'programming', level: 100 }] },

  /* ---------- Law ---------- */
  { id: 'law_paralegal', name: 'Paralegal', group: 'Law', basePay: 15.00, xpConfig: 'severe', requires: [{kind: 'skill', id: 'research_methods', level: 50}]},
  { id: 'law_clerk', name: 'Law Clerk', group: 'Law', basePay: 50.00, xpConfig: 'severe', requires: [{ kind: 'job', id: 'law_paralegal', level: 10 }, { kind: 'skill', id: 'law', level: 30 }] },
  { id: 'law_associate', name: 'Associate Attorney', group: 'Law', basePay: 125.00, xpConfig: 'severe', requires: [{ kind: 'job', id: 'law_clerk', level: 10 }, { kind: 'skill', id: 'law', level: 50 }] },
  { id: 'law_attorney', name: 'Attorney', group: 'Law', basePay: 250.00, xpConfig: 'severe', requires: [{ kind: 'job', id: 'law_associate', level: 10 }, { kind: 'skill', id: 'law', level: 75 }] },
  { id: 'law_senior', name: 'Senior Attorney', group: 'Law', basePay: 500.00, xpConfig: 'impossible', requires: [{ kind: 'job', id: 'law_attorney', level: 10 }, { kind: 'skill', id: 'law', level: 100 }] },
  { id: 'law_partner', name: 'Partner', group: 'Law', basePay: 1000.00, xpConfig: 'impossible', requires: [{ kind: 'job', id: 'law_senior', level: 10 }, { kind: 'skill', id: 'law', level: 125 }] },

  /* ---------- Medicine ---------- */
  { id: 'med_intern', name: 'Medical Intern', group: 'Medicine', basePay: 12.00, xpConfig: 'impossible', locks: { work: 720, sleep: 360 }, requires: [{ kind: 'skill', id: 'medicine', level: 10 }] },
  { id: 'med_resident', name: 'Resident', group: 'Medicine', basePay: 16.00, xpConfig: 'impossible', locks: { work: 720, sleep: 360 }, requires: [{ kind: 'job', id: 'med_intern', level: 10 }, { kind: 'skill', id: 'medicine', level: 25 }] },
  { id: 'med_physician', name: 'Physician', group: 'Medicine', basePay: 28.00, xpConfig: 'impossible', requires: [{ kind: 'job', id: 'med_resident', level: 10 }, { kind: 'skill', id: 'medicine', level: 50 }] },
  { id: 'med_specialist', name: 'Specialist', group: 'Medicine', basePay: 45.00, xpConfig: 'impossible', requires: [{ kind: 'job', id: 'med_physician', level: 10 }, { kind: 'skill', id: 'medicine', level: 75 }] },
  { id: 'med_chief', name: 'Chief of Medicine', group: 'Medicine', basePay: 70.00, xpConfig: 'impossible', requires: [{ kind: 'job', id: 'med_specialist', level: 10 }, { kind: 'skill', id: 'medicine', level: 100 }] },

  /* ---------- Politician ---------- */
  { id: 'pol_volunteer', name: 'Campaign Volunteer', group: 'Politician', basePay: 5.00, xpConfig: 'trivial', requires: [{kind: 'skill', id: 'ass_kissing', level:25}] },
  { id: 'pol_council', name: 'City Council Member', group: 'Politician', basePay: 12.00, xpConfig: 'easy', requires: [{ kind: 'job', id: 'pol_volunteer', level: 10 }, {kind: 'skill', id: 'political_science', level: 5,kind: 'skill', id: 'ass_kissing', level:50}]},
  { id: 'pol_mayor', name: 'Mayor', group: 'Politician', basePay: 20.00, xpConfig: 'moderate', requires: [{ kind: 'job', id: 'pol_council', level: 10 }, { kind: 'skill', id: 'political_science', level: 15, kind: 'skill', id: 'ass_kissing', level:75 }] },
  { id: 'pol_state_rep', name: 'State Representative', group: 'Politician', basePay: 32.00, xpConfig: 'severe', requires: [{ kind: 'job', id: 'pol_mayor', level: 10 }, { kind: 'skill', id: 'political_science', level: 25, kind: 'skill', id: 'ass_kissing', level:100 }] },
  { id: 'pol_senator', name: 'Senator', group: 'Politician', basePay: 50.00, xpConfig: 'impossible', requires: [{ kind: 'job', id: 'pol_state_rep', level: 10 }, { kind: 'skill', id: 'political_science', level: 40, kind: 'skill', id: 'ass_kissing', level:150 }] },
  { id: 'pol_president', name: 'President', group: 'Politician', basePay: 80.00, xpConfig: 'impossible', requires: [{ kind: 'job', id: 'pol_senator', level: 10 }, { kind: 'skill', id: 'political_science', level: 100, kind: 'skill', id: 'ass_kissing', level:200 }] },

    /* ---------- Academia (Physics) ---------- */
  { id: 'phys_undergrad', name: 'Undergraduate', group: 'Academia', tag: 'physics', basePay: 6.00, xpConfig: 'moderate', requires: [{ kind: 'skill', id: 'physics', level: 20 }] },
  { id: 'phys_grad', name: 'Grad Student', group: 'Academia', tag: 'physics', basePay: 10.00, xpConfig: 'severe', requires: [{ kind: 'job', id: 'phys_undergrad', level: 10 }] },
  { id: 'phys_postdoc', name: 'Post Doc', group: 'Academia', tag: 'physics', basePay: 20.00, xpConfig: 'impossible', requires: [{ kind: 'job', id: 'phys_grad', level: 10 }, { kind: 'skill', id: 'physics', level: 30 }] },
  { id: 'phys_asstprof', name: 'Assistant Professor', group: 'Academia', tag: 'physics', basePay: 40.00, xpConfig: 'impossible', requires: [{ kind: 'job', id: 'phys_postdoc', level: 10 }, { kind: 'skill', id: 'physics', level: 45 }] },
  { id: 'phys_assocprof', name: 'Associate Professor', group: 'Academia', tag: 'physics', basePay: 55.00, xpConfig: 'impossible', requires: [{ kind: 'job', id: 'phys_asstprof', level: 10 }, { kind: 'skill', id: 'physics', level: 60 }] },
  { id: 'phys_fullprof', name: 'Full Professor', group: 'Academia', tag: 'physics', basePay: 75.00, xpConfig: 'impossible', requires: [{ kind: 'job', id: 'phys_assocprof', level: 10 }, { kind: 'skill', id: 'physics', level: 80 }] },
  { id: 'phys_chair', name: 'Endowed Chair', group: 'Academia', tag: 'physics', basePay: 100.00, xpConfig: 'impossible', requires: [{ kind: 'job', id: 'phys_fullprof', level: 10 }, { kind: 'skill', id: 'physics', level: 100 }] },
  { id: 'phys_distinguished', name: 'Distinguished Professor', group: 'Academia', tag: 'physics', basePay: 140.00, xpConfig: 'impossible', requires: [{ kind: 'job', id: 'phys_chair', level: 10 }, { kind: 'skill', id: 'physics', level: 125 }] },
];

/* ============================================================
   SKILLS
   ============================================================ */
const SKILL_DEFS = [
  /* Life Skills */
  { id: 'elbow_grease', name: 'Leadership', group: 'Life Skills',   xpConfig: 'trivial', bonusType: 'jobExp', bonusBase: 0.01, bonusScale: 'linear', requires: [] },
  { id: 'research_methods', name: 'Research Methods', group: 'Life Skills',   xpConfig: 'trivial', bonusType: 'researchExp', bonusBase: 0.01, bonusScale: 'linear', requires: [] },
  { id: 'self_help', name: 'Self Help Manuals', group: 'Life Skills', xpConfig: 'easy', bonusType: 'energy', bonusBase: 0.01, bonusScale: 'linear', requires: [{ kind: 'skill', id: 'elbow_grease', level: 10 }] },
  { id: 'meditation', name: 'Meditation', group: 'Life Skills',  xpConfig: 'easy', bonusType: 'happiness', bonusBase: 0.01, bonusScale: 'linear', requires: [{ kind: 'skill', id: 'research_methods', level: 20 }] },
  { id: 'time_management', name: 'Time Management Courses', group: 'Life Skills',  xpConfig: 'moderate', bonusType: 'lazingTime', bonusBase: 0.01, requires: [{ kind: 'skill', id: 'self_help', level: 30 }, { kind: 'skill', id: 'research_methods', level: 30 }] },

  /* Finances */
  { id: 'ass_kissing', name: 'Kissing Up', group: 'Finances',  xpConfig: 'moderate', bonusType: 'jobExp', bonusBase: 0.01, bonusScale: 'linear', requires: [] },
  { id: 'schmoozing', name: 'Schmoozing', group: 'Finances',  xpConfig: 'moderate', bonusType: 'pay', bonusBase: 0.01, bonusScale: 'linear', requires: [{ kind: 'skill', id: 'ass_kissing', level: 50 }, { kind: 'skill', id: 'elbow_grease', level: 50 }] },
  { id: 'investing', name: 'Investing', group: 'Finances',  xpConfig: 'moderate', bonusType: 'investApr', bonusBase: 0.001, bonusScale: 'linear', requires: [] },
  { id: 'penny_pinching', name: 'Penny Pinching', group: 'Finances',  xpConfig: 'moderate', bonusType: 'costFactor', bonusBase: 0.005, bonusScale: 'linear', requires: [{ kind: 'skill', id: 'research_methods', level: 30 }] },

  /* College */
  { id: 'military_science', name: 'Military Science', group: 'College', tuition: 150,  xpConfig: 'severe', bonusType: 'jobExp', bonusBase: 0.01, bonusScale: 'linear', scope: { tag: 'military' }, requires: [] },
  { id: 'engineering', name: 'Engineering', group: 'College', tuition: 300,  xpConfig: 'severe', bonusType: 'jobExp', bonusBase: 0.01, bonusScale: 'linear', scope: { group: 'Engineering' }, requires: [] },
  { id: 'programming', name: 'Programming', group: 'College', tuition: 200,  xpConfig: 'severe', bonusType: 'jobExp', bonusBase: 0.01, bonusScale: 'linear', scope: { group: 'DWS' }, requires: [] },
  { id: 'law', name: 'Law', group: 'College', tuition: 350,  xpConfig: 'severe', bonusType: 'jobExp', bonusBase: 0.01, bonusScale: 'linear', scope: { group: ['Law', 'Politician'] }, requires: [] },
  { id: 'medicine', name: 'Medicine', group: 'College', tuition: 400,  xpConfig: 'severe', bonusType: 'jobExp', bonusBase: 0.01, bonusScale: 'linear', scope: { group: 'Medicine' }, requires: [] },
  { id: 'political_science', name: 'Political Science', group: 'College', tuition: 250,  xpConfig: 'severe', bonusType: 'jobExp', bonusBase: 0.01, bonusScale: 'linear', scope: { group: 'Politician' }, requires: [] },
  { id: 'trade_school', name: 'Trade School', group: 'College', tuition: 120,  xpConfig: 'severe', bonusType: 'jobExp', bonusBase: 0.01, bonusScale: 'linear', scope: { tag: 'trade' }, healthPenaltyReductionBase: 0.01, requires: [] },

  /* Professional Development (free, scoped pay) */
  { id: 'mil_pro_dev', name: 'Tactics', group: 'Professional Development',  xpConfig: 'moderate', bonusType: 'pay', bonusBase: 0.01, bonusScale: 'log', scope: { tag: 'military' }, requires: [{kind: 'skill', id:'military_science', level: 25}] },
  { id: 'mil_pro_dev2', name: 'Strategy', group: 'Professional Development',  xpConfig: 'moderate', bonusType: 'pay', bonusBase: 0.01, bonusScale: 'log', scope: { tag: 'military' }, requires: [{kind:"skill", id:'mil_pro_dev', level:50}] },

  { id: 'eng_pro_dev', name: 'Mechanics', group: 'Professional Development',  xpConfig: 'moderate', bonusType: 'pay', bonusBase: 0.01, bonusScale: 'linear', scope: { group: 'Engineering' }, requires: [{kind: 'skill', id:'engineering', level: 25}] },
  { id: 'eng_pro_dev2', name: 'Statics', group: 'Professional Development',  xpConfig: 'moderate', bonusType: 'pay', bonusBase: 0.01, bonusScale: 'log', scope: { group: 'Engineering' }, requires: [{kind: 'skill', id:'eng_pro_dev', level: 50}] },

  { id: 'prog_pro_dev', name: 'Algorithms', group: 'Professional Development',  xpConfig: 'moderate', bonusType: 'pay', bonusBase: 0.01, bonusScale: 'linear', scope: { group: 'DWS' }, requires: [{kind: 'skill', id:'programming', level: 50}] },
  { id: 'prog_pro_dev2', name: 'Software Engineering', group: 'Professional Development',  xpConfig: 'moderate', bonusType: 'pay', bonusBase: 0.01, bonusScale: 'linear', scope: { group: 'DWS' }, requires: [{kind: 'skill', id:'prog_pro_dev', level: 50}] },

  { id: 'law_pro_dev', name: 'Ethics', group: 'Professional Development',  xpConfig:'moderate', bonusType: 'pay', bonusBase: 0.01, bonusScale: 'linear', scope: { group: 'Law' }, requires: [{kind: 'skill', id:'law', level: 50}] },
  { id: 'law_pro_dev2', name: 'Case Law', group: 'Professional Development', xpConfig: 'moderate', bonusType: 'jobExp', bonusBase: 0.01, bonusScale: 'linear', scope: { group: 'Law' }, requires: [{kind: 'skill', id:'law_pro_dev', level: 50}] },

  { id: 'med_pro_dev', name: 'Residency Rotations', group: 'Professional Development',  xpConfig: 'moderate', bonusType: 'pay', bonusBase: 0.01, bonusScale: 'linear', scope: { group: 'Medicine' }, requires: [{kind: 'skill', id:'medicine', level: 50}] },
  { id: 'med_pro_dev2', name: 'Specialization', group: 'Professional Development',  xpConfig: 'moderate', bonusType: 'pay', bonusBase: 0.005, bonusScale: 'linear', scope: { group: 'Medicine' }, requires: [{kind: 'skill', id:'med_pro_dev', level: 50}] },

  { id: 'pol_pro_dev', name: 'Speech Writing', group: 'Professional Development',  xpConfig: 'moderate', bonusType: 'pay', bonusBase: 0.01, bonusScale: 'linear', scope: { group: 'Politician' }, requires: [{kind: 'skill', id:'political_science', level: 50}] },
  { id: 'pol_pro_dev2', name: 'Baby Kissing', group: 'Professional Development',  xpConfig: 'moderate', bonusType: 'jobExp', bonusBase: 0.01, bonusScale: 'linear', scope: { group: 'Politician' }, requires: [{kind: 'skill', id:'pol_pro_dev', level: 50}] },

  { id: 'trade_pro_dev', name: 'Business Management', group: 'Professional Development',  xpConfig:'moderate', bonusType: 'pay', bonusBase: 0.01, bonusScale: 'linear', scope: { tag: 'trade' }, requires: [{kind: 'skill', id:'trade_school', level: 50}] },
  { id: 'trade_pro_dev2', name: 'Apprentice Training', group: 'Professional Development',  xpConfig:'moderate', bonusType: 'pay', bonusBase: 0.01, bonusScale: 'log', scope: { tag: 'trade' }, requires: [{kind: 'skill', id:'trade_pro_dev', level: 50}] },

  /* Career Specials */
  { id: 'mil_pro_dev3', name: 'Logistics', group: 'Career Specials',  xpConfig: 'severe', bonusType: 'lazingTime', bonusBase: 0.005, requires: [{kind:"skill", id:'mil_pro_dev2', level:50}] },
  { id: 'eng_pro_dev3', name: 'Basement Inventor', group: 'Career Specials',  xpConfig: 'severe', bonusType: 'energy', bonusBase: 0.005, bonusScale: 'linear', requires: [{kind: 'skill', id:'eng_pro_dev2', level: 50}] },
  { id: 'prog_pro_dev3', name: 'Personal Portfolio', group: 'Career Specials',  xpConfig: 'severe', bonusType: 'investApr', bonusBase: 0.0005, bonusScale: 'linear', requires: [{kind: 'skill', id:'prog_pro_dev2', level: 50}] },
  { id: 'law_pro_dev3', name: 'Technically Correct', group: 'Career Specials', xpConfig: 'severe', bonusType: 'happiness', bonusBase: 0.005, bonusScale: 'linear', requires: [{kind: 'skill', id:'law_pro_dev2', level: 50}] },
  { id: 'med_pro_dev3', name: 'Savior complex', group: 'Career Specials',  xpConfig: 'severe', bonusType: 'happiness', bonusBase: 0.005, bonusScale: 'linear', requires: [{kind: 'skill', id:'med_pro_dev2', level: 50}] },
  { id: 'pol_pro_dev3', name: 'Vote Whipping', group: 'Career Specials',  xpConfig: 'severe', bonusType: 'pay', bonusBase: 0.005, bonusScale: 'linear', scope: { group: 'Politician' }, requires: [{kind: 'skill', id:'pol_pro_dev2', level: 50}] },
  { id: 'trade_pro_dev3', name: 'Expansion', group: 'Career Specials',  xpConfig:'severe', bonusType: 'investApr', bonusBase: 0.0005, bonusScale: 'linear', requires: [{kind: 'skill', id:'trade_pro_dev2', level: 50}] },

    /* ---------- Physics Core ---------- */
  { id: 'physics', name: 'Physics', group: 'College', tuition: 250, tag: 'physics', xpConfig: 'severe', bonusType: 'jobExp', bonusBase: 0.01, bonusScale: 'linear', scope: { tag: 'physics' }, requires: [] },

  /* ---------- Physics Professional Development ---------- */
  { id: 'grant_writing', name: 'Grant Writing', group: 'Professional Development', tag: 'physics', xpConfig: 'moderate', bonusType: 'pay', bonusBase: 0.02, bonusScale: 'log', scope: { tag: 'physics' }, requires: [{ kind: 'skill', id: 'physics', level: 50 }] },
  { id: 'publish_papers', name: 'Publish Papers', group: 'Professional Development', tag: 'physics', xpConfig: 'moderate', bonusType: 'skillExp', bonusBase: 0.02, bonusScale: 'linear', scope: { tag: 'physics' }, requires: [{ kind: 'skill', id: 'grant_writing', level: 50 }] },

  /* ---------- Physics Career Specials ---------- */
  { id: 'study_skills', name: 'Study Skills', group: 'Career Specials', tag: 'physics', xpConfig: 'severe', bonusType: 'skillExp', bonusBase: 0.01, bonusScale: 'linear', requires: [{ kind: 'job', id: 'phys_undergrad', level: 10 }] },
  { id: 'survival', name: 'Survival', group: 'Career Specials', tag: 'physics', xpConfig: 'severe', bonusType: 'costFactor', bonusBase: 0.005, bonusScale: 'linear', requires: [{ kind: 'job', id: 'phys_grad', level: 10 }] },
  { id: 'exp_substances', name: 'Experimental Substances', group: 'Career Specials', tag: 'physics', xpConfig: 'severe', bonusType: 'happiness', bonusBase: 0.01, bonusScale: 'linear', requires: [{ kind: 'job', id: 'phys_postdoc', level: 10 }] },

  /* ---------- Physics Post-Tenure ---------- */
  { id: 'biophysics', name: 'Biophysics', group: 'Career Specials', tag: 'physics', xpConfig: 'severe', bonusType: 'healthDecay', bonusBase: 0.01, bonusScale: 'linear', requires: [{ kind: 'job', id: 'phys_asstprof', level: 10 }] },
  { id: 'material_science', name: 'Material Science', group: 'Career Specials', tag: 'physics', xpConfig: 'severe', bonusType: 'housingBonus', bonusBase: 0.01, bonusScale: 'linear', requires: [{ kind: 'job', id: 'phys_assocprof', level: 10 }] },
  { id: 'quantum_physics', name: 'Quantum Physics', group: 'Career Specials', tag: 'physics', xpConfig: 'severe', bonusType: 'skillExp', bonusBase: 0.02, bonusScale: 'linear', scope: { group: 'Fundamentals of Reality' }, requires: [{ kind: 'job', id: 'phys_fullprof', level: 10 }] },
  { id: 'astrophysics', name: 'Astrophysics', group: 'Career Specials', tag: 'physics', xpConfig: 'severe', bonusType: 'happiness', bonusBase: 0.005, bonusScale: 'linear', requires: [{ kind: 'job', id: 'phys_chair', level: 10 }] },

  /* ---------- Fundamentals of Reality (secret) ---------- */
  { id: 'arrow_of_time', name: 'Arrow of Time', group: 'Fundamentals of Reality', tag: 'physics', secret: true, xpConfig: 'impossible', bonusType: 'timeBonus', bonusBase: 1, bonusScale: 'linear',
    requires: [
      { kind: 'skill', id: 'physics', level: 75 },
      { kind: 'skill', id: 'research_methods', level: 30 },
      { kind: 'skill', id: 'biophysics', level: 5 },
      { kind: 'skill', id: 'material_science', level: 5 },
      { kind: 'skill', id: 'quantum_physics', level: 5 },
      { kind: 'skill', id: 'astrophysics', level: 5 },
    ] },
  { id: 'relativity', name: 'Relativity', group: 'Fundamentals of Reality', tag: 'physics', secret: true, xpConfig: 'impossible', bonusType: 'tickSpeed', bonusBase: 0.005, bonusScale: 'linear',
    requires: [
      { kind: 'skill', id: 'physics', level: 100 },
      { kind: 'skill', id: 'research_methods', level: 50 },
      { kind: 'skill', id: 'biophysics', level: 10 },
      { kind: 'skill', id: 'material_science', level: 10 },
      { kind: 'skill', id: 'quantum_physics', level: 10 },
      { kind: 'skill', id: 'astrophysics', level: 10 },
    ] },
  { id: 'telomere_length', name: 'Telomere Length', group: 'Fundamentals of Reality', tag: 'physics', secret: true, xpConfig: 'impossible', bonusType: 'ageReduction', bonusBase: 1, bonusScale: 'linear',
    requires: [
      { kind: 'skill', id: 'physics', level: 125 },
      { kind: 'skill', id: 'research_methods', level: 75 },
      { kind: 'skill', id: 'biophysics', level: 20 },
      { kind: 'skill', id: 'material_science', level: 20 },
      { kind: 'skill', id: 'quantum_physics', level: 20 },
      { kind: 'skill', id: 'astrophysics', level: 20 },
    ] },
];

/* ============================================================
   PURCHASES
   ============================================================ */
const PROPERTY_DEFS = [
  { id: 'homeless', name: 'Homeless', upfront: 0, dailyCost: 10, happiness: -0.75, energy: -0.75, timeCost: 30 },
  { id: 'tent', name: 'Tent', upfront: 140, dailyCost: 25, happiness: -0.50, energy: -0.50, timeCost: 60 },
  { id: 'van', name: 'Van / Car', upfront: 5000, dailyCost: 50, happiness: -0.40, energy: -0.35, timeCost: 45 },
  { id: 'shack', name: 'Shack', upfront: 10000, dailyCost: 75, happiness: -0.25, energy: 0.00, timeCost: 60 },
  { id: 'shared_house', name: 'Shared House', upfront: 20000, dailyCost: 100, happiness: -0.05, energy: 0.10, timeCost: 90 },
  { id: 'studio', name: 'Studio Apartment', upfront: 15000, dailyCost: 150, happiness: 0.00, energy: 0.20, timeCost: 90 },
  { id: 'one_bed', name: '1-Bedroom Apartment', upfront: 30000, dailyCost: 300, happiness: 0.15, energy: 0.30, timeCost: 120 },
  { id: 'two_bed', name: '2-Bedroom Condo', upfront: 50000, dailyCost: 500, happiness: 0.30, energy: 0.40, timeCost: 150 },
  { id: 'tiny_home', name: 'Eco Tiny Home', upfront: 250000, dailyCost: 200, happiness: 0.35, energy: 0.25, timeCost: 90 },
  { id: 'suburban', name: 'Suburban House', upfront: 500000, dailyCost: 1000, happiness: 0.65, energy: 0.60, timeCost: 180 },
  { id: 'beach_cabin', name: 'Beach Cabin', upfront: 1000000, dailyCost: 1250, happiness: 0.85, energy: 0.35, timeCost: 180 },
  { id: 'luxury_condo', name: 'Luxury Condo', upfront: 2500000, dailyCost: 2500, happiness: 1.10, energy: 0.90, timeCost: 120 },
  { id: 'mansion', name: 'Mansion', upfront: 10000000, dailyCost: 5000, happiness: 1.60, energy: 1.15, timeCost: 240 },
  { id: 'barracks', name: 'Barracks', upfront: 0, dailyCost: 0, happiness: 0.15, energy: 0.15, timeCost: 0, requiresTag: 'military' },
  { id: 'campus_apartment', name: 'Campus Apartment', upfront: 40000, dailyCost: 400, happiness: 0.20, energy: 0.35, timeCost: 90, requiresTag: 'physics' },
  { id: 'observatory', name: 'Private Observatory', upfront: 8000000, dailyCost: 3000, happiness: 1.20, energy: 1.00, timeCost: 90, requiresTag: 'physics' },
];

const FOOD_DEFS = [
  { id: 'begging', name: 'Begging', dailyCost: 10, happiness: 0.00, energy: 0.00, timeCost: 0, health: -0.05 },
  { id: 'rice_beans', name: 'Rice & Beans', dailyCost: 20, happiness: 0.05, energy: 0.05, timeCost: 60, health: 0.00 },
  { id: 'noodles', name: 'Instant Noodles', dailyCost: 15, happiness: 0.10, energy: 0.10, timeCost: 30, health: -0.03 },
  { id: 'home_cooked', name: 'Poor Quality Home Cooked Meals', dailyCost: 50, happiness: 0.20, energy: 0.20, timeCost: 120, health: 0.00 },
  { id: 'comfort_food', name: 'Comfort Food', dailyCost: 100, happiness: 0.35, energy: 0.05, timeCost: 60, health: -0.04 },
  { id: 'balanced_cooking', name: 'Balanced Home Cooking', dailyCost: 75, happiness: 0.45, energy: 0.45, timeCost: 180, health: 0.03 },
  { id: 'meal_prep', name: 'Meal Prep', dailyCost: 100, happiness: 0.20, energy: 0.35, timeCost: 60, health: 0.06 },
  { id: 'gourmet_cooking', name: 'Gourmet Home Cooking', dailyCost: 200, happiness: 0.70, energy: 0.50, timeCost: 210, health: 0.06 },
  { id: 'fast_food', name: 'Fast Food', dailyCost: 150, happiness: 0.20, energy: 0.20, timeCost: 30, health: -0.06 },
  { id: 'restaurant', name: 'Restaurant Dining', dailyCost: 500, happiness: 0.60, energy: 0.30, timeCost: 60, health: 0.02 },
  { id: 'personal_chef', name: 'Personal Chef', dailyCost: 2000, happiness: 0.95, energy: 0.90, timeCost: 0, health: 0.12 },
  { id: 'executive_catering', name: 'Executive Catering', dailyCost: 20000, happiness: 1.5, energy: 1.5, timeCost: 0, health: 0.20, requiresUnlock: 'executiveCatering' },
  { id: 'mess_hall', name: 'Mess Hall', dailyCost: 0, happiness: 0.10, energy: 0.20, timeCost: 0, health: 0.02, requiresTag: 'military' },
  { id: 'campus_cafeteria', name: 'Campus Cafeteria', dailyCost: 30, happiness: 0.15, energy: 0.20, timeCost: 60, health: 0.02, requiresTag: 'physics' },
  { id: 'coffee_shop', name: 'Coffee Shop Regular', dailyCost: 80, happiness: 0.35, energy: 0.50, timeCost: 30, health: -0.02, requiresTag: 'physics' }, 
];

const EXERCISE_DEFS = [
  { id: 'jogging', name: 'Jogging', dailyCost: 5, health: 0.10, timeCost: 30 },
  { id: 'home_workout', name: 'Home Workout', dailyCost: 50, health: 0.15, timeCost: 60, energy: 0.02 },
  { id: 'gym', name: 'Gym Membership', dailyCost: 500, health: 0.20, timeCost: 90, energy: 0.05 },
  { id: 'personal_trainer', name: 'Personal Trainer', dailyCost: 1000, health: 0.25, timeCost: 90, energy: 0.12, happiness: 0.05 },
];

const CONSUMABLE_DEFS = [
  { id: 'caffeine', name: 'Caffeine Pills', dailyCost: 25, sleepShift: -1 },
  { id: 'vitamins', name: 'Vitamins & Supplements', dailyCost: 50, health: 0.06, energy: 0.30 },
  { id: 'recreational', name: 'Recreational Drugs', dailyCost: 2000, health: -0.10, happiness: 0.50 },
  { id: 'performance', name: 'Performance Enhancer', dailyCost: 2000, health: -0.10, energy: 0.50 },
];

const SERVICE_DEFS = [
  { id: 'meal_kit', name: 'Meal Kit Delivery', tab: 'health', dailyCost: 50, foodReduction: 30 },
  { id: 'takeout_sub', name: 'Takeout Subscription', tab: 'health', dailyCost: 500, foodReduction: 60 },
  { id: 'laundry', name: 'Laundry Service', tab: 'shopping', dailyCost: 50, choresReduction: 30 },
  { id: 'cleaning', name: 'Cleaning Service', tab: 'shopping', dailyCost: 500, choresReduction: 60 },
  { id: 'personal_assistant', name: 'Personal Assistant', tab: 'shopping', dailyCost: 1500, choresReduction: 60, foodReduction: 60 },
  { id: 'butler', name: 'Live-in Butler', tab: 'shopping', dailyCost: 5000, choresReduction: 120, foodReduction: 120 },
];

const ITEM_DEFS = [
  
  { id: 'pans', name: 'Stainless Steel Pans', upfront: 10000, effect: 'Food time −15m/day', foodReduction: 15, requires: [{ kind: 'job', id: 'burger_flipper', level: 10 }] },
  { id: 'mod_kitch', name: 'Modern Kitchen', upfront: 50000, effect: 'Food time −15m/day', foodReduction: 15, requires: [{ kind: 'job', id: 'line_cook', level: 10 }] },

  { id: 'robot_vacuum', name: 'Robot Vacuum', upfront: 10000, effect: 'Chores −15m/day', choresReduction: 15, requires: [{ kind: 'skill', id: 'self_help_manuals', level: 10 }]},
  { id: 'dishwasher', name: 'New Appliances', upfront: 50000, effect: 'Chores −15m/day', choresReduction: 15, requires: [{ kind: 'job', id: 'burger_flipper', level: 25 }] },

  { id: 'espresso', name: 'Espresso Machine', upfront: 6000, effect: 'Optimal sleep −0.5h', sleepShift: -0.5, requires: [{ kind: 'job', id: 'barista', level: 25 }] },
  { id: 'gourmetshit', name: "Gourmet Coffee", upfront: 60000, effect: 'Optimal sleep -0.5h', sleepShift: -0.5, requires: [{kind: 'job', id: 'Caf_store_manager', level:25}]},
  { id: 'experimental', name: "Hyper-Caffinated Brew", upfront: 6000000, meta: true, secret: true, effect: 'Optimal sleep -2.0h', sleepShift: -2.0, requires: [{kind: 'job', id: 'Coffee_Magnate', level:25}]},

  { id: 'mediation_book', name: "Meditation 4 idiots: the complete collection", upfront: 20000, effect: 'Happiness +10%', happiness: 0.10, requires: [{ kind: 'item', id: 'bookshelf'}]},

  { id: 'energy_book', name: "Power up! Volume 67", upfront: 20000, effect: 'Energy +10%', energy: 0.10, requires: [{ kind: 'item', id: 'bookshelf'}]},

  { id: 'air_purifier', name: 'Air Purifier', upfront: 10000, effect: 'Health decay −10%', healthDecayMult: 0.9, requires: [{ kind: 'job', id: 'med_intern', level: 10 }] },
  { id: 'telescope', name: 'Telescope', upfront: 30000, effect: 'Health decay −15%', healthDecayMult: 0.85, requires: [{ kind: 'skill', id: 'physics', level: 25 }] },

  { id: 'bicycle', name: 'Bicycle', upfront: 5000, effect: 'Exercise time −15m/day', exerciseReduction: 15 },
  { id: 'home_gym', name: 'Home Gym', upfront: 20000, effect: 'Exercise health gain +20%', exerciseHealthMult: 1.2 },

  { id: 'bookshelf', name: 'Bookshelf', upfront: 4000, effect: 'Skill XP +10%', skillXpMult: 1.1, requires: [{ kind: 'skill', id: 'research_methods', level: 10 }] },
  { id: 'lab_notebook', name: 'Lab Notebook', upfront: 8000, effect: 'Skill XP +15%', skillXpMult: 1.15, requires: [{ kind: 'skill', id: 'research_methods', level: 25 }] },
  { id: 'particle_accelerator', name: 'Particle Accelerator', upfront: 50000000, effect: 'Research XP +25%', researchXpMult: 1.25, requires: [{ kind: 'skill', id: 'physics', level: 75 }] },
  { id: 'laptop', name: 'Laptop', upfront: 15000, effect: 'Research XP +25%', researchXpMult: 1.25, requires: [{ kind: 'skill', id: 'research_methods', level: 50 }] },


  { id: 'bragging_rights', name: 'Bragging Rights', upfront: 1000000000000, effect: 'Proof of absurd wealth. (Legacy item)', meta: true },

];

/* ============================================================
   ACHIEVEMENT / CAPSTONE UNLOCKS
   ============================================================ */
const CAPSTONE_UNLOCKS = {
  shift_leader: { id: 'jobAutomation', persistent: true, name: 'Job Automation', desc: 'Auto-promote checkbox in Jobs.', req: 'Shift Leader Lv 10' },
  ceo: { id: 'executiveCatering', persistent: false, name: 'Executive Catering', desc: 'Unlocks Executive Catering food this life.', req: 'CEO Lv 10 (this life)' },
  trade_master: { id: 'diyer', persistent: true, name: 'DIYer', desc: 'Property daily costs −50%.', req: 'Master Tradesman Lv 10' },
  mil_e9: { id: 'leadership', persistent: true, name: 'Leadership', desc: '+10% job XP.', req: 'E-9 Sergeant Major Lv 10' },
  mil_o10: { id: 'commandPresence', persistent: true, name: 'Command Presence', desc: '+0.20 happiness.', req: 'O-10 General Lv 10' },
  DWS_cto: { id: 'studyAutomation', persistent: true, name: 'Study Planning', desc: 'Unlocks the study queue.', req: 'DWS CTO Lv 10' },
  eng_cto: { id: 'processAutomation', persistent: true, name: 'Process Optimization', desc: '−10% mandatory time.', req: 'Engineering CTO Lv 10' },
  law_partner: { id: 'classAction', persistent: true, name: 'Class Action', desc: 'Consumables cost −50%.', req: 'Law Partner Lv 10' },
  pol_president: { id: 'charisma', persistent: true, name: 'Charisma', desc: '+15% happiness multiplier.', req: 'President Lv 10' },
  med_chief: { id: 'healthcare', persistent: true, name: 'Healthcare', desc: 'Health decay −50%.', req: 'Chief of Medicine Lv 10' },
  phys_undergrad: { id: 'undergrad10', persistent: true, name: 'Undergraduate Education', desc: '+25% skill XP for College courses.', req: 'Undergraduate Lv 10' },
  phys_grad: { id: 'grad10', persistent: true, name: 'Graduate Training', desc: '+25% skill XP for College courses.', req: 'Grad Student Lv 10' },
  phys_distinguished: { id: 'nobelPrize', persistent: true, name: 'Nobel Prize', desc: '+20% research XP.', req: 'Distinguished Professor Lv 10' },
};

const ACHIEVEMENT_DEFS = Object.values(CAPSTONE_UNLOCKS);

/* ============================================================
   MORTALITY
   ============================================================ */
const MORTALITY_TABLE = [
  [18, 0.000999], [19, 0.001138], [20, 0.001235], [21, 0.001315],
  [22, 0.001378], [23, 0.001439], [24, 0.001509], [25, 0.001595],
  [26, 0.001685], [27, 0.001783], [28, 0.001876], [29, 0.001970],
  [30, 0.002085], [31, 0.002202], [32, 0.002308], [33, 0.002407],
  [34, 0.002490], [35, 0.002577], [36, 0.002665], [37, 0.002764],
  [38, 0.002864], [39, 0.002987], [40, 0.003115], [41, 0.003253],
  [42, 0.003419], [43, 0.003600], [44, 0.003777], [45, 0.003931],
  [46, 0.004100], [47, 0.004270], [48, 0.004450], [49, 0.004640],
  [50, 0.004840], [51, 0.005060], [52, 0.005310], [53, 0.005580],
  [54, 0.005880], [55, 0.006210], [56, 0.006580], [57, 0.007000],
  [58, 0.009714], [59, 0.010494], [60, 0.011337], [61, 0.012232],
  [62, 0.013196], [63, 0.014229], [64, 0.015316], [65, 0.016455],
  [66, 0.017574], [67, 0.018735], [68, 0.019981], [69, 0.021366],
  [70, 0.022903], [71, 0.024615], [72, 0.026504], [73, 0.028648],
  [74, 0.031071], [75, 0.033802], [76, 0.037010], [77, 0.041158],
  [78, 0.045461], [79, 0.050346], [80, 0.055633], [81, 0.061757],
  [82, 0.068358], [83, 0.075420], [84, 0.083364], [85, 0.092680],
  [86, 0.103000], [87, 0.114000], [88, 0.126000], [89, 0.139000],
  [90, 0.153000], [91, 0.168000], [92, 0.184000], [93, 0.201000],
  [94, 0.219000], [95, 0.238000], [96, 0.258000], [97, 0.279000],
  [98, 0.301000], [99, 0.324000], [100, 0.348000], [101, 0.373000],
  [102, 0.399000], [103, 0.426000], [104, 0.454000], [105, 0.483000],
  [106, 0.513000], [107, 0.544000], [108, 0.576000], [109, 0.609000],
  [110, 0.643000], [111, 0.678000], [112, 0.714000], [113, 0.751000],
  [114, 0.789000], [115, 0.828000], [116, 0.868000], [117, 0.909000],
  [118, 0.951000], [119, 0.994000], [120, 1],
];

function annualDeathRate(age) {
  if (age < MORTALITY_TABLE[0][0]) return MORTALITY_TABLE[0][1];
  const last = MORTALITY_TABLE[MORTALITY_TABLE.length - 1];
  if (age >= last[0]) {
    const lastClamped = Math.min(0.999999, last[1]);
    const baseHazard = -Math.log(1 - lastClamped);
    const extra = age - last[0];
    const hazard = baseHazard * Math.pow(1.15, extra);
    return 1 - Math.exp(-hazard);
  }
  for (let i = 0; i < MORTALITY_TABLE.length - 1; i++) {
    const [a0, r0] = MORTALITY_TABLE[i];
    const [a1, r1] = MORTALITY_TABLE[i + 1];
    if (age >= a0 && age < a1) {
      const t = (age - a0) / (a1 - a0);
      return r0 + (r1 - r0) * t;
    }
  }
  return last[1];
}

function deathMultiplier() {
  return 1 / (1 + health / HEALTH_DEATH_SCALE);
}

function getEffectiveAgeForDeath(age) {
  const reduction = getAgeReductionYears();
  return Math.max(START_AGE, age - reduction);
}

function dailyDeathChance(age) {
  const effectiveAge = getEffectiveAgeForDeath(age);
  const annual = Math.min(0.999999, annualDeathRate(effectiveAge));
  const base = 1 - Math.pow(1 - annual, 1 / DAYS_PER_YEAR);
  return Math.min(1, base * deathMultiplier());
}

/* ============================================================
   META
   ============================================================ */
const meta = {
  maxLevels: {},
  discovered: {},
  unlocks: {},
  metaItems: {},
};

function getExpMultiplier(id) {
  const lvl = meta.maxLevels[id] || 0;
  return 1 + 0.1 * lvl;
}

function rememberLevels() {
  for (const j of jobs) {
    if (j.level > 0) meta.maxLevels[j.id] = Math.max(meta.maxLevels[j.id] || 0, j.level);
    if (j.unlocked || j.level > 0) meta.discovered[j.id] = true;
  }
  for (const s of skills) {
    if (s.level > 0) meta.maxLevels[s.id] = Math.max(meta.maxLevels[s.id] || 0, s.level);
    if (s.unlocked || s.level > 0) meta.discovered[s.id] = true;
  }
}

/* ============================================================
   PROGRESSION
   ============================================================ */
function checkSingleRequirement(r) {
  if (r.anyOf) return r.anyOf.some((sub) => checkSingleRequirement(sub));
  if (r.kind === 'skill') {
    const s = skillsById[r.id];
    return !!s && s.level >= r.level;
  }
  if (r.kind === 'job') {
    const j = jobsById[r.id];
    return !!j && j.level >= r.level;
  }
  if (r.kind === 'health') {
    return health >= r.value;
  }
    if (r.kind === 'item') {
    const it = purchasesById[r.id];
    return !!it && it.owned;
  }
  return true;
}

function checkRequires(reqs) {
  for (const r of reqs || []) {
    if (!checkSingleRequirement(r)) return false;
  }
  return true;
}

function requirementRatioSingle(r) {
  if (r.anyOf) {
    let best = 0;
    for (const sub of r.anyOf) best = Math.max(best, requirementRatioSingle(sub));
    return best;
  }
  if (r.kind === 'health') {
    if (r.value <= 0) return 1;
    return Math.max(0, Math.min(1, health / r.value));
  }
    if (r.kind === 'item') {
    const it = purchasesById[r.id];
    return it && it.owned ? 1 : 0;
  }
  const target = r.kind === 'job' ? jobsById[r.id] : skillsById[r.id];
  if (!target) return 0;
  const need = r.level;
  if (need <= 0) return 1;
  const have = target.level + target.progress;
  return Math.max(0, Math.min(1, have / need));
}

function requirementRatio(req) {
  return requirementRatioSingle(req);
}

function itemProgress(item) {
  if (!item.requires || item.requires.length === 0) return 1;
  let min = 1;
  for (const r of item.requires) min = Math.min(min, requirementRatio(r));
  return min;
}

function requirementsText(reqs) {
  return (reqs || []).map((r) => {
    if (r.anyOf) {
      return r.anyOf.map((sub) => requirementsText([sub])).join(' or ');
    }
    if (r.kind === 'health') {
      return `Health ${r.value} (now ${health.toFixed(1)})`;
    }
    if (r.kind === 'item') {
      const it = purchasesById[r.id];
      const name = it ? it.name : r.id;
      return `Item: ${name} (${it && it.owned ? 'owned' : 'not owned'})`;
    }
    const target = r.kind === 'skill' ? skillsById[r.id] : jobsById[r.id];
    const name = target ? target.name : r.id;
    const cur = target ? target.level : 0;
    return `${name} Lv ${r.level} (now Lv ${cur})`;
  }).join(' · ');
}
class Progression {
  constructor(def) {
    this.id       = def.id;
    this.name     = def.name;
    this.group    = def.group || '';
    this.secret   = !!def.secret;
    this.expBase  = def.expBase;
    this.expRate  = def.expRate;
    this.xpModel  = def.xpModel || null;
    this.xpConfig = def.xpConfig || null;
    this.requires = def.requires || [];
    this.level    = 0;
    this.xp       = 0;
  }

  get xpNeeded() {
    return computeXpNeeded(this.level, this);
  }

  get progress() {
    return Math.min(1, this.xp / this.xpNeeded);
  }

  gainXp(amount) {
    if (!(amount > 0)) return 0;
    this.xp += amount;
    let ups = 0;
    while (this.xp >= this.xpNeeded) {
      this.xp -= this.xpNeeded;
      this.level++;
      ups++;
    }
    return ups;
  }

  get unlocked() {
    return checkRequires(this.requires);
  }

  reset() {
    this.level = 0;
    this.xp = 0;
  }
}

class Job extends Progression {
  constructor(def) {
    super(def);
    this.tag = def.tag || '';
    this.locks = def.locks || null;
    this.healthPenalty = def.healthPenalty || 0;
    this.basePay = def.basePay;
    this.totalEarned = 0;
  }

  get payPerHour() {
    return this.basePay * (1 + Math.log10(this.level + 1)) * getPayBonus(this);
  }

  payForHours(hours) {
    return hours * this.payPerHour;
  }

  reset() {
    super.reset();
    this.totalEarned = 0;
  }
}

class Skill extends Progression {
  constructor(def) {
    super(def);
    this.bonusType = def.bonusType;
    this.bonusBase = def.bonusBase;
    this.bonusScale = def.bonusScale || 'linear';
    this.bonusRate = def.bonusRate || 0;
    this.scope = def.scope || null;
    this.tuition = def.tuition || 0;
    this.healthPenaltyReductionBase = def.healthPenaltyReductionBase || 0;
    this.tag = def.tag || '';
  }

  get bonus() {
    const lv = this.level;
    switch (this.bonusScale) {
      case 'exp': return this.bonusBase * Math.pow(1 + this.bonusRate, lv - 1);
      case 'log': return this.bonusBase * Math.log2(lv + 1);
      default:    return this.bonusBase * lv;
    }
  }

  get effect() {
    if (this.bonusType === 'lazingTime' || this.bonusType === 'costFactor') {
      return 1 - Math.pow(1 - this.bonusBase, this.level);
    }
    return this.bonus;
  }

  get isReduction() {
    return this.bonusType === 'lazingTime'
        || this.bonusType === 'costFactor'
        || this.bonusType === 'healthDecay'
        || this.bonusType === 'tickSpeed'
        || this.bonusType === 'ageReduction';
  }
}

class Purchase {
  constructor(def, category) {
    this.id = def.id;
    this.name = def.name;
    this.category = category;
    this.tab = def.tab || '';
    this.upfront = def.upfront || 0;
    this.baseDailyCost = def.dailyCost || 0;
    this.happiness = def.happiness || 0;
    this.energy = def.energy || 0;
    this.timeCost = def.timeCost || 0;
    this.healthGain = def.health || 0;
    this.choresReduction = def.choresReduction || 0;
    this.foodReduction = def.foodReduction || 0;
    this.exerciseReduction = def.exerciseReduction || 0;
    this.sleepShift = def.sleepShift || 0;
    this.healthDecayMult = def.healthDecayMult || 1;
    this.exerciseHealthMult = def.exerciseHealthMult || 1;
    this.skillXpMult = def.skillXpMult || 1;
    this.researchXpMult = def.researchXpMult || 1;
    this.effectText = def.effect || '';
    this.requiresTag = def.requiresTag || '';
    this.requiresUnlock = def.requiresUnlock || '';
    this.isMeta = !!def.meta;
    this.owned = this.upfront === 0;
    this.requires = def.requires || [];
  }

  get dailyCost() {
    let mult = 1;
    for (const s of skills) {
      if (!s.unlocked) continue;
      if (s.bonusType === 'costFactor') {
        mult *= 0.6 + 0.4 * Math.pow(1 - s.bonusBase, s.level);
      }
    }
    if (this.category === 'property' && meta.unlocks.diyer) mult *= 0.5;
    if (this.category === 'consumable' && meta.unlocks.classAction) mult *= 0.5;
    mult = Math.max(GLOBAL_COST_FLOOR, mult);
    return this.baseDailyCost * mult;
  }

  reset() {
    if (this.isMeta) {
      this.owned = this.upfront === 0 || !!meta.metaItems[this.id];
    } else {
      this.owned = this.upfront === 0;
    }
  }
}

/* ============================================================
   INSTANCES
   ============================================================ */
const jobs = JOB_DEFS.map((d) => new Job(d));
const skills = SKILL_DEFS.map((d) => new Skill(d));
const properties = PROPERTY_DEFS.map((d) => new Purchase(d, 'property'));
const foods = FOOD_DEFS.map((d) => new Purchase(d, 'food'));
const exercises = EXERCISE_DEFS.map((d) => new Purchase(d, 'exercise'));
const consumables = CONSUMABLE_DEFS.map((d) => new Purchase(d, 'consumable'));
const services = SERVICE_DEFS.map((d) => new Purchase(d, 'service'));
const items = ITEM_DEFS.map((d) => new Purchase(d, d.meta ? 'metaItem' : 'item'));

const jobsById = Object.fromEntries(jobs.map((j) => [j.id, j]));
const skillsById = Object.fromEntries(skills.map((s) => [s.id, s]));
const purchasesById = {};
for (const p of [...properties, ...foods, ...exercises, ...consumables, ...services, ...items]) {
  purchasesById[p.id] = p;
}

let activeProperty = properties[0];
let activeFood = foods[0];
let activeExerciseIds = new Set();
let activeConsumableIds = new Set();
let activeServiceIds = new Set();

/* ============================================================
   SCOPED BONUS HELPERS
   ============================================================ */
function toArray(v) {
  if (v == null) return [];
  return Array.isArray(v) ? v : [v];
}

function jobMatchesScope(job, scope) {
  if (!scope) return true;
  if (!job) return false;
  if (scope.group) {
    const groups = toArray(scope.group);
    if (groups.includes(job.group)) return true;
  }
  if (scope.tag) {
    const tags = toArray(scope.tag);
    const jobTags = toArray(job.tag);
    if (tags.some((t) => jobTags.includes(t))) return true;
  }
  return false;
}

function skillMatchesJob(skill, job) {
  if (!skill.scope) return true;
  return jobMatchesScope(job, skill.scope);
}

function getJobExpMult(job) {
  let mult = 1;
  for (const s of skills) {
    if (!s.unlocked) continue;
    if (s.bonusType === 'jobExp' && skillMatchesJob(s, job)) {
      mult *= (1 + s.bonus);
    }
  }
  if (meta.unlocks.leadership) mult *= 1.1;
  return mult;
}

function skillMatchesSkillScope(bonusSkill, targetSkill) {
  if (!bonusSkill.scope) return true;
  if (!targetSkill) return false;
  const scope = bonusSkill.scope;
  if (scope.group) {
    if (toArray(scope.group).includes(targetSkill.group)) return true;
  }
  if (scope.tag) {
    const tags = toArray(scope.tag);
    const skillTags = toArray(targetSkill.tag);
    if (tags.some((t) => skillTags.includes(t))) return true;
  }
  return false;
}

function getSkillExpMult(targetSkill) {
  let mult = 1;
  for (const s of skills) {
    if (!s.unlocked) continue;
    if (s.bonusType !== 'skillExp') continue;
    if (!s.scope || skillMatchesSkillScope(s, targetSkill)) {
      mult *= (1 + s.bonus);
    }
  }
  return mult;
}

function getHousingBonusMult() {
  let sum = 0;
  for (const s of skills) {
    if (!s.unlocked) continue;
    if (s.bonusType === 'housingBonus') sum += s.bonus;
  }
  return sum;
}

function getHealthDecayMult() {
  let mult = 1;
  for (const s of skills) {
    if (!s.unlocked) continue;
    if (s.bonusType === 'healthDecay') mult *= (1 - s.bonus);
  }
  return mult;
}

function getTimeBonusMinutes() {
  let bonus = 0;
  for (const s of skills) {
    if (!s.unlocked) continue;
    if (s.bonusType === 'timeBonus') bonus += s.bonus;
  }
  return Math.round(bonus);
}

function getMinutesPerDay() {
  return MINUTES_PER_DAY + getTimeBonusMinutes();
}

function getTickMult() {
  let mult = 1;
  for (const s of skills) {
    if (!s.unlocked) continue;
    if (s.bonusType === 'tickSpeed') mult *= Math.pow(1 - s.bonusBase, s.level);
  }
  return mult;
}

function getAgeReductionYears() {
  let bonus = 0;
  for (const s of skills) {
    if (!s.unlocked) continue;
    if (s.bonusType === 'ageReduction') bonus += s.bonus;
  }
  return bonus;
}

function getPayBonus(job) {
  let mult = 1;
  for (const s of skills) {
    if (!s.unlocked) continue;
    if (s.bonusType === 'pay' && skillMatchesJob(s, job)) {
      mult *= (1 + s.bonus);
    }
  }
  return mult;
}

function getBonus(type) {
  let posSum = 0;
  let negSum = 0;
  const add = (v) => {
    if (v > 0) posSum += v;
    else if (v < 0) negSum += v;
  };

  if (activeProperty) {
    const housingMult = 1 + getHousingBonusMult();
    if (type === 'happiness') {
      const v = activeProperty.happiness;
      add(v > 0 ? v * housingMult : v);
    }
    if (type === 'energy') {
      const v = activeProperty.energy;
      add(v > 0 ? v * housingMult : v);
    }
  }
  if (activeFood) {
    if (type === 'happiness') add(activeFood.happiness);
    if (type === 'energy') add(activeFood.energy);
  }
  for (const k of consumables) {
    if (!activeConsumableIds.has(k.id)) continue;
    if (type === 'happiness') add(k.happiness);
    if (type === 'energy') add(k.energy);
  }
    for (const it of items) {
    if (!it.owned) continue;
    if (type === 'happiness') add(it.happiness);
    if (type === 'energy') add(it.energy);
  }
  if (type === 'energy') {
    add(health * HEALTH_ENERGY_PER_POINT);
    add(activeExerciseBonus('energy'));
  }
  if (type === 'happiness') {
    add(activeExerciseBonus('happiness'));
    if (meta.unlocks.commandPresence) add(0.2);
  }

  let skillMult = 1;
  for (const s of skills) {
    if (!s.unlocked) continue;
    if (s.scope) continue;
    if (s.bonusType === type) skillMult *= (1 + s.bonus);
  }

  const boosted = (1 + posSum) * skillMult;
  return Math.max(0, boosted + negSum);
}

function getInvestingApr() {
  let apr = 0;
  for (const s of skills) {
    if (s.unlocked && s.bonusType === 'investApr') apr += s.bonus;
  }
  return apr;
}

function optimalSleepHours() {
  return Math.max(4, 9 + activeConsumableSleepShift() + itemSleepShift());
}

function sleepMultiplier() {
  const h = alloc.sleep / 60;
  const opt = optimalSleepHours();
  if (h >= opt) return 1.1;
  return Math.max(0, 1.1 - 0.1 * (opt - h));
}

function recreationMultiplier() {
  const h = getRecreationMinutes() / 60;
  if (h <= 3) return Math.max(0, 1.0 - 0.2 * (3 - h));
  return 1.0 + 0.1 * (h - 3);
}

function getEnergyMultiplier() {
  return getBonus('energy') * sleepMultiplier();
}

function getHappinessMultiplier() {
  let mult = getBonus('happiness') * recreationMultiplier();
  if (meta.unlocks.charisma) mult *= 1.15;
  return mult;
}

function xpPerHour(kind, id) {
  const base = EXP_PER_HOUR_BASE * getEnergyMultiplier() * getHappinessMultiplier();

  if (kind === 'job') {
    const job = jobsById[id];
    let mult = base * getJobExpMult(job) * getExpMultiplier(id);
    if (meta.unlocks.leadership) mult *= 1.1; // existing capstone
    return mult;
  }

  const skill = skillsById[id];
  const skillExpMult = getSkillExpMult(skill);
  const researchExpMult = getBonus('researchExp') * itemResearchXpMult();
  const itemSkillMult = itemSkillXpMult();

  let mult = base * skillExpMult * researchExpMult * itemSkillMult * getExpMultiplier(id);

  // College bonus from physics career milestones
  if (skill && skill.group === 'College') {
    if (meta.unlocks.undergrad10) mult *= 1.25;
    if (meta.unlocks.grad10) mult *= 1.25;
  }

  // Nobel Prize unlock
  if (meta.unlocks.nobelPrize) mult *= 1.20;

  return mult;
}

/* ============================================================
   EXERCISE / CONSUMABLE / SERVICE / ITEM HELPERS
   ============================================================ */
function activeExerciseCost() {
  let c = 0;
  for (const ex of exercises) if (activeExerciseIds.has(ex.id)) c += ex.dailyCost;
  return c;
}

function activeExerciseTime() {
  let t = 0;
  for (const ex of exercises) if (activeExerciseIds.has(ex.id)) t += ex.timeCost;
  return t;
}

function activeExerciseGain() {
  let g = 0;
  for (const ex of exercises) if (activeExerciseIds.has(ex.id)) g += ex.healthGain;
  return g;
}

function activeExerciseBonus(type) {
  let s = 0;
  for (const ex of exercises) if (activeExerciseIds.has(ex.id)) s += ex[type] || 0;
  return s;
}

function activeConsumableCost() {
  let c = 0;
  for (const k of consumables) if (activeConsumableIds.has(k.id)) c += k.dailyCost;
  return c;
}

function activeConsumableHealth() {
  let h = 0;
  for (const k of consumables) if (activeConsumableIds.has(k.id)) h += k.healthGain;
  return h;
}

function activeConsumableSleepShift() {
  let s = 0;
  for (const k of consumables) if (activeConsumableIds.has(k.id)) s += k.sleepShift;
  return s;
}

function activeServiceCost() {
  let c = 0;
  for (const sv of services) if (activeServiceIds.has(sv.id)) c += sv.dailyCost;
  return c;
}

function activeServiceChoresReduction() {
  let m = 0;
  for (const sv of services) if (activeServiceIds.has(sv.id)) m += sv.choresReduction;
  return m;
}

function activeServiceFoodReduction() {
  let m = 0;
  for (const sv of services) if (activeServiceIds.has(sv.id)) m += sv.foodReduction;
  return m;
}

function itemChoresReduction() {
  let m = 0;
  for (const it of items) if (it.owned) m += it.choresReduction;
  return m;
}

function itemFoodReduction() {
  let m = 0;
  for (const it of items) if (it.owned) m += it.foodReduction;
  return m;
}

function itemExerciseReduction() {
  let m = 0;
  for (const it of items) if (it.owned) m += it.exerciseReduction;
  return m;
}

function itemSleepShift() {
  let s = 0;
  for (const it of items) if (it.owned) s += it.sleepShift;
  return s;
}

function itemHealthDecayMult() {
  let m = 1;
  for (const it of items) if (it.owned) m *= it.healthDecayMult;
  return m;
}

function itemExerciseHealthMult() {
  let m = 1;
  for (const it of items) if (it.owned) m *= it.exerciseHealthMult;
  return m;
}

function itemSkillXpMult() {
  let m = 1;
  for (const it of items) if (it.owned) m *= it.skillXpMult;
  return m;
}

function itemResearchXpMult() {
  let m = 1;
  for (const it of items) if (it.owned) m *= it.researchXpMult;
  return m;
}

/* ============================================================
   TIME / HEALTH CALCULATIONS
   ============================================================ */
function getLazingMinutes() {
  let lazing = LAZING_BASE;
  for (const s of skills) {
    if (!s.unlocked) continue;
    if (s.bonusType === 'lazingTime') {
      lazing *= Math.pow(1 - s.bonusBase, s.level);
    }
  }
  return Math.max(0, Math.round(lazing));
}

function effectivePropertyTime(prop = activeProperty) {
  if (!prop) return 0;
  return Math.max(0, prop.timeCost - activeServiceChoresReduction() - itemChoresReduction());
}

function effectiveFoodTime(food = activeFood) {
  if (!food) return 0;
  return Math.max(0, food.timeCost - activeServiceFoodReduction() - itemFoodReduction());
}

function effectiveExerciseTime() {
  return Math.max(0, activeExerciseTime() - itemExerciseReduction());
}

function computeMandatoryTime(prop = activeProperty, food = activeFood) {
  let m = effectivePropertyTime(prop) + effectiveFoodTime(food) + effectiveExerciseTime();
  if (meta.unlocks.processAutomation) m *= 0.9;
  return m;
}

function getMandatoryTime() {
  return computeMandatoryTime();
}

function getManualBudget() {
  return getMinutesPerDay() - getLazingMinutes() - getMandatoryTime();
}

function getManualSum() {
  return alloc.sleep + alloc.work + alloc.study;
}

function getRecreationMinutes() {
  return Math.max(0, getManualBudget() - getManualSum());
}

function minutesFor(cat) {
  switch (cat.kind) {
    case 'manual': return alloc[cat.id];
    case 'residual': return getRecreationMinutes();
    case 'mandatory':
      if (cat.id === 'chores') return effectivePropertyTime();
      if (cat.id === 'food') return effectiveFoodTime();
      if (cat.id === 'exercise') return effectiveExerciseTime();
      return 0;
    case 'fixed': return getLazingMinutes();
  }
  return 0;
}

function ageParts() {
  return {
    years: START_AGE + Math.floor(day / DAYS_PER_YEAR),
    days: day % DAYS_PER_YEAR,
  };
}

function healthDecayPerDay(age) {
  let decay = HEALTH_DECAY_BASE * (1 + ((age - 18) ** 2.0) / 60 * HEALTH_DECAY_AGE_FACTOR);
  if (meta.unlocks.healthcare) decay *= 0.5;
  decay *= itemHealthDecayMult();
  decay *= getHealthDecayMult();
  return decay;
}

function effectiveExerciseHealth(rawGain) {
  let gain = rawGain * itemExerciseHealthMult();
  return gain
}

function tradeSchoolReductionMult(job) {
  let mult = 1;
  for (const s of skills) {
    if (!s.unlocked) continue;
    if (s.healthPenaltyReductionBase > 0 && skillMatchesJob(s, job)) {
      mult *= Math.pow(1 - s.healthPenaltyReductionBase, s.level);
    }
  }
  return mult;
}

function getJobHealthPenalty() {
  const job = jobsById[activeJobId];
  if (!job || !job.healthPenalty) return 0;
  return job.healthPenalty * tradeSchoolReductionMult(job);
}

function getHealthBreakdown() {
  const rawExercise = activeExerciseGain();
  const exGain = effectiveExerciseHealth(rawExercise);
  const foodHealth = activeFood ? activeFood.healthGain : 0;
  const consumableHealth = activeConsumableHealth();
  const jobPenalty = getJobHealthPenalty();
  const age = ageParts().years;
  const decay = healthDecayPerDay(age);
  return {
    exercise: exGain,
    food: foodHealth,
    consumables: consumableHealth,
    jobPenalty,
    decay,
    net: exGain + foodHealth + consumableHealth + jobPenalty - decay,
  };
}

/* ============================================================
   FINANCE
   ============================================================ */
function estimateTuitionCost() {
  const skill = skillsById[activeSkillId];
  if (!skill || !skill.unlocked || skill.tuition <= 0) return 0;
  const studyHours = alloc.study / 60;
  if (studyHours <= 0) return 0;
  const mult = giBillActive ? 0.2 : 1;
  return skill.tuition * studyHours * mult;
}

function getFinanceBreakdown() {
  const job = jobsById[activeJobId];
  const workHours = alloc.work / 60;
  const jobIncome = (job && job.unlocked && workHours > 0) ? job.payForHours(workHours) : 0;

  let apr = 0;
  for (const s of skills) {
    if (s.unlocked && s.bonusType === 'investApr') apr += s.bonus;
  }
  const investing = money > 0 ? money * apr / DAYS_PER_YEAR : 0;
  const income = jobIncome + investing;

  const propertyCost = activeProperty ? activeProperty.dailyCost : 0;
  const foodCost = activeFood ? activeFood.dailyCost : 0;
  const exerciseCost = activeExerciseCost();
  const consumableCost = activeConsumableCost();
  const serviceCost = activeServiceCost();
  const tuitionCost = estimateTuitionCost();
  const costs = propertyCost + foodCost + exerciseCost + consumableCost + serviceCost + tuitionCost;

  return {
    job, jobIncome, investing, income,
    propertyCost, foodCost, exerciseCost, consumableCost, serviceCost, tuitionCost,
    costs, net: income - costs,
  };
}

/* ============================================================
   STATE
   ============================================================ */
let alloc = { sleep: 480, work: 480, study: 0 };
let day = 0;
let paused = false;
let step = 60;
let money = START_MONEY;
let health = 0;
let maxHealthThisLife = 0;

let activeJobId = 'burger_flipper';
let activeSkillId = 'elbow_grease';

let activeTab = TABS[0].id;
let jobFilter = 'all';
let skillFilter = 'all';
const collapsedGroups = new Set();

let deathPending = false;

let studyQueue = [];
let autoPromoteActiveCareer = false;
let perLifeUnlocks = new Set();
let militaryDaysThisLife = 0;
let giBillActive = false;

/* DOM refs */
const wipeBtn = document.getElementById('wipeBtn');
const appEl = document.getElementById('app');
const ageEl = document.getElementById('age');
const moneyEl = document.getElementById('money');
const energyEl = document.getElementById('energy');
const happinessEl = document.getElementById('happiness');
const healthValueEl = document.getElementById('healthValue');
const healthDeathEl = document.getElementById('healthDeath');
const healthVitalEl = document.getElementById('healthVital');
const healthBreakdownEl = document.getElementById('healthBreakdown');
const hbExerciseEl = document.getElementById('hbExercise');
const hbFoodEl = document.getElementById('hbFood');
const hbConsumablesEl = document.getElementById('hbConsumables');
const hbJobEl = document.getElementById('hbJob');
const hbDecayEl = document.getElementById('hbDecay');
const hbNetEl = document.getElementById('hbNet');

const focusJobNameEl = document.getElementById('focusJobName');
const focusJobLevelEl = document.getElementById('focusJobLevel');
const focusJobFillEl = document.getElementById('focusJobFill');
const focusSkillNameEl = document.getElementById('focusSkillName');
const focusSkillLevelEl = document.getElementById('focusSkillLevel');
const focusSkillFillEl = document.getElementById('focusSkillFill');

const pauseBtn = document.getElementById('pauseBtn');
const resetBtn = document.getElementById('resetBtn');
const exportBtn = document.getElementById('exportBtn');
const importBtn = document.getElementById('importBtn');
const fileStatusEl = document.getElementById('fileStatus');
const recreationTextEl = document.getElementById('recreationText');
const lazingTextEl = document.getElementById('lazingText');
const chipsEl = document.getElementById('stepChips');
const catsEl = document.getElementById('categories');
const tabsEl = document.getElementById('tabs');
const contentEl = document.getElementById('tabContent');
const barEl = document.getElementById('bar');
const warningBannerEl = document.getElementById('warningBanner');
const warningTextEl = document.getElementById('warningText');
const warningDismissBtn = document.getElementById('warningDismiss');
const deathOverlayEl = document.getElementById('deathOverlay');
const deathAgeEl = document.getElementById('deathAge');
const deathSummaryEl = document.getElementById('deathSummary');
const rebirthBtn = document.getElementById('rebirthBtn');
const toastsEl = document.getElementById('toasts');

const moneyVitalEl = document.getElementById('moneyVital');
const netIncomeEl = document.getElementById('netIncome');
const netToggleEl = document.getElementById('netToggle');
const moneyBreakdownEl = document.getElementById('moneyBreakdown');
const bdJobLabelEl = document.getElementById('bdJobLabel');
const bdJobValueEl = document.getElementById('bdJobValue');
const bdInvestValueEl = document.getElementById('bdInvestValue');
const bdIncomeTotalEl = document.getElementById('bdIncomeTotal');
const bdPropertyLabelEl = document.getElementById('bdPropertyLabel');
const bdPropertyValueEl = document.getElementById('bdPropertyValue');
const bdFoodLabelEl = document.getElementById('bdFoodLabel');
const bdFoodValueEl = document.getElementById('bdFoodValue');
const bdExerciseLabelEl = document.getElementById('bdExerciseLabel');
const bdExerciseValueEl = document.getElementById('bdExerciseValue');
const bdConsumablesLabelEl = document.getElementById('bdConsumablesLabel');
const bdConsumablesValueEl = document.getElementById('bdConsumablesValue');
const bdServicesLabelEl = document.getElementById('bdServicesLabel');
const bdServicesValueEl = document.getElementById('bdServicesValue');
const bdTuitionLabelEl = document.getElementById('bdTuitionLabel');
const bdTuitionValueEl = document.getElementById('bdTuitionValue');
const bdCostTotalEl = document.getElementById('bdCostTotal');
const bdNetTotalEl = document.getElementById('bdNetTotal');

const segs = {};
const rows = {};
const chips = [];
const tabBtns = {};
const panels = {};

const jobUI = { groupsEl: null, footerEl: null, groupBlocks: {}, rows: {}, autoPromoteWrap: null, autoPromoteEl: null };
const skillUI = { groupsEl: null, footerEl: null, groupBlocks: {}, rows: {}, studyPlan: null };
const purchaseUI = { rows: {} };
const achievementUI = { rows: {}, giBillEl: null };

/* ============================================================
   HELPERS
   ============================================================ */
function fmt(minutes) {
  const total = Math.max(0, Math.round(minutes));
  const h = Math.floor(total / 60);
  const mm = total % 60;
  if (h === 0) return `${mm}m`;
  return `${h}h ${String(mm).padStart(2, '0')}m`;
}

function fmtMoney(n) {
  const body = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (n < 0 ? '-$' : '$') + body;
}

function fmtPay(n) {
  if (n >= 100) return '$' + Math.round(n);
  if (n >= 10) return '$' + n.toFixed(1);
  return '$' + n.toFixed(2);
}

function fmtCompact(n) {
  if (!Number.isFinite(n)) return '—';
  const a = Math.abs(n);
  if (a >= 1e6) {
    const v = n / 1e6;
    const d = Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : 2;
    return v.toFixed(d) + 'M';
  }
  if (a >= 1e3) {
    const v = n / 1e3;
    const d = Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : 2;
    return v.toFixed(d) + 'K';
  }
  if (a >= 100) return n.toFixed(0);
  if (a >= 10) return n.toFixed(1);
  return n.toFixed(2);
}

function fmtDelta(n) {
  if (n === 0) return '0';
  return (n > 0 ? '+' : '') + n.toFixed(2);
}

function fmtSignedMoney(n) {
  if (Math.abs(n) < 0.005) return '$0.00';
  return (n > 0 ? '+' : '-') + fmtMoney(Math.abs(n));
}

function fmtSigned(n, digits = 3) {
  if (Math.abs(n) < 0.0005) return '0.000';
  return (n > 0 ? '+' : '') + n.toFixed(digits);
}

function showToast(text, kind) {
  if (!toastsEl) return;
  while (toastsEl.children.length >= 5) toastsEl.firstChild.remove();
  const el = document.createElement('div');
  el.className = 'toast' + (kind ? ' ' + kind : '');
  const span = document.createElement('span');
  span.textContent = text;
  const close = document.createElement('button');
  close.className = 'toast-close';
  close.textContent = '×';
  close.addEventListener('click', () => el.remove());
  el.append(span, close);
  toastsEl.appendChild(el);
  setTimeout(() => {
    el.classList.add('fade-out');
    setTimeout(() => el.remove(), 300);
  }, 6000);
}

/* ============================================================
   DISCOVERY
   ============================================================ */
function syncDiscovery(announce) {
  let count = 0;
  for (const j of jobs) {
    if (j.unlocked && !meta.discovered[j.id]) {
      meta.discovered[j.id] = true;
      count++;
      if (announce) showToast(`${j.secret ? 'Secret job discovered' : 'New job unlocked'}: ${j.name}`);
    }
  }
  for (const s of skills) {
    if (s.unlocked && !meta.discovered[s.id]) {
      meta.discovered[s.id] = true;
      count++;
      if (announce) showToast(`${s.secret ? 'Secret skill discovered' : 'New skill unlocked'}: ${s.name}`);
    }
  }
  return count;
}

/* ============================================================
   JOB LOCKS
   ============================================================ */
function getActiveJobLocks() {
  const j = jobsById[activeJobId];
  return j && j.locks ? j.locks : {};
}

function canEnterJob(job) {
  if (!job.locks) return true;
  const work = job.locks.work || 0;
  const sleep = job.locks.sleep || 0;
  return getLazingMinutes() + getMandatoryTime() + work + sleep <= getMinutesPerDay();
}

function enforceActiveJobLocks() {
  const locks = getActiveJobLocks();
  if (locks.work != null) alloc.work = locks.work;
  if (locks.sleep != null) alloc.sleep = locks.sleep;
  applyMandatoryChange();
}

/* ============================================================
   PURCHASE VISIBILITY
   ============================================================ */
function getActiveJobTags() {
  const j = jobsById[activeJobId];
  return toArray(j && j.tag);
}

function isPurchaseVisible(p) {
  if (p.requiresTag) {
    if (!getActiveJobTags().includes(p.requiresTag)) return false;
  }
  if (p.requiresUnlock) {
    if (!(perLifeUnlocks.has(p.requiresUnlock) || meta.unlocks[p.requiresUnlock])) return false;
  }
  if (p.requires && p.requires.length > 0 && !checkRequires(p.requires)) return false;
  return true;
}

function cheapestVisibleOwnedProperty() {
  let best = null;
  for (const p of properties) {
    if (!p.owned || !isPurchaseVisible(p)) continue;
    if (!best || p.dailyCost < best.dailyCost) best = p;
  }
  return best || properties[0];
}

function cheapestVisibleOwnedFood() {
  let best = null;
  for (const f of foods) {
    if (!f.owned || !isPurchaseVisible(f)) continue;
    if (!best || f.dailyCost < best.dailyCost) best = f;
  }
  return best || foods[0];
}

function validateActivePurchasesForJob() {
  if (activeProperty && !isPurchaseVisible(activeProperty)) {
    activeProperty = cheapestVisibleOwnedProperty();
  }
  if (activeFood && !isPurchaseVisible(activeFood)) {
    activeFood = cheapestVisibleOwnedFood();
  }
  applyMandatoryChange();
}

/* ============================================================
   SAVE SYSTEM
   ============================================================ */
const SAVE_KEY = 'life-sim-save-v1';
const SAVE_VERSION = 4;
let saveTimer = null;

function serialize() {
  return {
    version: SAVE_VERSION,
    day, money, health, maxHealthThisLife,
    alloc: { sleep: alloc.sleep, work: alloc.work, study: alloc.study },
    activeJobId, activeSkillId,
    activePropertyId: activeProperty ? activeProperty.id : null,
    activeFoodId: activeFood ? activeFood.id : null,
    activeExerciseIds: [...activeExerciseIds],
    activeConsumableIds: [...activeConsumableIds],
    activeServiceIds: [...activeServiceIds],
    ownedProperties: properties.filter((p) => p.owned).map((p) => p.id),
    ownedFoods: foods.filter((f) => f.owned).map((f) => f.id),
    ownedItems: items.filter((it) => !it.isMeta && it.owned).map((it) => it.id),
    studyQueue: studyQueue.map((q) => ({ ...q })),
    autoPromoteActiveCareer,
    perLifeUnlocks: [...perLifeUnlocks],
    militaryDaysThisLife,
    giBillActive,
    jobs: jobs.map((j) => ({ id: j.id, level: j.level, xp: j.xp, totalEarned: j.totalEarned })),
    skills: skills.map((s) => ({ id: s.id, level: s.level, xp: s.xp })),
    meta: {
      maxLevels: { ...meta.maxLevels },
      discovered: { ...meta.discovered },
      unlocks: { ...meta.unlocks },
      metaItems: { ...meta.metaItems },
    },
    dead: deathPending,
  };
}

function syncMetaItemOwnership() {
  for (const it of items) {
    if (it.isMeta) it.owned = it.upfront === 0 || !!meta.metaItems[it.id];
  }
}

function deserialize(data) {
  if (!data || typeof data !== 'object') return false;
  try {
    day = Number.isFinite(data.day) ? data.day : 0;
    money = Number.isFinite(data.money) ? data.money : START_MONEY;
    health = Number.isFinite(data.health) ? data.health : 0;
    maxHealthThisLife = Number.isFinite(data.maxHealthThisLife) ? Math.max(data.maxHealthThisLife, health) : health;

    const a = data.alloc || {};
    alloc.sleep = Number.isFinite(a.sleep) ? Math.round(a.sleep) : 480;
    alloc.work = Number.isFinite(a.work) ? Math.round(a.work) : 480;
    alloc.study = Number.isFinite(a.study) ? Math.round(a.study) : 0;

    activeJobId = jobsById[data.activeJobId] ? data.activeJobId : 'burger_flipper';
    activeSkillId = skillsById[data.activeSkillId] ? data.activeSkillId : 'elbow_grease';

    if (Array.isArray(data.jobs)) {
      for (const jd of data.jobs) {
        const j = jobsById[jd.id];
        if (!j) continue;
        j.level = Number.isFinite(jd.level) ? jd.level : 0;
        j.xp = Number.isFinite(jd.xp) ? jd.xp : 0;
        j.totalEarned = Number.isFinite(jd.totalEarned) ? jd.totalEarned : 0;
      }
    }
    if (Array.isArray(data.skills)) {
      for (const sd of data.skills) {
        const s = skillsById[sd.id];
        if (!s) continue;
        s.level = Number.isFinite(sd.level) ? sd.level : 0;
        s.xp = Number.isFinite(sd.xp) ? sd.xp : 0;
      }
    }

    const ownedProp = new Set(Array.isArray(data.ownedProperties) ? data.ownedProperties : []);
    for (const p of properties) p.owned = p.upfront === 0 || ownedProp.has(p.id);
    const ownedFood = new Set(Array.isArray(data.ownedFoods) ? data.ownedFoods : []);
    for (const f of foods) f.owned = f.upfront === 0 || ownedFood.has(f.id);
    const ownedItems = new Set(Array.isArray(data.ownedItems) ? data.ownedItems : []);
    for (const it of items) {
      if (!it.isMeta) it.owned = it.upfront === 0 || ownedItems.has(it.id);
    }

    activeProperty = properties.find((p) => p.id === data.activePropertyId) || properties[0];
    activeFood = foods.find((f) => f.id === data.activeFoodId) || foods[0];

    const validExerciseIds = new Set(exercises.map((e) => e.id));
    activeExerciseIds = new Set((Array.isArray(data.activeExerciseIds) ? data.activeExerciseIds : []).filter((id) => validExerciseIds.has(id)));
    const validConsumableIds = new Set(consumables.map((c) => c.id));
    activeConsumableIds = new Set((Array.isArray(data.activeConsumableIds) ? data.activeConsumableIds : []).filter((id) => validConsumableIds.has(id)));
    const validServiceIds = new Set(services.map((s) => s.id));
    activeServiceIds = new Set((Array.isArray(data.activeServiceIds) ? data.activeServiceIds : []).filter((id) => validServiceIds.has(id)));

    const ml = (data.meta && data.meta.maxLevels) || {};
    meta.maxLevels = {};
    for (const [id, v] of Object.entries(ml)) if (Number.isFinite(v) && v > 0) meta.maxLevels[id] = v;

    const disc = (data.meta && data.meta.discovered) || {};
    meta.discovered = {};
    for (const [id, v] of Object.entries(disc)) if (v) meta.discovered[id] = true;

    const unlocks = (data.meta && data.meta.unlocks) || {};
    meta.unlocks = {};
    for (const [id, v] of Object.entries(unlocks)) if (v) meta.unlocks[id] = true;

    const metaItems = (data.meta && data.meta.metaItems) || {};
    meta.metaItems = {};
    for (const [id, v] of Object.entries(metaItems)) if (v) meta.metaItems[id] = true;
    syncMetaItemOwnership();

    for (const j of jobs) if ((meta.maxLevels[j.id] || 0) > 0) meta.discovered[j.id] = true;
    for (const s of skills) if ((meta.maxLevels[s.id] || 0) > 0) meta.discovered[s.id] = true;
    syncDiscovery(false);

    studyQueue = Array.isArray(data.studyQueue)
      ? data.studyQueue.filter((q) => q && skillsById[q.skillId] && Number.isFinite(q.targetLevel)).map((q) => ({ skillId: q.skillId, targetLevel: q.targetLevel }))
      : [];
    autoPromoteActiveCareer = data.autoPromoteActiveCareer === true;
    perLifeUnlocks = new Set(Array.isArray(data.perLifeUnlocks) ? data.perLifeUnlocks : []);
    militaryDaysThisLife = Number.isFinite(data.militaryDaysThisLife) ? data.militaryDaysThisLife : 0;
    giBillActive = data.giBillActive === true;

    if (!jobsById[activeJobId] || !jobsById[activeJobId].unlocked) {
      const firstJob = jobs.find((j) => j.unlocked);
      activeJobId = firstJob ? firstJob.id : 'burger_flipper';
    }
    if (!skillsById[activeSkillId] || !skillsById[activeSkillId].unlocked) {
      const firstSkill = skills.find((s) => s.unlocked);
      activeSkillId = firstSkill ? firstSkill.id : 'elbow_grease';
    }

    if (studyQueue.length > 0) {
      const firstQ = skillsById[studyQueue[0].skillId];
      if (firstQ && firstQ.unlocked) activeSkillId = firstQ.id;
    }

    enforceActiveJobLocks();
    validateActivePurchasesForJob();

    deathPending = data.dead === true;
    return true;
  } catch (err) {
    console.error('deserialize failed', err);
    return false;
  }
}

function saveNow() {
  clearTimeout(saveTimer);
  saveTimer = null;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(serialize()));
    if (fileStatusEl) fileStatusEl.textContent = `Saved ${new Date().toLocaleTimeString()}`;
  } catch (err) {
    console.error('Save failed', err);
    if (fileStatusEl) fileStatusEl.textContent = 'Save failed';
  }
}

function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(saveNow, 250);
}

function loadLocal() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    return deserialize(JSON.parse(raw));
  } catch (err) {
    console.error('Load failed', err);
    return false;
  }
}

function getTickMs() {
  return TICK_MS * getTickMult();
}

function exportSave() {
  const blob = new Blob([JSON.stringify(serialize(), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'life-sim-save.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function importSave() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'application/json,.json';
  input.style.display = 'none';
  document.body.appendChild(input);
  input.onchange = () => {
    const file = input.files && input.files[0];
    input.remove();
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result));
        if (!deserialize(data)) {
          alert('Invalid save file.');
          return;
        }
        lastTime = performance.now();
        acc = 0;
        paused = false;
        warningBannerEl.hidden = true;
        if (deathPending) handleDeath();
        else deathOverlayEl.hidden = true;
        render();
        saveNow();
      } catch (err) {
        console.error(err);
        alert('Could not parse save file.');
      }
    };
    reader.readAsText(file);
  };
  input.click();
}

/* ============================================================
   UI BUILD
   ============================================================ */
function buildBar() {
  for (const cat of CATEGORIES) {
    const seg = document.createElement('div');
    seg.className = 'seg';
    seg.style.background = cat.color;
    barEl.appendChild(seg);
    segs[cat.id] = seg;
  }
}

function buildSteps() {
  for (const s of STEPS) {
    const b = document.createElement('button');
    b.className = 'chip';
    b.textContent = s.label;
    b.addEventListener('click', () => { step = s.min; render(); });
    chipsEl.appendChild(b);
    chips.push({ min: s.min, el: b });
  }
}

function buildCategories() {
  for (const cat of CATEGORIES) {
    const row = document.createElement('div');
    row.className = 'cat' + (cat.kind !== 'manual' ? ' auto' : '');

    const head = document.createElement('div');
    head.className = 'cat-head';

    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.style.background = cat.color;

    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = cat.name;

    const tagEl = document.createElement('span');
    tagEl.className = 'tag';
    if (cat.kind !== 'manual') tagEl.textContent = cat.kind === 'fixed' ? 'fixed' : 'auto';
    else tagEl.hidden = true;

    head.append(dot, name, tagEl);

    const allocEl = document.createElement('span');
    allocEl.className = 'alloc';
    head.appendChild(allocEl);

    let minusBtn = null;
    let plusBtn = null;
    if (cat.kind === 'manual') {
      const ctrl = document.createElement('div');
      ctrl.className = 'ctrl';
      minusBtn = document.createElement('button');
      minusBtn.className = 'neg';
      minusBtn.textContent = '−';
      minusBtn.addEventListener('click', () => changeAlloc(cat.id, -step));
      plusBtn = document.createElement('button');
      plusBtn.className = 'pos';
      plusBtn.textContent = '+';
      plusBtn.addEventListener('click', () => changeAlloc(cat.id, step));
      ctrl.append(minusBtn, plusBtn);
      head.appendChild(ctrl);
    }

    row.appendChild(head);
    rows[cat.id] = { allocEl, tagEl, minusBtn, plusBtn };
    catsEl.appendChild(row);
  }
}

function makeGroupBlock(groupName, key, itemsList, bodyBuilder) {
  const block = document.createElement('div');
  block.className = 'group';
  if (collapsedGroups.has(key)) block.classList.add('collapsed');

  const headBtn = document.createElement('button');
  headBtn.className = 'group-head';
  headBtn.innerHTML = `<span class="caret">▾</span><span class="group-name"></span><span class="group-count"></span>`;
  headBtn.querySelector('.group-name').textContent = groupName;

  headBtn.addEventListener('click', () => {
    if (collapsedGroups.has(key)) collapsedGroups.delete(key);
    else collapsedGroups.add(key);
    block.classList.toggle('collapsed');
  });

  block.appendChild(headBtn);
  const body = document.createElement('div');
  body.className = 'group-body';
  block.appendChild(body);
  bodyBuilder(body, itemsList, headBtn.querySelector('.group-count'));
  return block;
}

/* ---------- Jobs panel ---------- */
function buildJobsPanel(panel) {
  const intro = document.createElement('div');
  intro.className = 'panel-intro';
  intro.textContent = 'Click an unlocked job name to make it active. Locked jobs you discovered in past lives stay visible, but must be re-earned.';
  panel.appendChild(intro);

  const controls = document.createElement('div');
  controls.className = 'panel-controls';

  const filterLabel = document.createElement('label');
  filterLabel.textContent = 'Show';
  filterLabel.htmlFor = 'jobFilter';
  const select = document.createElement('select');
  select.id = 'jobFilter';
  select.innerHTML = `<option value="all">All discovered</option><option value="current">This life only</option>`;
  select.value = jobFilter;
  select.addEventListener('change', () => { jobFilter = select.value; render(); });
  controls.append(filterLabel, select);

  const autoWrap = document.createElement('label');
  autoWrap.style.display = 'flex';
  autoWrap.style.alignItems = 'center';
  autoWrap.style.gap = '6px';
  autoWrap.style.marginLeft = '8px';
  const autoCb = document.createElement('input');
  autoCb.type = 'checkbox';
  autoCb.checked = autoPromoteActiveCareer;
  autoCb.addEventListener('change', () => {
    autoPromoteActiveCareer = autoCb.checked;
    scheduleSave();
  });
  const autoText = document.createElement('span');
  autoText.textContent = 'Auto-promote';
  autoWrap.append(autoCb, autoText);
  autoWrap.hidden = true;
  controls.appendChild(autoWrap);
  jobUI.autoPromoteWrap = autoWrap;
  jobUI.autoPromoteEl = autoCb;

  panel.appendChild(controls);

  const tableWrap = document.createElement('div');
  tableWrap.className = 'table-wrap';

  const head = document.createElement('div');
  head.className = 'job-row head table-head';
  head.innerHTML = `<div>Job</div><div>Lv</div><div>Pay/h</div><div>Next XP</div><div>XP/h</div><div>XP/day</div><div>Best</div>`;
  tableWrap.appendChild(head);

  const groupsEl = document.createElement('div');
  tableWrap.appendChild(groupsEl);
  panel.appendChild(tableWrap);
  jobUI.groupsEl = groupsEl;

  const groupNames = [];
  for (const j of jobs) if (!groupNames.includes(j.group)) groupNames.push(j.group);

  for (const groupName of groupNames) {
    const groupJobs = jobs.filter((j) => j.group === groupName);
    const key = 'jobs:' + groupName;
    const block = makeGroupBlock(groupName, key, groupJobs, (body, itemsList, countEl) => {
      countEl.textContent = String(itemsList.length);
      for (const job of itemsList) {
        const row = document.createElement('div');
        row.className = 'job-row';
        row.innerHTML = `
          <button class="name-btn"><span class="fill"></span><span class="label"></span></button>
          <div class="cell lv"></div>
          <div class="cell pay"></div>
          <div class="cell xpneed"></div>
          <div class="cell xph"></div>
          <div class="cell xpd"></div>
          <div class="cell best"></div>
        `;
        const btn = row.querySelector('.name-btn');
        const refs = {
          row, item: job, btn,
          fill: row.querySelector('.fill'), labelEl: row.querySelector('.label'),
          lvEl: row.querySelector('.lv'), payEl: row.querySelector('.pay'),
          xpNeedEl: row.querySelector('.xpneed'), xphEl: row.querySelector('.xph'),
          xpdEl: row.querySelector('.xpd'), bestEl: row.querySelector('.best'),
        };
        btn.addEventListener('click', () => {
          if (job.unlocked) {
            if (selectJob(job)) render();
          } else {
            showToast('Locked — requires ' + requirementsText(job.requires), 'locked');
          }
        });
        body.appendChild(row);
        jobUI.rows[job.id] = refs;
      }
    });
    groupsEl.appendChild(block);
    jobUI.groupBlocks[groupName] = { block, body: block.querySelector('.group-body'), countEl: block.querySelector('.group-count'), items: groupJobs };
  }

  const footer = document.createElement('div');
  footer.className = 'next-unlock';
  footer.hidden = true;
  panel.appendChild(footer);
  jobUI.footerEl = footer;
}

/* ---------- Skills panel ---------- */
function buildStudyPlanUI(container) {
  const wrap = document.createElement('div');
  wrap.className = 'study-plan';
  const title = document.createElement('div');
  title.className = 'study-plan-title';
  title.textContent = 'Study Plan';
  wrap.appendChild(title);

  const lockedMsg = document.createElement('div');
  lockedMsg.className = 'study-plan-locked';
  lockedMsg.textContent = 'Unlock via Programming CTO (Lv 10).';
  wrap.appendChild(lockedMsg);

  const active = document.createElement('div');
  active.hidden = true;

  const form = document.createElement('div');
  form.className = 'study-plan-form';
  const sel = document.createElement('select');
  const targetInput = document.createElement('input');
  targetInput.type = 'number';
  targetInput.placeholder = 'Target (-1 = ∞)';
  targetInput.value = '-1';
  const addBtn = document.createElement('button');
  addBtn.textContent = 'Add';
  const clearBtn = document.createElement('button');
  clearBtn.textContent = 'Clear';
  form.append(sel, targetInput, addBtn, clearBtn);
  active.appendChild(form);

  const list = document.createElement('div');
  list.className = 'study-queue-list';
  active.appendChild(list);

  addBtn.addEventListener('click', () => {
    const skill = skillsById[sel.value];
    if (!skill || !skill.unlocked) {
      showToast('Skill is locked.', 'locked');
      return;
    }
    let target = parseInt(targetInput.value, 10);
    if (!Number.isFinite(target)) target = -1;
    studyQueue.push({ skillId: skill.id, targetLevel: target });
    if (studyQueue.length === 1) activeSkillId = skill.id;
    targetInput.value = '-1';
    scheduleSave();
    render();
  });

  clearBtn.addEventListener('click', () => {
    studyQueue = [];
    scheduleSave();
    render();
  });

  wrap.appendChild(active);
  container.appendChild(wrap);
  skillUI.studyPlan = { wrap, lockedMsg, active, sel, targetInput, list, lastOptionsKey: '' };
}

function updateStudyPlanUI() {
  const sp = skillUI.studyPlan;
  if (!sp) return;
  const unlocked = !!meta.unlocks.studyAutomation;
  sp.lockedMsg.hidden = unlocked;
  sp.active.hidden = !unlocked;
  if (!unlocked) return;

  const unlockedSkills = skills.filter((s) => s.unlocked);
  const optionsKey = unlockedSkills.map((s) => s.id).join(',');
  if (sp.lastOptionsKey !== optionsKey) {
    sp.lastOptionsKey = optionsKey;
    const current = sp.sel.value;
    sp.sel.innerHTML = '';
    for (const s of unlockedSkills) {
      const opt = document.createElement('option');
      opt.value = s.id;
      opt.textContent = s.name;
      sp.sel.appendChild(opt);
    }
    if (unlockedSkills.some((s) => s.id === current)) sp.sel.value = current;
  }

  sp.list.innerHTML = '';
  if (studyQueue.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'study-queue-item';
    empty.textContent = 'No plan — studying active skill manually.';
    sp.list.appendChild(empty);
    return;
  }

  studyQueue.forEach((q, idx) => {
    const skill = skillsById[q.skillId];
    const item = document.createElement('div');
    item.className = 'study-queue-item';
    const name = document.createElement('span');
    name.className = 'sq-name';
    name.textContent = skill ? skill.name : q.skillId;
    const target = document.createElement('span');
    target.className = 'sq-target';
    target.textContent = q.targetLevel === -1 ? '→∞' : `→ Lv ${q.targetLevel}`;
    const remove = document.createElement('button');
    remove.textContent = '×';
    remove.addEventListener('click', () => {
      studyQueue.splice(idx, 1);
      if (idx === 0 && studyQueue.length > 0) {
        const next = skillsById[studyQueue[0].skillId];
        if (next && next.unlocked) activeSkillId = next.id;
      }
      scheduleSave();
      render();
    });
    item.append(name, target, remove);
    sp.list.appendChild(item);
  });
}

function buildSkillsPanel(panel) {
  const intro = document.createElement('div');
  intro.className = 'panel-intro';
  intro.textContent = 'Skills grant permanent bonuses whether or not active. Only the active skill gains XP from Study time.';
  panel.appendChild(intro);

  const controls = document.createElement('div');
  controls.className = 'panel-controls';
  const filterLabel = document.createElement('label');
  filterLabel.textContent = 'Show';
  filterLabel.htmlFor = 'skillFilter';
  const select = document.createElement('select');
  select.id = 'skillFilter';
  select.innerHTML = `<option value="all">All discovered</option><option value="current">This life only</option>`;
  select.value = skillFilter;
  select.addEventListener('change', () => { skillFilter = select.value; render(); });
  controls.append(filterLabel, select);
  panel.appendChild(controls);

  buildStudyPlanUI(panel);

  const tableWrap = document.createElement('div');
  tableWrap.className = 'table-wrap';
  const head = document.createElement('div');
  head.className = 'skill-row head table-head';
  head.innerHTML = `<div>Skill</div><div>Lv</div><div>Bonus</div><div>Tuition</div><div>Next XP</div><div>XP/h</div><div>XP/day</div><div>Best</div>`;
  tableWrap.appendChild(head);

  const groupsEl = document.createElement('div');
  tableWrap.appendChild(groupsEl);
  panel.appendChild(tableWrap);
  skillUI.groupsEl = groupsEl;

  const groupNames = [];
  for (const s of skills) if (!groupNames.includes(s.group)) groupNames.push(s.group);

  for (const groupName of groupNames) {
    const groupSkills = skills.filter((s) => s.group === groupName);
    const key = 'skills:' + groupName;
    const block = makeGroupBlock(groupName, key, groupSkills, (body, itemsList, countEl) => {
      countEl.textContent = String(itemsList.length);
      for (const skill of itemsList) {
        const row = document.createElement('div');
        row.className = 'skill-row';
        row.innerHTML = `
          <button class="name-btn"><span class="fill"></span><span class="label"></span></button>
          <div class="cell lv"></div>
          <div class="cell bonus"></div>
          <div class="cell tuition"></div>
          <div class="cell xpneed"></div>
          <div class="cell xph"></div>
          <div class="cell xpd"></div>
          <div class="cell best"></div>
        `;
        const btn = row.querySelector('.name-btn');
        const refs = {
          row, item: skill, btn,
          fill: row.querySelector('.fill'), labelEl: row.querySelector('.label'),
          lvEl: row.querySelector('.lv'), bonusEl: row.querySelector('.bonus'),
          tuitionEl: row.querySelector('.tuition'), xpNeedEl: row.querySelector('.xpneed'),
          xphEl: row.querySelector('.xph'), xpdEl: row.querySelector('.xpd'), bestEl: row.querySelector('.best'),
        };
        btn.addEventListener('click', () => {
          if (skill.unlocked) {
            if (selectSkill(skill)) render();
          } else {
            showToast('Locked — requires ' + requirementsText(skill.requires), 'locked');
          }
        });
        body.appendChild(row);
        skillUI.rows[skill.id] = refs;
      }
    });
    groupsEl.appendChild(block);
    skillUI.groupBlocks[groupName] = { block, body: block.querySelector('.group-body'), countEl: block.querySelector('.group-count'), items: groupSkills };
  }

  const footer = document.createElement('div');
  footer.className = 'next-unlock';
  footer.hidden = true;
  panel.appendChild(footer);
  skillUI.footerEl = footer;
}

/* ---------- Purchase tables ---------- */
function makePurchaseRow(purchase, category) {
  const row = document.createElement('div');
  row.className = 'purchase-row ' + category;

  if (category === 'property') {
    row.innerHTML = `<button class="name-btn"><span class="fill"></span><span class="label"></span></button>
      <div class="cell upfront"></div><div class="cell perday"></div><div class="cell happy"></div><div class="cell energy"></div><div class="cell time"></div>`;
  } else if (category === 'food' || category === 'exercise') {
    row.innerHTML = `<button class="name-btn"><span class="fill"></span><span class="label"></span></button>
      <div class="cell perday"></div><div class="cell health"></div><div class="cell happy"></div><div class="cell energy"></div><div class="cell time"></div>`;
  } else if (category === 'consumable') {
    row.innerHTML = `<button class="name-btn"><span class="fill"></span><span class="label"></span></button>
      <div class="cell perday"></div><div class="cell health"></div><div class="cell happy"></div><div class="cell energy"></div><div class="cell sleep"></div><div class="cell time"></div>`;
  } else if (category === 'service') {
    row.innerHTML = `<button class="name-btn"><span class="fill"></span><span class="label"></span></button>
      <div class="cell perday"></div><div class="cell chores"></div><div class="cell food"></div>`;
  } else {
    row.innerHTML = `<button class="name-btn"><span class="fill"></span><span class="label"></span></button>
      <div class="cell upfront"></div><div class="cell effect"></div>`;
  }

  const btn = row.querySelector('.name-btn');
  const refs = {
    row, item: purchase, category, btn,
    fill: row.querySelector('.fill'), labelEl: row.querySelector('.label'),
    upfrontEl: row.querySelector('.upfront'), perDayEl: row.querySelector('.perday'),
    healthEl: row.querySelector('.health'), happyEl: row.querySelector('.happy'),
    energyEl: row.querySelector('.energy'), sleepEl: row.querySelector('.sleep'),
    timeEl: row.querySelector('.time'), choresEl: row.querySelector('.chores'),
    foodEl: row.querySelector('.food'), effectEl: row.querySelector('.effect'),
  };

  btn.addEventListener('click', () => {
    const multi = category === 'exercise' || category === 'consumable' || category === 'service';
    if (multi) {
      const set = category === 'exercise' ? activeExerciseIds : category === 'consumable' ? activeConsumableIds : activeServiceIds;
      const isOn = set.has(purchase.id);
      if (isOn) {
        set.delete(purchase.id);
      } else {
        if (category === 'exercise' || category === 'consumable') {
          const newMandatory = getMandatoryTime() + purchase.timeCost;
          const locks = getActiveJobLocks();
          const lockedSum = (locks.work || 0) + (locks.sleep || 0);
          if (getLazingMinutes() + newMandatory + lockedSum > getMinutesPerDay()) {
            showToast(`Not enough time in the day for ${purchase.name}`, 'locked');
            return;
          }
        }
        set.add(purchase.id);
      }
      applyMandatoryChange();
      scheduleSave();
      render();
      return;
    }

    if (category === 'item' || category === 'metaItem') {
      if (purchase.owned) return;
      if (money < purchase.upfront) {
        showToast(`Need ${fmtMoney(purchase.upfront)} to buy ${purchase.name}`, 'locked');
        return;
      }
      money -= purchase.upfront;
      purchase.owned = true;
      if (purchase.isMeta) meta.metaItems[purchase.id] = true;
      scheduleSave();
      render();
      return;
    }

    if (category === 'property' || category === 'food') {
      if (!isPurchaseVisible(purchase)) return;
      const isActive = (category === 'property' && purchase === activeProperty) || (category === 'food' && purchase === activeFood);
      if (isActive) return;
      if (!purchase.owned && money < purchase.upfront) {
        showToast(`Need ${fmtMoney(purchase.upfront)} to buy ${purchase.name}`, 'locked');
        return;
      }
      const newProp = category === 'property' ? purchase : activeProperty;
      const newFood = category === 'food' ? purchase : activeFood;
      const newMandatory = computeMandatoryTime(newProp, newFood);
      const locks = getActiveJobLocks();
      const lockedSum = (locks.work || 0) + (locks.sleep || 0);
      if (getLazingMinutes() + newMandatory + lockedSum > getMinutesPerDay()) {
        showToast(`Not enough time in the day for ${purchase.name}`, 'locked');
        return;
      }
      if (selectPurchase(purchase)) render();
    }
  });

  purchaseUI.rows[purchase.id] = refs;
  return row;
}

function buildPurchaseGroup(panel, title, groupKey, category, itemsList) {
  const tableWrap = document.createElement('div');
  tableWrap.className = 'table-wrap';

  const head = document.createElement('div');
  head.className = 'purchase-row head table-head ' + category;
  if (category === 'property') head.innerHTML = `<div>Property</div><div>Upfront</div><div>Per day</div><div>Happiness</div><div>Energy</div><div>Chores</div>`;
  else if (category === 'food') head.innerHTML = `<div>Food</div><div>Per day</div><div>Health</div><div>Happiness</div><div>Energy</div><div>Food time</div>`;
  else if (category === 'exercise') head.innerHTML = `<div>Exercise</div><div>Per day</div><div>Health</div><div>Happiness</div><div>Energy</div><div>Time</div>`;
  else if (category === 'consumable') head.innerHTML = `<div>Consumable</div><div>Per day</div><div>Health</div><div>Happiness</div><div>Energy</div><div>Sleep</div><div>Time</div>`;
  else if (category === 'service') head.innerHTML = `<div>Service</div><div>Per day</div><div>Chores −</div><div>Food −</div>`;
  else head.innerHTML = `<div>Item</div><div>Upfront</div><div>Effect</div>`;

  tableWrap.appendChild(head);
  const groupsEl = document.createElement('div');
  tableWrap.appendChild(groupsEl);
  panel.appendChild(tableWrap);

  const block = makeGroupBlock(title, groupKey, itemsList, (body, list, countEl) => {
    countEl.textContent = String(list.length);
    for (const purchase of list) body.appendChild(makePurchaseRow(purchase, category));
  });
  groupsEl.appendChild(block);
}

function buildHealthPanel(panel) {
  const intro = document.createElement('div');
  intro.className = 'panel-intro';
  intro.textContent = 'Exercise builds Health and reduces death chance. Consumables are daily paid items. Food can help or hurt health. Services reduce mandatory food time.';
  panel.appendChild(intro);
  buildPurchaseGroup(panel, 'Exercise', 'exercise', 'exercise', exercises);
  buildPurchaseGroup(panel, 'Consumables', 'consumable', 'consumable', consumables);
  buildPurchaseGroup(panel, 'Food', 'food', 'food', foods);
  buildPurchaseGroup(panel, 'Services', 'healthServices', 'service', services.filter((s) => s.tab === 'health'));
}

function buildShoppingPanel(panel) {
  const intro = document.createElement('div');
  intro.className = 'panel-intro';
  intro.textContent = 'Properties provide bonuses and daily costs. Services reduce chores/food time. Items are permanent for this life; Legacy Items persist across lives.';
  panel.appendChild(intro);
  buildPurchaseGroup(panel, 'Properties', 'properties', 'property', properties);
  buildPurchaseGroup(panel, 'Services', 'shoppingServices', 'service', services.filter((s) => s.tab === 'shopping'));
  buildPurchaseGroup(panel, 'Items', 'items', 'item', items.filter((it) => !it.isMeta));
  buildPurchaseGroup(panel, 'Legacy Items', 'metaItems', 'metaItem', items.filter((it) => it.isMeta));
}

function buildAchievementsPanel(panel) {
  const intro = document.createElement('div');
  intro.className = 'panel-intro';
  intro.textContent = 'Career capstone unlocks and current-life progress.';
  panel.appendChild(intro);

  const legacyTitle = document.createElement('div');
  legacyTitle.className = 'ach-title';
  legacyTitle.textContent = 'Permanent Legacy';
  panel.appendChild(legacyTitle);
  const legacyList = document.createElement('div');
  legacyList.className = 'ach-list';
  panel.appendChild(legacyList);

  const currentTitle = document.createElement('div');
  currentTitle.className = 'ach-title';
  currentTitle.textContent = 'Current Life';
  panel.appendChild(currentTitle);
  const currentList = document.createElement('div');
  currentList.className = 'ach-list';
  panel.appendChild(currentList);

  for (const def of ACHIEVEMENT_DEFS) {
    const row = document.createElement('div');
    row.className = 'ach-row';
    row.innerHTML = `<div class="ach-head"><span class="ach-name"></span><span class="ach-status"></span></div><div class="ach-desc"></div><div class="ach-req"></div>`;
    const name = row.querySelector('.ach-name');
    const status = row.querySelector('.ach-status');
    const desc = row.querySelector('.ach-desc');
    const req = row.querySelector('.ach-req');
    name.textContent = def.name;
    desc.textContent = def.desc;
    req.textContent = 'Requires: ' + def.req;
    achievementUI.rows[def.id] = { row, status, def };
    if (def.persistent) legacyList.appendChild(row);
    else currentList.appendChild(row);
  }

  const giRow = document.createElement('div');
  giRow.className = 'ach-row';
  giRow.innerHTML = `<div class="ach-head"><span class="ach-name">GI Bill</span><span class="ach-status"></span></div><div class="ach-desc">College tuition −80% for this life.</div><div class="ach-req"></div>`;
  achievementUI.giBillEl = giRow;
  currentList.appendChild(giRow);
}

function buildPlaceholder(panel, tab) {
  panel.innerHTML = `<div class="placeholder"><h2>${tab.label}</h2><p>${tab.blurb || 'Coming soon.'}</p><span class="soon">Coming soon</span></div>`;
}

function buildTabs() {
  for (const t of TABS) {
    const btn = document.createElement('button');
    btn.className = 'tab';
    btn.textContent = t.label;
    btn.setAttribute('role', 'tab');
    btn.addEventListener('click', () => setActiveTab(t.id));
    tabBtns[t.id] = btn;
    tabsEl.appendChild(btn);

    const panel = document.createElement('div');
    panel.className = 'tab-panel';
    panel.dataset.tab = t.id;

    if (t.id === 'jobs') buildJobsPanel(panel);
    else if (t.id === 'research') buildSkillsPanel(panel);
    else if (t.id === 'health') buildHealthPanel(panel);
    else if (t.id === 'shopping') buildShoppingPanel(panel);
    else if (t.id === 'achievements') buildAchievementsPanel(panel);
    else buildPlaceholder(panel, t);

    contentEl.appendChild(panel);
    panels[t.id] = panel;
  }
  setActiveTab(activeTab);
}

function setActiveTab(id) {
  activeTab = id;
  for (const t of TABS) {
    const on = t.id === id;
    tabBtns[t.id].classList.toggle('active', on);
    tabBtns[t.id].setAttribute('aria-selected', on ? 'true' : 'false');
    panels[t.id].hidden = !on;
  }
}

/* ============================================================
   SELECTION
   ============================================================ */
function selectJob(job) {
  if (job.id === activeJobId) return false;
  if (!job.unlocked) return false;
  if (!canEnterJob(job)) {
    showToast('Not enough time in the day for this job’s schedule.', 'locked');
    return false;
  }
  activeJobId = job.id;
  enforceActiveJobLocks();
  validateActivePurchasesForJob();
  scheduleSave();
  return true;
}

function selectSkill(skill) {
  if (skill.id === activeSkillId) return false;
  if (!skill.unlocked) return false;
  if (studyQueue.length > 0) {
    studyQueue = [];
    showToast('Study plan cleared — studying manually.');
  }
  activeSkillId = skill.id;
  scheduleSave();
  return true;
}

function selectPurchase(purchase) {
  if (purchase.category === 'exercise' || purchase.category === 'consumable' || purchase.category === 'service') return false;
  if (purchase.category === 'item' || purchase.category === 'metaItem') return false;
  if (purchase === activeProperty || purchase === activeFood) return false;
  if (!isPurchaseVisible(purchase)) return false;

  if (!purchase.owned) {
    if (money < purchase.upfront) return false;
    money -= purchase.upfront;
    purchase.owned = true;
  }

  if (purchase.category === 'property') activeProperty = purchase;
  else if (purchase.category === 'food') activeFood = purchase;
  else return false;

  applyMandatoryChange();
  scheduleSave();
  return true;
}

function applyMandatoryChange() {
  const mb = getManualBudget();
  let excess = getManualSum() - mb;
  if (excess <= 0) return;
  const locks = getActiveJobLocks();
  const order = ['study'];
  if (locks.work == null) order.push('work');
  if (locks.sleep == null) order.push('sleep');
  for (const id of order) {
    if (excess <= 0) break;
    const cut = Math.min(alloc[id], excess);
    alloc[id] -= cut;
    excess -= cut;
  }
}

function changeAlloc(catId, delta) {
  const cat = CATEGORIES.find((c) => c.id === catId);
  if (!cat || cat.kind !== 'manual') return;
  const locks = getActiveJobLocks();
  if ((catId === 'work' && locks.work != null) || (catId === 'sleep' && locks.sleep != null)) return;

  const cur = alloc[catId];
  let next = cur + delta;
  if (next < 0) next = 0;

  if (delta > 0) {
    const mb = getManualBudget();
    const sum = getManualSum();
    if (sum + delta > mb) next = cur + Math.max(0, mb - sum);
  }
  alloc[catId] = next;
  scheduleSave();
  render();
}

/* ============================================================
   BANKRUPTCY
   ============================================================ */
function showWarning(text) {
  warningTextEl.textContent = text;
  warningBannerEl.hidden = false;
}

function triggerBankruptcy() {
  activeProperty = cheapestVisibleOwnedProperty();
  activeFood = cheapestVisibleOwnedFood();
  activeExerciseIds.clear();
  activeConsumableIds.clear();
  activeServiceIds.clear();

  const locks = getActiveJobLocks();
  const mb = getManualBudget();
  if (locks.sleep != null) alloc.sleep = locks.sleep;
  else alloc.sleep = 480;
  if (locks.work != null) alloc.work = locks.work;
  else alloc.work = Math.max(0, mb - alloc.sleep);
  alloc.study = 0;

  showWarning('Bankrupt! Costs minimized and income maximized!');
}

/* ============================================================
   DEATH / REBIRTH
   ============================================================ */
function handleDeath() {
  rememberLevels();
  const { years, days } = ageParts();
  deathAgeEl.textContent = `Died at ${years}yrs, ${String(days).padStart(3, '0')}days · Peak health ${maxHealthThisLife.toFixed(1)}`;
  deathSummaryEl.innerHTML = '';

  const allEntries = [...jobs.map((j) => ({ name: j.name, level: j.level, id: j.id })), ...skills.map((s) => ({ name: s.name, level: s.level, id: s.id }))];
  const reached = allEntries.filter((e) => e.level > 0);
  if (reached.length === 0) {
    deathSummaryEl.innerHTML = '<div class="row"><span class="name">No levels reached</span><span class="val">Nothing carried forward</span></div>';
  } else {
    for (const e of reached) {
      const mult = getExpMultiplier(e.id);
      const row = document.createElement('div');
      row.className = 'row';
      row.innerHTML = `<span class="name">${e.name}</span><span class="val">Lv ${e.level} → ×${mult.toFixed(1)} XP</span>`;
      deathSummaryEl.appendChild(row);
    }
  }

  deathPending = true;
  paused = true;
  deathOverlayEl.hidden = false;
  saveNow();
}

function rebirth() {
  deathOverlayEl.hidden = true;
  deathPending = false;

  day = 0;
  acc = 0;
  lastTime = performance.now();
  paused = false;
  money = START_MONEY;
  health = 0;
  maxHealthThisLife = 0;

  activeJobId = 'burger_flipper';
  activeSkillId = 'elbow_grease';
  activeExerciseIds.clear();
  activeConsumableIds.clear();
  activeServiceIds.clear();
  studyQueue = [];
  autoPromoteActiveCareer = false;
  perLifeUnlocks = new Set();
  militaryDaysThisLife = 0;
  giBillActive = false;

  alloc.sleep = 480;
  alloc.work = 480;
  alloc.study = 0;

  for (const j of jobs) j.reset();
  for (const s of skills) s.reset();
  for (const p of properties) p.reset();
  for (const f of foods) f.reset();
  for (const it of items) it.reset();
  syncMetaItemOwnership();

  activeProperty = properties[0];
  activeFood = foods[0];
  warningBannerEl.hidden = true;

  syncDiscovery(false);
  enforceActiveJobLocks();
  validateActivePurchasesForJob();
  render();
  saveNow();
}

/* ============================================================
   UNLOCK / CAPSTONE CHECKS
   ============================================================ */
function grantUnlock(unlockDef) {
  if (unlockDef.persistent) {
    if (meta.unlocks[unlockDef.id]) return;
    meta.unlocks[unlockDef.id] = true;
    showToast(`Legacy unlocked: ${unlockDef.name} — ${unlockDef.desc}`);
  } else {
    if (perLifeUnlocks.has(unlockDef.id)) return;
    perLifeUnlocks.add(unlockDef.id);
    showToast(`Unlocked this life: ${unlockDef.name} — ${unlockDef.desc}`);
  }
}

function checkUnlocks() {
  for (const job of jobs) {
    if (job.level >= 10) {
      const unlock = CAPSTONE_UNLOCKS[job.id];
      if (unlock) grantUnlock(unlock);
    }
  }
}

function tryAutoPromote() {
  if (!meta.unlocks.jobAutomation || !autoPromoteActiveCareer) return;
  const current = jobsById[activeJobId];
  if (!current) return;
  const groupJobs = jobs.filter((j) => j.group === current.group);
  const idx = groupJobs.findIndex((j) => j.id === current.id);
  if (idx < 0) return;
  for (let i = idx + 1; i < groupJobs.length; i++) {
    const next = groupJobs[i];
    if (!next.unlocked) continue;
    if (!canEnterJob(next)) continue;
    activeJobId = next.id;
    enforceActiveJobLocks();
    validateActivePurchasesForJob();
    showToast(`Auto-promoted to ${next.name}`);
    break;
  }
}

function advanceStudyQueue() {
  while (studyQueue.length > 0) {
    const q = studyQueue[0];
    const skill = skillsById[q.skillId];
    if (!skill || !skill.unlocked) {
      studyQueue.shift();
      continue;
    }
    if (q.targetLevel > 0 && skill.level >= q.targetLevel) {
      studyQueue.shift();
      continue;
    }
    break;
  }
  if (studyQueue.length > 0) {
    const first = skillsById[studyQueue[0].skillId];
    if (first && first.unlocked) activeSkillId = first.id;
  }
}

/* ============================================================
   PANEL RENDERERS
   ============================================================ */
function isVisibleItem(item, filter) {
  if (item.unlocked) return true;
  if (filter === 'current') return false;
  return !!meta.discovered[item.id];
}

const BONUS_LABELS = {
  jobExp: 'Job XP', skillExp: 'Skill XP', researchExp: 'Research XP',
  pay: 'Pay', happiness: 'Happiness', energy: 'Energy',
  costFactor: 'Costs', lazingTime: 'Lazing Time', investApr: 'APR',
  healthDecay: 'Health Decay',
  housingBonus: 'Housing Bonus',
  timeBonus: 'Minutes/Day',
  tickSpeed: 'Tick Speed',
  ageReduction: 'Age Reduction',
};

function updateJobRow(refs) {
  const item = refs.item;
  const unlocked = item.unlocked;
  const locked = !unlocked;
  const isActive = item.id === activeJobId;
  const best = meta.maxLevels[item.id] || 0;

  refs.row.classList.toggle('locked', locked);
  refs.btn.classList.toggle('active', isActive);
  refs.btn.classList.toggle('locked', locked);
  refs.btn.setAttribute('aria-current', isActive ? 'true' : 'false');
  refs.btn.setAttribute('aria-disabled', locked ? 'true' : 'false');

  if (unlocked) {
    refs.fill.style.width = (item.progress * 100) + '%';
    refs.labelEl.textContent = item.name;
    let title = `${item.xp.toFixed(2)} / ${item.xpNeeded.toFixed(2)} XP (Lv ${item.level})`;
    if (item.locks) title += ` · Locked ${fmt(item.locks.work || 0)} work, ${fmt(item.locks.sleep || 0)} sleep`;
    if (item.healthPenalty) title += ` · Health ${item.healthPenalty.toFixed(2)}/day`;
    refs.btn.title = title;

    refs.lvEl.textContent = item.level;
    refs.payEl.textContent = fmtPay(item.payPerHour);
    refs.xpNeedEl.textContent = fmtCompact(item.xpNeeded);
    const xph = xpPerHour('job', item.id);
    refs.xphEl.textContent = fmtCompact(xph);
    refs.xpdEl.textContent = fmtCompact(xph * (alloc.work / 60));
  } else {
    refs.fill.style.width = (itemProgress(item) * 100) + '%';
    refs.labelEl.innerHTML = '';
    const lock = document.createElement('span');
    lock.className = 'lock-glyph';
    lock.textContent = '🔒';
    const txt = document.createElement('span');
    txt.textContent = item.name;
    refs.labelEl.append(lock, txt);
    refs.btn.title = 'Locked — requires ' + requirementsText(item.requires);
    refs.lvEl.textContent = '—';
    refs.payEl.textContent = '—';
    refs.xpNeedEl.textContent = '—';
    refs.xphEl.textContent = '—';
    refs.xpdEl.textContent = '—';
  }

  refs.bestEl.textContent = best;
  refs.bestEl.title = `Next-life XP multiplier: ×${(1 + 0.1 * best).toFixed(1)}`;
}

function updateSkillRow(refs) {
  const item = refs.item;
  const unlocked = item.unlocked;
  const locked = !unlocked;
  const isActive = item.id === activeSkillId;
  const best = meta.maxLevels[item.id] || 0;

  refs.row.classList.toggle('locked', locked);
  refs.btn.classList.toggle('active', isActive);
  refs.btn.classList.toggle('locked', locked);
  refs.btn.setAttribute('aria-current', isActive ? 'true' : 'false');
  refs.btn.setAttribute('aria-disabled', locked ? 'true' : 'false');

  if (unlocked) {
    refs.fill.style.width = (item.progress * 100) + '%';
    refs.labelEl.textContent = item.name;
    refs.btn.title = `${item.xp.toFixed(2)} / ${item.xpNeeded.toFixed(2)} XP (Lv ${item.level})`;
    refs.lvEl.textContent = item.level;

    const label = BONUS_LABELS[item.bonusType] || item.bonusType;
    const sign = item.isReduction ? '−' : '+';
    const effect = (item.effect * 100).toFixed(1);
    refs.bonusEl.textContent = `${sign}${effect}% ${label}`;
    refs.bonusEl.title = refs.bonusEl.textContent;

    if (item.tuition > 0) {
      const mult = giBillActive ? 0.2 : 1;
      refs.tuitionEl.textContent = fmtMoney(item.tuition * mult) + '/h';
      refs.tuitionEl.title = giBillActive ? `Base $${item.tuition}/h · GI Bill −80%` : `$${item.tuition}/h`;
    } else {
      refs.tuitionEl.textContent = '—';
      refs.tuitionEl.title = '';
    }

    refs.xpNeedEl.textContent = fmtCompact(item.xpNeeded);
    const xph = xpPerHour('skill', item.id);
    refs.xphEl.textContent = fmtCompact(xph);
    refs.xpdEl.textContent = fmtCompact(xph * (alloc.study / 60));
  } else {
    refs.fill.style.width = (itemProgress(item) * 100) + '%';
    refs.labelEl.innerHTML = '';
    const lock = document.createElement('span');
    lock.className = 'lock-glyph';
    lock.textContent = '🔒';
    const txt = document.createElement('span');
    txt.textContent = item.name;
    refs.labelEl.append(lock, txt);
    refs.btn.title = 'Locked — requires ' + requirementsText(item.requires);
    refs.lvEl.textContent = '—';
    refs.bonusEl.textContent = '—';
    refs.bonusEl.title = '';
    refs.tuitionEl.textContent = '—';
    refs.xpNeedEl.textContent = '—';
    refs.xphEl.textContent = '—';
    refs.xpdEl.textContent = '—';
  }

  refs.bestEl.textContent = best;
  refs.bestEl.title = `Next-life XP multiplier: ×${(1 + 0.1 * best).toFixed(1)}`;
}

function updatePurchaseRow(refs) {
  const purchase = refs.item;
  const category = refs.category;
  const visible = isPurchaseVisible(purchase);
  refs.row.hidden = !visible;

  const multi = category === 'exercise' || category === 'consumable' || category === 'service';
  const isActive = multi
    ? (category === 'exercise' ? activeExerciseIds.has(purchase.id) : category === 'consumable' ? activeConsumableIds.has(purchase.id) : activeServiceIds.has(purchase.id))
    : (category === 'property' && purchase === activeProperty) || (category === 'food' && purchase === activeFood);

  const owned = multi ? true : purchase.owned;
  const affordable = multi ? true : money >= purchase.upfront;
  const locked = !owned && !affordable;

  refs.row.classList.toggle('locked', locked);
  refs.btn.classList.toggle('active', isActive);
  refs.btn.classList.toggle('owned', owned && !isActive);
  refs.btn.classList.toggle('buyable', !owned && affordable);
  refs.btn.classList.toggle('locked', locked);
  refs.btn.setAttribute('aria-current', isActive ? 'true' : 'false');
  refs.btn.setAttribute('aria-disabled', locked ? 'true' : 'false');

  if (multi) {
    refs.fill.style.width = isActive ? '100%' : '0%';
    refs.labelEl.textContent = purchase.name;
  } else if (owned) {
    refs.fill.style.width = '100%';
    refs.labelEl.textContent = purchase.name;
  } else {
    refs.fill.style.width = '0%';
    refs.labelEl.innerHTML = '';
    if (locked) {
      const lock = document.createElement('span');
      lock.className = 'lock-glyph';
      lock.textContent = '🔒';
      refs.labelEl.append(lock);
    }
    const txt = document.createElement('span');
    txt.textContent = purchase.name;
    refs.labelEl.append(txt);
  }

  if (isActive) refs.btn.title = `${purchase.name} (active — click to remove)`;
  else if (multi) refs.btn.title = `Click to add ${purchase.name}`;
  else if (owned) refs.btn.title = `Click to select ${purchase.name}`;
  else if (affordable) refs.btn.title = `Buy ${purchase.name} for ${fmtMoney(purchase.upfront)}`;
  else refs.btn.title = `Locked — need ${fmtMoney(purchase.upfront)}`;

  if (refs.upfrontEl) refs.upfrontEl.textContent = purchase.upfront > 0 ? fmtMoney(purchase.upfront) : '—';
  if (refs.perDayEl) refs.perDayEl.textContent = fmtMoney(purchase.dailyCost) + '/day';

  if (refs.healthEl) {
    const h = purchase.healthGain;
    refs.healthEl.textContent = Math.abs(h) < 1e-9 ? '—' : (h > 0 ? '+' : '') + h.toFixed(2);
    refs.healthEl.className = 'cell health ' + (h > 0.0001 ? 'pos' : h < -0.0001 ? 'neg' : '');
  }
  if (refs.happyEl) {
    refs.happyEl.textContent = fmtDelta(purchase.happiness);
    refs.happyEl.className = 'cell happy ' + (purchase.happiness > 0 ? 'pos' : purchase.happiness < 0 ? 'neg' : '');
  }
  if (refs.energyEl) {
    refs.energyEl.textContent = fmtDelta(purchase.energy);
    refs.energyEl.className = 'cell energy ' + (purchase.energy > 0 ? 'pos' : purchase.energy < 0 ? 'neg' : '');
  }
  if (refs.timeEl) refs.timeEl.textContent = purchase.timeCost > 0 ? '+' + fmt(purchase.timeCost) : '—';
  if (refs.sleepEl) {
    const s = purchase.sleepShift;
    if (Math.abs(s) < 1e-9) {
      refs.sleepEl.textContent = '—';
      refs.sleepEl.className = 'cell sleep';
    } else {
      refs.sleepEl.textContent = (s > 0 ? '+' : '') + s + 'h';
      refs.sleepEl.className = 'cell sleep ' + (s < 0 ? 'pos' : 'neg');
    }
  }
  if (refs.choresEl) {
    refs.choresEl.textContent = purchase.choresReduction > 0 ? '−' + fmt(purchase.choresReduction) : '—';
    refs.choresEl.className = 'cell chores ' + (purchase.choresReduction > 0 ? 'pos' : '');
  }
  if (refs.foodEl) {
    refs.foodEl.textContent = purchase.foodReduction > 0 ? '−' + fmt(purchase.foodReduction) : '—';
    refs.foodEl.className = 'cell food ' + (purchase.foodReduction > 0 ? 'pos' : '');
  }
  if (refs.effectEl) refs.effectEl.textContent = purchase.effectText || '';
}

function renderUnlockFooter(footerEl, labelText, itemsList) {
  if (!footerEl) return;
  let best = null;
  let hasSecret = false;
  for (const item of itemsList) {
    if (item.unlocked) continue;
    if (meta.discovered[item.id]) continue;
    if (item.secret) {
      hasSecret = true;
      continue;
    }
    const p = itemProgress(item);
    if (!best || p > best.p) best = { item, p };
  }
  if (!best && !hasSecret) {
    footerEl.hidden = true;
    footerEl.innerHTML = '';
    return;
  }
  footerEl.hidden = false;
  let html = `<div class="next-label">${labelText}</div>`;
  if (best) {
    const pct = Math.round(best.p * 100);
    html += `<div class="next-row"><span class="next-name">🔒 ${best.item.name}</span><span class="next-req">${requirementsText(best.item.requires)}</span><span class="next-pct">${pct}%</span></div><div class="next-bar"><div class="next-fill" style="width:${pct}%"></div></div>`;
  }
  if (hasSecret) html += `<div class="next-row next-secret"><span class="next-name">🔒 ???</span><span class="next-req">Something remains hidden…</span></div>`;
  footerEl.innerHTML = html;
}

function renderJobPanel() {
  if (!jobUI.groupsEl) return;

  for (const block of Object.values(jobUI.groupBlocks)) {
    let visibleCount = 0;
    for (const item of block.items) {
      const refs = jobUI.rows[item.id];
      const visible = isVisibleItem(item, jobFilter);
      if (visible) {
        visibleCount++;
        updateJobRow(refs);
      }
      refs.row.hidden = !visible;
    }
    block.block.hidden = visibleCount === 0;
    block.countEl.textContent = visibleCount ? String(visibleCount) : '';
  }

  if (jobUI.autoPromoteWrap) {
    const unlocked = !!meta.unlocks.jobAutomation;
    jobUI.autoPromoteWrap.hidden = !unlocked;
    if (jobUI.autoPromoteEl) jobUI.autoPromoteEl.checked = autoPromoteActiveCareer;
  }

  renderUnlockFooter(jobUI.footerEl, 'NEXT JOB UNLOCK', jobs);
}

function renderSkillPanel() {
  if (!skillUI.groupsEl) return;
  for (const block of Object.values(skillUI.groupBlocks)) {
    let visibleCount = 0;
    for (const item of block.items) {
      const refs = skillUI.rows[item.id];
      const visible = isVisibleItem(item, skillFilter);
      if (visible) {
        visibleCount++;
        updateSkillRow(refs);
      }
      refs.row.hidden = !visible;
    }
    block.block.hidden = visibleCount === 0;
    block.countEl.textContent = visibleCount ? String(visibleCount) : '';
  }
  updateStudyPlanUI();
  renderUnlockFooter(skillUI.footerEl, 'NEXT SKILL UNLOCK', skills);
}

function renderPurchasePanels() {
  for (const refs of Object.values(purchaseUI.rows)) updatePurchaseRow(refs);
}

function updateAchievementsUI() {
  for (const [id, ref] of Object.entries(achievementUI.rows)) {
    const def = ref.def;
    const unlocked = def.persistent ? !!meta.unlocks[id] : perLifeUnlocks.has(id);
    ref.row.classList.toggle('unlocked', unlocked);
    ref.row.classList.toggle('locked', !unlocked);
    ref.status.textContent = unlocked ? 'Unlocked' : 'Locked';
  }
  if (achievementUI.giBillEl) {
    const gi = achievementUI.giBillEl;
    const status = gi.querySelector('.ach-status');
    const req = gi.querySelector('.ach-req');
    const unlocked = giBillActive;
    gi.classList.toggle('unlocked', unlocked);
    gi.classList.toggle('locked', !unlocked);
    status.textContent = unlocked ? 'Unlocked' : 'Locked';
    req.textContent = `Requires: 3 years military service this life (${Math.min(militaryDaysThisLife, GI_BILL_DAYS)} / ${GI_BILL_DAYS} days)`;
  }
}

/* ============================================================
   FINANCE / HEALTH UI
   ============================================================ */
function updateFinanceUI() {
  const b = getFinanceBreakdown();
  netIncomeEl.textContent = fmtSignedMoney(b.net);
  netIncomeEl.classList.toggle('pos', b.net > 0.004);
  netIncomeEl.classList.toggle('neg', b.net < -0.004);
  moneyVitalEl.title = `Net/day: ${fmtSignedMoney(b.net)} — click for breakdown`;

  if (moneyBreakdownEl.hidden) return;

  bdJobLabelEl.textContent = b.job ? `${b.job.name} (${fmt(alloc.work)})` : 'Job';
  bdJobValueEl.textContent = fmtSignedMoney(b.jobIncome);
  bdJobValueEl.className = 'bd-value ' + (b.jobIncome > 0.004 ? 'pos' : '');

  bdInvestValueEl.textContent = fmtSignedMoney(b.investing);
  bdInvestValueEl.className = 'bd-value ' + (b.investing > 0.004 ? 'pos' : '');

  bdIncomeTotalEl.textContent = fmtSignedMoney(b.income);
  bdIncomeTotalEl.className = 'bd-value ' + (b.income > 0.004 ? 'pos' : '');

  bdPropertyLabelEl.textContent = activeProperty ? activeProperty.name : 'Property';
  bdPropertyValueEl.textContent = fmtSignedMoney(-b.propertyCost);
  bdPropertyValueEl.className = 'bd-value ' + (b.propertyCost > 0.004 ? 'neg' : '');

  bdFoodLabelEl.textContent = activeFood ? activeFood.name : 'Food';
  bdFoodValueEl.textContent = fmtSignedMoney(-b.foodCost);
  bdFoodValueEl.className = 'bd-value ' + (b.foodCost > 0.004 ? 'neg' : '');

  bdExerciseValueEl.textContent = fmtSignedMoney(-b.exerciseCost);
  bdExerciseValueEl.className = 'bd-value ' + (b.exerciseCost > 0.004 ? 'neg' : '');

  bdConsumablesValueEl.textContent = fmtSignedMoney(-b.consumableCost);
  bdConsumablesValueEl.className = 'bd-value ' + (b.consumableCost > 0.004 ? 'neg' : '');

  bdServicesValueEl.textContent = fmtSignedMoney(-b.serviceCost);
  bdServicesValueEl.className = 'bd-value ' + (b.serviceCost > 0.004 ? 'neg' : '');

  bdTuitionValueEl.textContent = fmtSignedMoney(-b.tuitionCost);
  bdTuitionValueEl.className = 'bd-value ' + (b.tuitionCost > 0.004 ? 'neg' : '');

  bdCostTotalEl.textContent = fmtSignedMoney(-b.costs);
  bdCostTotalEl.className = 'bd-value ' + (b.costs > 0.004 ? 'neg' : '');

  bdNetTotalEl.textContent = fmtSignedMoney(b.net);
  bdNetTotalEl.className = 'bd-value ' + (b.net > 0.004 ? 'pos' : b.net < -0.004 ? 'neg' : '');
}

function updateHealthBreakdownUI() {
  if (healthBreakdownEl.hidden) return;
  const b = getHealthBreakdown();
  hbExerciseEl.textContent = fmtSigned(b.exercise);
  hbExerciseEl.className = 'bd-value ' + (b.exercise > 0.0005 ? 'pos' : b.exercise < -0.0005 ? 'neg' : '');
  hbFoodEl.textContent = fmtSigned(b.food);
  hbFoodEl.className = 'bd-value ' + (b.food > 0.0005 ? 'pos' : b.food < -0.0005 ? 'neg' : '');
  hbConsumablesEl.textContent = fmtSigned(b.consumables);
  hbConsumablesEl.className = 'bd-value ' + (b.consumables > 0.0005 ? 'pos' : b.consumables < -0.0005 ? 'neg' : '');
  hbJobEl.textContent = fmtSigned(b.jobPenalty);
  hbJobEl.className = 'bd-value ' + (b.jobPenalty < -0.0005 ? 'neg' : '');
  hbDecayEl.textContent = fmtSigned(-b.decay);
  hbDecayEl.className = 'bd-value neg';
  hbNetEl.textContent = fmtSigned(b.net);
  hbNetEl.className = 'bd-value ' + (b.net > 0.0005 ? 'pos' : b.net < -0.0005 ? 'neg' : '');
}

/* ============================================================
   RENDER
   ============================================================ */
function render() {
  const { years, days } = ageParts();
  ageEl.textContent = `${String(years).padStart(2, '0')}yrs, ${String(days).padStart(3, '0')}days`;

  moneyEl.textContent = fmtMoney(money);
  moneyEl.classList.toggle('negative', money < 0);
  updateFinanceUI();
  updateHealthBreakdownUI();

  const energy = getEnergyMultiplier();
  const happiness = getHappinessMultiplier();
  energyEl.textContent = '×' + energy.toFixed(2);
  energyEl.classList.toggle('low', energy < 1);
  energyEl.classList.toggle('high', energy > 1);
  happinessEl.textContent = '×' + happiness.toFixed(2);
  happinessEl.classList.toggle('low', happiness < 1);
  happinessEl.classList.toggle('high', happiness > 1);

  healthValueEl.textContent = health.toFixed(1);
  const dailyChance = dailyDeathChance(years);
  const annualPct = (1 - Math.pow(1 - dailyChance, DAYS_PER_YEAR)) * 100;
  const baselinePct = annualDeathRate(getEffectiveAgeForDeath(years)) * 100;
  healthDeathEl.textContent = `Death ${annualPct.toFixed(1)}%/yr`;
  healthDeathEl.title = `Annual death chance: ${annualPct.toFixed(3)}% (health multiplier ×${deathMultiplier().toFixed(2)})`;
  healthDeathEl.classList.toggle('low', annualPct > baselinePct);
  healthDeathEl.classList.toggle('high', annualPct < baselinePct);

  const footEl = document.querySelector('.sidebar-foot');
  if (footEl) footEl.textContent = `1 day ≈ ${Math.round(getTickMs())} ms · Space to pause/resume`;

  const activeJob = jobsById[activeJobId];
  const activeSkill = skillsById[activeSkillId];
  focusJobNameEl.textContent = activeJob.name;
  focusJobLevelEl.textContent = `Lv ${activeJob.level}`;
  focusJobFillEl.style.width = (activeJob.progress * 100) + '%';
  focusSkillNameEl.textContent = activeSkill.name;
  focusSkillLevelEl.textContent = `Lv ${activeSkill.level}`;
  focusSkillFillEl.style.width = (activeSkill.progress * 100) + '%';

  recreationTextEl.textContent = fmt(getRecreationMinutes());
  lazingTextEl.textContent = fmt(getLazingMinutes());

  const manualSum = getManualSum();
  const mb = getManualBudget();
  const locks = getActiveJobLocks();

  for (const cat of CATEGORIES) {
    const m = minutesFor(cat);
    segs[cat.id].style.width = (m / getMinutesPerDay() * 100) + '%';
    const r = rows[cat.id];
    r.allocEl.textContent = fmt(m);

    if (cat.kind === 'manual') {
      const locked = (cat.id === 'sleep' && locks.sleep != null) || (cat.id === 'work' && locks.work != null);
      r.tagEl.hidden = !locked;
      if (locked) r.tagEl.textContent = 'locked';
      r.minusBtn.disabled = locked || alloc[cat.id] === 0;
      r.plusBtn.disabled = locked || manualSum >= mb;
    }
  }

  for (const c of chips) c.el.classList.toggle('active', c.min === step);

  renderJobPanel();
  renderSkillPanel();
  renderPurchasePanels();
  updateAchievementsUI();

  pauseBtn.textContent = paused ? 'Resume' : 'Pause';
  appEl.classList.toggle('paused', paused);
}

/* ============================================================
   GAME LOOP / SIMULATION
   ============================================================ */
let lastTime = performance.now();
let acc = 0;

function loop(now) {
  const dt = Math.min(now - lastTime, 1000);
  lastTime = now;

  let dirty = false;
  const tick = getTickMs();

  if (!paused && !deathPending) {
    acc += dt;
    while (acc >= tick) {
      acc -= tick;
      stepDay();
      dirty = true;
      if (deathPending) break;
    }
  }

  if (dirty) render();
  requestAnimationFrame(loop);
}

function stepDay() {
  day += 1;

  // Study queue selection
  if (studyQueue.length > 0) {
    const first = skillsById[studyQueue[0].skillId];
    if (first && first.unlocked) activeSkillId = first.id;
  }

  // Work XP + income
  const job = jobsById[activeJobId];
  const workHours = alloc.work / 60;
  if (job && job.unlocked && workHours > 0) {
    const earned = job.payForHours(workHours);
    money += earned;
    job.totalEarned += earned;
    job.gainXp(workHours * xpPerHour('job', job.id));
  }

  // Study XP
  const skill = skillsById[activeSkillId];
  const studyHours = alloc.study / 60;
  if (skill && skill.unlocked && studyHours > 0) {
    skill.gainXp(studyHours * xpPerHour('skill', skill.id));
  }

  advanceStudyQueue();

  // Discovery
  if (syncDiscovery(true) > 0) scheduleSave();

  // Capstones / per-life unlocks
  checkUnlocks();

  // Job auto-promote
  tryAutoPromote();

  // Military service / GI Bill
  if (getActiveJobTags().includes('military')) {
    militaryDaysThisLife += 1;
    if (!giBillActive && militaryDaysThisLife >= GI_BILL_DAYS) {
      giBillActive = true;
      showToast('GI Bill unlocked: college tuition −80% for this life.');
    }
  }

  // Predictive bankruptcy
  const fb = getFinanceBreakdown();
  if (money - fb.costs < 0) triggerBankruptcy();

  // Deduct costs
  if (activeProperty) money -= activeProperty.dailyCost;
  if (activeFood) money -= activeFood.dailyCost;
  money -= activeExerciseCost();
  money -= activeConsumableCost();
  money -= activeServiceCost();
  money -= estimateTuitionCost();

  // Investing
  if (money > 0) {
    const apr = getInvestingApr();
    if (apr > 0) money += money * apr / DAYS_PER_YEAR;
  }

  // Health
  const hb = getHealthBreakdown();
  health = Math.max(HEALTH_FLOOR, health + hb.net);
  if (health > maxHealthThisLife) maxHealthThisLife = health;

  // Death
  const { years } = ageParts();
  if (Math.random() < dailyDeathChance(years)) {
    handleDeath();
    return;
  }

  if (day % DAYS_PER_YEAR === 0) saveNow();
}

/* ============================================================
   INIT / CONTROLS
   ============================================================ */
function resetGame(persist = true) {
  day = 0;
  acc = 0;
  lastTime = performance.now();
  paused = false;
  money = START_MONEY;
  health = 0;
  maxHealthThisLife = 0;
  deathPending = false;
  deathOverlayEl.hidden = true;

  activeJobId = 'burger_flipper';
  activeSkillId = 'elbow_grease';
  activeExerciseIds.clear();
  activeConsumableIds.clear();
  activeServiceIds.clear();
  studyQueue = [];
  autoPromoteActiveCareer = true;
  perLifeUnlocks = new Set();
  militaryDaysThisLife = 0;
  giBillActive = false;

  alloc.sleep = 480;
  alloc.work = 480;
  alloc.study = 0;

  for (const j of jobs) j.reset();
  for (const s of skills) s.reset();
  for (const p of properties) p.reset();
  for (const f of foods) f.reset();
  for (const it of items) it.reset();
  syncMetaItemOwnership();

  activeProperty = properties[0];
  activeFood = foods[0];
  warningBannerEl.hidden = true;

  syncDiscovery(false);
  enforceActiveJobLocks();
  validateActivePurchasesForJob();
  render();
  if (persist) saveNow();
}

function hardResetGame() {
  if (!confirm('Hard reset? This permanently erases all progress, including time-loop bonuses, discoveries, and legacy unlocks.')) return;
  meta.maxLevels = {};
  meta.discovered = {};
  meta.unlocks = {};
  meta.metaItems = {};
  try { localStorage.removeItem(SAVE_KEY); } catch (err) { console.error('Failed to clear save', err); }
  resetGame(false);
  if (fileStatusEl) fileStatusEl.textContent = 'Save wiped';
}

function togglePause() {
  if (deathPending) return;
  paused = !paused;
  render();
}

pauseBtn.addEventListener('click', togglePause);
resetBtn.addEventListener('click', () => resetGame());
wipeBtn.addEventListener('click', hardResetGame);
rebirthBtn.addEventListener('click', rebirth);
exportBtn.addEventListener('click', exportSave);
importBtn.addEventListener('click', importSave);

moneyVitalEl.addEventListener('click', () => {
  const willOpen = moneyBreakdownEl.hidden;
  moneyBreakdownEl.hidden = !willOpen;
  netToggleEl.textContent = willOpen ? '▾' : '▸';
  if (willOpen) updateFinanceUI();
});

healthVitalEl.addEventListener('click', () => {
  const willOpen = healthBreakdownEl.hidden;
  healthBreakdownEl.hidden = !willOpen;
  if (willOpen) updateHealthBreakdownUI();
});

warningDismissBtn.addEventListener('click', () => { warningBannerEl.hidden = true; });

document.addEventListener('keydown', (e) => {
  if (e.code !== 'Space') return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const t = e.target;
  if (t && (t.tagName === 'BUTTON' || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
  e.preventDefault();
  togglePause();
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') saveNow();
});
window.addEventListener('pagehide', saveNow);
window.addEventListener('beforeunload', saveNow);

/* --- boot --- */
buildBar();
buildSteps();
buildCategories();
buildTabs();

if (!loadLocal()) {
  resetGame();
} else {
  lastTime = performance.now();
  acc = 0;
  render();
  if (deathPending) handleDeath();
}

requestAnimationFrame(loop);