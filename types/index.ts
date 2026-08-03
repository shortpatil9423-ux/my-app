export type UserRole =
  | 'super_admin'
  | 'district_officer'
  | 'taluka_officer'
  | 'gramsevak'
  | 'employee'
  | 'sarpanch'
  | 'citizen';

export interface User {
  id: string;
  name: string;
  role: UserRole;
  email: string;
  mobile: string;
  gramPanchayatId: string;
  gramPanchayatName: string;
  districtName: string;
  talukaName: string;
  designation: string;
  joiningDate: string;
  status: 'active' | 'inactive';
  createdBy?: string; // loginId of the parent admin who created this user
}

// ── ग्रामपंचायत बँक तपशील ───────────────────────────────────────────────────
export interface GPBankDetails {
  gpId: string;
  accountNumber: string;
  bankName: string;
  ifscCode: string;
  isFrozen: boolean;
  frozenAt?: string;
  frozenBy?: string;       // loginId of who froze
  frozenByName?: string;
  pendingChange?: {
    accountNumber: string;
    bankName: string;
    ifscCode: string;
    requestedBy: string;   // loginId
    requestedByName: string;
    requestedAt: string;
  };
}

// Used in user-management screen
export interface SubUserRecord {
  loginId: string;
  password: string;
  user: User;
}

export interface Property {
  id: string;
  propertyNumber: string;
  ownerName: string;
  ownerMobile: string;
  address: string;
  ward: string;
  houseType: string;
  // Jurisdiction fields (set at creation time, used for hierarchical reports)
  districtName?: string;
  talukaName?: string;
  gramPanchayatName?: string;
  gramPanchayatId?: string;
  prevHouseTax: number;
  currHouseTax: number;
  prevLightTax: number;
  currLightTax: number;
  prevHealthTax: number;
  currHealthTax: number;
  prevWaterTax: number;
  currWaterTax: number;
  prevSpecialWaterTax: number;
  currSpecialWaterTax: number;
  penalty: number;
  totalDemand: number;
  totalPaid: number;
  pendingAmount: number;
  lastPaymentDate?: string;
  status: 'active' | 'inactive';
}

export type TxStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

export interface TaxItem {
  taxType: string;
  taxTypeMarathi: string;
  prevDemand: number;
  prevPaid: number;
  currDemand: number;
  currPaid: number;
  penalty: number;
  netAmount: number;
}

export interface Transaction {
  id: string;
  receiptNumber: string;
  propertyId: string;
  propertyNumber: string;
  ownerName: string;
  employeeId: string;
  employeeName: string;
  gramsevakId: string;
  gramsevakName: string;
  // Jurisdiction fields (stored at write time for efficient reporting)
  districtName?: string;
  talukaName?: string;
  gramPanchayatName?: string;
  gramPanchayatId?: string;
  collectionDate: string;
  collectionTime: string;
  financialYear: string;
  cashAmount: number;
  qrAmount: number;
  totalAmount: number;
  utrNumber?: string;
  status: TxStatus;
  approvedBy?: string;
  approvedDate?: string;
  rejectReason?: string;
  remarks?: string;
  items: TaxItem[];
}

export interface Notification {
  id: string;
  title: string;
  message: string;
  date: string;
  time: string;
  read: boolean;
  type: 'collection' | 'approval' | 'complaint' | 'system' | 'reminder';
}

export interface Complaint {
  id: string;
  complaintNumber: string;
  citizenId: string;
  citizenName: string;
  propertyNumber: string;
  subject: string;
  description: string;
  status: 'pending' | 'assigned' | 'resolved' | 'rejected';
  date: string;
  resolution?: string;
  assignedTo?: string;
}

export interface DashboardStats {
  todaysCollection: number;
  monthlyCollection: number;
  yearlyCollection: number;
  cashToday: number;
  qrToday: number;
  pendingVerification: number;
  approvedToday: number;
  rejectedToday: number;
  totalProperties?: number;
  pendingComplaints?: number;
  totalEmployees?: number;
  recoveryPercent?: number;
}
