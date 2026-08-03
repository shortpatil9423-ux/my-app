// Mock GP-wise collection summaries for District / Taluka officer dashboards

export interface GPSummary {
  id: string;
  name: string;
  taluka: string;
  district: string;
  totalProperties: number;
  totalDemand: number;
  totalCollected: number;
  pendingAmount: number;
  recoveryPercent: number;
  activeEmployees: number;
  pendingApprovals: number;
  lastCollectionDate: string;
}

// ── जळगाव जिल्हा — जामनेर तालुका GPs ─────────────────────────────────────
export const JALGAON_JAMNER_GPS: GPSummary[] = [
  {
    id: 'gp-pah',
    name: 'पाहलगाव',
    taluka: 'जामनेर',
    district: 'जळगाव',
    totalProperties: 412,
    totalDemand: 824000,
    totalCollected: 346080,
    pendingAmount: 477920,
    recoveryPercent: 42,
    activeEmployees: 2,
    pendingApprovals: 2,
    lastCollectionDate: '2025-01-16',
  },
  {
    id: 'gp-vah',
    name: 'वाहेगाव',
    taluka: 'जामनेर',
    district: 'जळगाव',
    totalProperties: 287,
    totalDemand: 574000,
    totalCollected: 344400,
    pendingAmount: 229600,
    recoveryPercent: 60,
    activeEmployees: 1,
    pendingApprovals: 0,
    lastCollectionDate: '2025-01-14',
  },
  {
    id: 'gp-sav',
    name: 'सावखेडा',
    taluka: 'जामनेर',
    district: 'जळगाव',
    totalProperties: 198,
    totalDemand: 396000,
    totalCollected: 277200,
    pendingAmount: 118800,
    recoveryPercent: 70,
    activeEmployees: 1,
    pendingApprovals: 1,
    lastCollectionDate: '2025-01-15',
  },
  {
    id: 'gp-bor',
    name: 'बोरखेडा',
    taluka: 'जामनेर',
    district: 'जळगाव',
    totalProperties: 154,
    totalDemand: 308000,
    totalCollected: 92400,
    pendingAmount: 215600,
    recoveryPercent: 30,
    activeEmployees: 1,
    pendingApprovals: 3,
    lastCollectionDate: '2025-01-10',
  },
  {
    id: 'gp-dha',
    name: 'धानोरा',
    taluka: 'जामनेर',
    district: 'जळगाव',
    totalProperties: 321,
    totalDemand: 642000,
    totalCollected: 513600,
    pendingAmount: 128400,
    recoveryPercent: 80,
    activeEmployees: 2,
    pendingApprovals: 0,
    lastCollectionDate: '2025-01-16',
  },
];

// ── जळगाव जिल्हा — जळगाव तालुका GPs ─────────────────────────────────────
export const JALGAON_JALGAON_GPS: GPSummary[] = [
  {
    id: 'gp-nag',
    name: 'नागझरी',
    taluka: 'जळगाव',
    district: 'जळगाव',
    totalProperties: 503,
    totalDemand: 1006000,
    totalCollected: 703000,
    pendingAmount: 303000,
    recoveryPercent: 70,
    activeEmployees: 3,
    pendingApprovals: 1,
    lastCollectionDate: '2025-01-16',
  },
  {
    id: 'gp-meh',
    name: 'मेहुणबारे',
    taluka: 'जळगाव',
    district: 'जळगाव',
    totalProperties: 267,
    totalDemand: 534000,
    totalCollected: 240300,
    pendingAmount: 293700,
    recoveryPercent: 45,
    activeEmployees: 1,
    pendingApprovals: 4,
    lastCollectionDate: '2025-01-12',
  },
];

// ── जळगाव जिल्हा — भुसावळ तालुका GPs ────────────────────────────────────
export const JALGAON_BHUSAWAL_GPS: GPSummary[] = [
  {
    id: 'gp-bhu',
    name: 'भुसावळ ग्रा.',
    taluka: 'भुसावळ',
    district: 'जळगाव',
    totalProperties: 612,
    totalDemand: 1224000,
    totalCollected: 979200,
    pendingAmount: 244800,
    recoveryPercent: 80,
    activeEmployees: 3,
    pendingApprovals: 0,
    lastCollectionDate: '2025-01-16',
  },
  {
    id: 'gp-don',
    name: 'दोंडाईचा',
    taluka: 'भुसावळ',
    district: 'जळगाव',
    totalProperties: 389,
    totalDemand: 778000,
    totalCollected: 311200,
    pendingAmount: 466800,
    recoveryPercent: 40,
    activeEmployees: 2,
    pendingApprovals: 5,
    lastCollectionDate: '2025-01-08',
  },
];

// ── Taluka-level summaries for district dashboard ─────────────────────────
export interface TalukaSummary {
  id: string;
  name: string;
  district: string;
  totalGPs: number;
  totalProperties: number;
  totalDemand: number;
  totalCollected: number;
  pendingAmount: number;
  recoveryPercent: number;
  pendingApprovals: number;
}

export const JALGAON_TALUKAS: TalukaSummary[] = [
  { id: 'tal-aml', name: 'अमळनेर',     district: 'जळगाव', totalGPs: 119, totalProperties: 35700, totalDemand: 71400000,  totalCollected: 42840000, pendingAmount: 28560000, recoveryPercent: 60, pendingApprovals: 8 },
  { id: 'tal-bha', name: 'भडगाव',      district: 'जळगाव', totalGPs: 49,  totalProperties: 14700, totalDemand: 29400000,  totalCollected: 20580000, pendingAmount: 8820000,  recoveryPercent: 70, pendingApprovals: 4 },
  { id: 'tal-bhu', name: 'भुसावळ',     district: 'जळगाव', totalGPs: 39,  totalProperties: 11700, totalDemand: 23400000,  totalCollected: 18720000, pendingAmount: 4680000,  recoveryPercent: 80, pendingApprovals: 3 },
  { id: 'tal-bod', name: 'बोदवड',      district: 'जळगाव', totalGPs: 38,  totalProperties: 11400, totalDemand: 22800000,  totalCollected: 13680000, pendingAmount: 9120000,  recoveryPercent: 60, pendingApprovals: 5 },
  { id: 'tal-cha', name: 'चाळीसगाव',  district: 'जळगाव', totalGPs: 110, totalProperties: 33000, totalDemand: 66000000,  totalCollected: 39600000, pendingAmount: 26400000, recoveryPercent: 60, pendingApprovals: 9 },
  { id: 'tal-cho', name: 'चोपडा',      district: 'जळगाव', totalGPs: 91,  totalProperties: 27300, totalDemand: 54600000,  totalCollected: 30030000, pendingAmount: 24570000, recoveryPercent: 55, pendingApprovals: 7 },
  { id: 'tal-dha', name: 'धरणगाव',    district: 'जळगाव', totalGPs: 74,  totalProperties: 22200, totalDemand: 44400000,  totalCollected: 28860000, pendingAmount: 15540000, recoveryPercent: 65, pendingApprovals: 6 },
  { id: 'tal-era', name: 'एरंडोल',    district: 'जळगाव', totalGPs: 52,  totalProperties: 15600, totalDemand: 31200000,  totalCollected: 18720000, pendingAmount: 12480000, recoveryPercent: 60, pendingApprovals: 4 },
  { id: 'tal-jal', name: 'जळगाव',      district: 'जळगाव', totalGPs: 69,  totalProperties: 20700, totalDemand: 41400000,  totalCollected: 28980000, pendingAmount: 12420000, recoveryPercent: 70, pendingApprovals: 5 },
  { id: 'tal-jam', name: 'जामनेर',     district: 'जळगाव', totalGPs: 106, totalProperties: 31800, totalDemand: 63600000,  totalCollected: 31164000, pendingAmount: 32436000, recoveryPercent: 49, pendingApprovals: 6 },
  { id: 'tal-muk', name: 'मुक्ताईनगर',district: 'जळगाव', totalGPs: 61,  totalProperties: 18300, totalDemand: 36600000,  totalCollected: 21960000, pendingAmount: 14640000, recoveryPercent: 60, pendingApprovals: 5 },
  { id: 'tal-pac', name: 'पाचोरा',     district: 'जळगाव', totalGPs: 100, totalProperties: 30000, totalDemand: 60000000,  totalCollected: 33000000, pendingAmount: 27000000, recoveryPercent: 55, pendingApprovals: 8 },
  { id: 'tal-par', name: 'पारोळा',     district: 'जळगाव', totalGPs: 83,  totalProperties: 24900, totalDemand: 49800000,  totalCollected: 34860000, pendingAmount: 14940000, recoveryPercent: 70, pendingApprovals: 4 },
  { id: 'tal-rav', name: 'रावेर',      district: 'जळगाव', totalGPs: 95,  totalProperties: 28500, totalDemand: 57000000,  totalCollected: 39900000, pendingAmount: 17100000, recoveryPercent: 70, pendingApprovals: 5 },
  { id: 'tal-yaw', name: 'यावल',       district: 'जळगाव', totalGPs: 67,  totalProperties: 20100, totalDemand: 40200000,  totalCollected: 24120000, pendingAmount: 16080000, recoveryPercent: 60, pendingApprovals: 4 },
];

// ── Helpers ────────────────────────────────────────────────────────────────
export function getGPsForTaluka(taluka: string): GPSummary[] {
  if (taluka === 'जामनेर') return JALGAON_JAMNER_GPS;
  if (taluka === 'जळगाव') return JALGAON_JALGAON_GPS;
  if (taluka === 'भुसावळ') return JALGAON_BHUSAWAL_GPS;
  return [];
}

export function getDistrictStats() {
  const talukas = JALGAON_TALUKAS;
  return {
    totalTalukas: talukas.length,
    totalGPs: talukas.reduce((s, t) => s + t.totalGPs, 0),
    totalProperties: talukas.reduce((s, t) => s + t.totalProperties, 0),
    totalDemand: talukas.reduce((s, t) => s + t.totalDemand, 0),
    totalCollected: talukas.reduce((s, t) => s + t.totalCollected, 0),
    pendingAmount: talukas.reduce((s, t) => s + t.pendingAmount, 0),
    recoveryPercent: Math.round(
      talukas.reduce((s, t) => s + t.totalCollected, 0) /
      talukas.reduce((s, t) => s + t.totalDemand, 0) * 100
    ),
    pendingApprovals: talukas.reduce((s, t) => s + t.pendingApprovals, 0),
  };
}
