/**
 * Storage layer — backed by Firebase Firestore Lite.
 * All function signatures are identical to the original AsyncStorage version
 * so no screen code needs to change.
 *
 * Auth session (current logged-in user) is still cached in AsyncStorage so
 * the app remembers the user between kills without a network round-trip.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  collection, doc, getDoc, getDocs, setDoc, addDoc, updateDoc,
  query, where,
} from 'firebase/firestore/lite';
import { db, ensureFirebaseAuth } from './firebase';
import type { User, Property, Transaction, Notification, Complaint, DashboardStats, TxStatus, SubUserRecord, UserRole } from '@/types';

// ── Collection names ────────────────────────────────────────────────────────
const COL = {
  users:         'gp_users',
  properties:    'gp_properties',
  transactions:  'gp_transactions',
  notifications: 'gp_notifications',
  complaints:    'gp_complaints',
  employees:     'gp_employees',
  meta:          'gp_meta',
};

// AsyncStorage key for session caching only
const SESSION_KEY = 'auth_user';

// ── Demo accounts (used for seeding & fallback) ────────────────────────────
export const DEMO_USERS: Record<string, { password: string; user: User }> = {
  gramsevak: {
    password: '123456',
    user: {
      id: 'gs1',
      name: 'राजेश पाटील',
      role: 'gramsevak',
      email: 'gramsevak@pahalgaon.gov',
      mobile: '9876543210',
      gramPanchayatId: 'gp1',
      gramPanchayatName: 'पाहलगाव ग्रामपंचायत',
      districtName: 'जळगाव',
      talukaName: 'जामनेर',
      designation: 'ग्रामसेवक',
      joiningDate: '2019-06-01',
      status: 'active',
    },
  },
  employee: {
    password: '123456',
    user: {
      id: 'emp1',
      name: 'सुनील शिंदे',
      role: 'employee',
      email: 'employee@pahalgaon.gov',
      mobile: '9876543211',
      gramPanchayatId: 'gp1',
      gramPanchayatName: 'पाहलगाव ग्रामपंचायत',
      districtName: 'जळगाव',
      talukaName: 'जामनेर',
      designation: 'कर वसुली कर्मचारी',
      joiningDate: '2021-03-15',
      status: 'active',
    },
  },
  citizen: {
    password: '123456',
    user: {
      id: 'cit1',
      name: 'रमेश जाधव',
      role: 'citizen',
      email: 'ramesh@example.com',
      mobile: '9876543212',
      gramPanchayatId: 'gp1',
      gramPanchayatName: 'पाहलगाव ग्रामपंचायत',
      districtName: 'जळगाव',
      talukaName: 'जामनेर',
      designation: 'नागरिक',
      joiningDate: '2020-01-01',
      status: 'active',
    },
  },
  admin: {
    password: '123456',
    user: {
      id: 'sa1',
      name: 'अनिल देशमुख',
      role: 'super_admin',
      email: 'admin@mahagp.gov',
      mobile: '9876543213',
      gramPanchayatId: '',
      gramPanchayatName: 'महाराष्ट्र',
      districtName: 'राज्य',
      talukaName: '',
      designation: 'सुपर अॅडमिन',
      joiningDate: '2015-01-01',
      status: 'active',
    },
  },
  sarpanch: {
    password: '123456',
    user: {
      id: 'sarp1',
      name: 'शांताबाई कुलकर्णी',
      role: 'sarpanch',
      email: 'sarpanch@pahalgaon.gov',
      mobile: '9876543214',
      gramPanchayatId: 'gp1',
      gramPanchayatName: 'पाहलगाव ग्रामपंचायत',
      districtName: 'जळगाव',
      talukaName: 'जामनेर',
      designation: 'सरपंच',
      joiningDate: '2020-01-26',
      status: 'active',
    },
  },
  district: {
    password: '123456',
    user: {
      id: 'dist1',
      name: 'विजय नाईक',
      role: 'district_officer',
      email: 'district@jalgaon.gov',
      mobile: '9876543215',
      gramPanchayatId: '',
      gramPanchayatName: 'जळगाव जिल्हा',
      districtName: 'जळगाव',
      talukaName: '',
      designation: 'जिल्हा अधिकारी',
      joiningDate: '2017-07-01',
      status: 'active',
    },
  },
  taluka: {
    password: '123456',
    user: {
      id: 'tal1',
      name: 'प्रकाश बोरसे',
      role: 'taluka_officer',
      email: 'taluka@jamner.gov',
      mobile: '9876543216',
      gramPanchayatId: '',
      gramPanchayatName: 'जामनेर',
      districtName: 'जळगाव',
      talukaName: 'जामनेर',
      designation: 'तालुका अधिकारी',
      joiningDate: '2018-04-01',
      status: 'active',
    },
  },
};

// ── Demo seed data ──────────────────────────────────────────────────────────
const GP_PAH  = { districtName: 'जळगाव', talukaName: 'जामनेर', gramPanchayatName: 'पाहलगाव ग्रामपंचायत', gramPanchayatId: 'gp1' };
const GP_SAWA = { districtName: 'जळगाव', talukaName: 'जामनेर', gramPanchayatName: 'सावदा ग्रामपंचायत',  gramPanchayatId: 'gp2' };
const GP_BOD  = { districtName: 'जळगाव', talukaName: 'बोदवड',  gramPanchayatName: 'बोदवड ग्रामपंचायत',   gramPanchayatId: 'gp3' };

const DEMO_PROPERTIES: Property[] = [
  {
    id: 'prop1', propertyNumber: 'PAH-001-2024', ownerName: 'रमेश जाधव',
    ownerMobile: '9876543212', address: 'मु.पो. पाहलगाव, वार्ड क्र. १', ward: 'वार्ड १',
    houseType: 'आरसीसी', prevHouseTax: 1200, currHouseTax: 1400,
    prevLightTax: 300, currLightTax: 350, prevHealthTax: 200, currHealthTax: 250,
    prevWaterTax: 600, currWaterTax: 700, prevSpecialWaterTax: 0, currSpecialWaterTax: 0,
    penalty: 120, totalDemand: 4920, totalPaid: 2400, pendingAmount: 2520,
    lastPaymentDate: '2024-09-15', status: 'active', ...GP_PAH,
  },
  {
    id: 'prop2', propertyNumber: 'PAH-002-2024', ownerName: 'सुमित्रा पाटील',
    ownerMobile: '9876501234', address: 'मु. पाहलगाव, वार्ड क्र. २', ward: 'वार्ड २',
    houseType: 'विटा', prevHouseTax: 800, currHouseTax: 900,
    prevLightTax: 200, currLightTax: 220, prevHealthTax: 150, currHealthTax: 180,
    prevWaterTax: 400, currWaterTax: 450, prevSpecialWaterTax: 0, currSpecialWaterTax: 0,
    penalty: 80, totalDemand: 3380, totalPaid: 1600, pendingAmount: 1780,
    lastPaymentDate: '2024-11-20', status: 'active', ...GP_PAH,
  },
  {
    id: 'prop3', propertyNumber: 'PAH-003-2024', ownerName: 'गणेश सोनवणे',
    ownerMobile: '9812345678', address: 'मु. पाहलगाव, वार्ड क्र. ३', ward: 'वार्ड ३',
    houseType: 'कच्चा', prevHouseTax: 500, currHouseTax: 550,
    prevLightTax: 120, currLightTax: 140, prevHealthTax: 100, currHealthTax: 120,
    prevWaterTax: 250, currWaterTax: 280, prevSpecialWaterTax: 0, currSpecialWaterTax: 0,
    penalty: 0, totalDemand: 2060, totalPaid: 2060, pendingAmount: 0,
    lastPaymentDate: '2025-01-10', status: 'active', ...GP_PAH,
  },
  {
    id: 'prop4', propertyNumber: 'PAH-004-2024', ownerName: 'लता मोरे',
    ownerMobile: '9898765432', address: 'मु. पाहलगाव, वार्ड क्र. १', ward: 'वार्ड १',
    houseType: 'आरसीसी', prevHouseTax: 1500, currHouseTax: 1650,
    prevLightTax: 400, currLightTax: 450, prevHealthTax: 250, currHealthTax: 300,
    prevWaterTax: 750, currWaterTax: 800, prevSpecialWaterTax: 500, currSpecialWaterTax: 550,
    penalty: 200, totalDemand: 7350, totalPaid: 0, pendingAmount: 7350, status: 'active', ...GP_PAH,
  },
  {
    id: 'prop5', propertyNumber: 'PAH-005-2024', ownerName: 'दिनेश भोसले',
    ownerMobile: '9765432109', address: 'मु. पाहलगाव, वार्ड क्र. ४', ward: 'वार्ड ४',
    houseType: 'विटा', prevHouseTax: 900, currHouseTax: 1000,
    prevLightTax: 220, currLightTax: 250, prevHealthTax: 180, currHealthTax: 200,
    prevWaterTax: 450, currWaterTax: 500, prevSpecialWaterTax: 0, currSpecialWaterTax: 0,
    penalty: 90, totalDemand: 3790, totalPaid: 1800, pendingAmount: 1990,
    lastPaymentDate: '2024-10-05', status: 'active', ...GP_PAH,
  },
  // Demo properties for a second GP (सावदा) — same taluka (जामनेर)
  {
    id: 'prop6', propertyNumber: 'SAW-001-2024', ownerName: 'मनोज कुलकर्णी',
    ownerMobile: '9812300001', address: 'मु. सावदा, वार्ड क्र. १', ward: 'वार्ड १',
    houseType: 'आरसीसी', prevHouseTax: 1100, currHouseTax: 1200,
    prevLightTax: 270, currLightTax: 300, prevHealthTax: 160, currHealthTax: 180,
    prevWaterTax: 500, currWaterTax: 550, prevSpecialWaterTax: 0, currSpecialWaterTax: 0,
    penalty: 100, totalDemand: 4360, totalPaid: 2000, pendingAmount: 2360,
    lastPaymentDate: '2024-08-20', status: 'active', ...GP_SAWA,
  },
  {
    id: 'prop7', propertyNumber: 'SAW-002-2024', ownerName: 'प्रिया देशमुख',
    ownerMobile: '9812300002', address: 'मु. सावदा, वार्ड क्र. २', ward: 'वार्ड २',
    houseType: 'विटा', prevHouseTax: 700, currHouseTax: 800,
    prevLightTax: 180, currLightTax: 200, prevHealthTax: 130, currHealthTax: 150,
    prevWaterTax: 350, currWaterTax: 400, prevSpecialWaterTax: 0, currSpecialWaterTax: 0,
    penalty: 60, totalDemand: 2970, totalPaid: 2970, pendingAmount: 0,
    lastPaymentDate: '2025-01-05', status: 'active', ...GP_SAWA,
  },
  // Demo properties for a third GP (बोदवड) — different taluka
  {
    id: 'prop8', propertyNumber: 'BOD-001-2024', ownerName: 'संतोष निकम',
    ownerMobile: '9812300003', address: 'मु. बोदवड, वार्ड क्र. १', ward: 'वार्ड १',
    houseType: 'आरसीसी', prevHouseTax: 1300, currHouseTax: 1450,
    prevLightTax: 320, currLightTax: 360, prevHealthTax: 210, currHealthTax: 240,
    prevWaterTax: 650, currWaterTax: 720, prevSpecialWaterTax: 0, currSpecialWaterTax: 0,
    penalty: 150, totalDemand: 5400, totalPaid: 3000, pendingAmount: 2400,
    lastPaymentDate: '2024-12-01', status: 'active', ...GP_BOD,
  },
  {
    id: 'prop9', propertyNumber: 'BOD-002-2024', ownerName: 'वर्षा बागुल',
    ownerMobile: '9812300004', address: 'मु. बोदवड, वार्ड क्र. २', ward: 'वार्ड २',
    houseType: 'विटा', prevHouseTax: 850, currHouseTax: 950,
    prevLightTax: 210, currLightTax: 240, prevHealthTax: 170, currHealthTax: 190,
    prevWaterTax: 420, currWaterTax: 480, prevSpecialWaterTax: 0, currSpecialWaterTax: 0,
    penalty: 70, totalDemand: 3580, totalPaid: 0, pendingAmount: 3580, status: 'active', ...GP_BOD,
  },
];

const DEMO_TRANSACTIONS: Transaction[] = [
  {
    id: 'txn1', receiptNumber: 'GP-JLG-JAM-PAH-2026-000001',
    propertyId: 'prop3', propertyNumber: 'PAH-003-2024', ownerName: 'गणेश सोनवणे',
    employeeId: 'emp1', employeeName: 'सुनील शिंदे', gramsevakId: 'gs1', gramsevakName: 'राजेश पाटील',
    collectionDate: '2026-07-10', collectionTime: '10:30', financialYear: '2026-27',
    cashAmount: 2060, qrAmount: 0, totalAmount: 2060, status: 'approved',
    approvedBy: 'राजेश पाटील', approvedDate: '2026-07-10',
    ...GP_PAH,
    items: [
      { taxType: 'house', taxTypeMarathi: 'घरपट्टी', prevDemand: 500, prevPaid: 500, currDemand: 550, currPaid: 550, penalty: 0, netAmount: 550 },
      { taxType: 'lighting', taxTypeMarathi: 'दिवाबत्ती', prevDemand: 120, prevPaid: 120, currDemand: 140, currPaid: 140, penalty: 0, netAmount: 140 },
      { taxType: 'health', taxTypeMarathi: 'आरोग्य कर', prevDemand: 100, prevPaid: 100, currDemand: 120, currPaid: 120, penalty: 0, netAmount: 120 },
      { taxType: 'water', taxTypeMarathi: 'सामान्य पाणीपट्टी', prevDemand: 250, prevPaid: 250, currDemand: 280, currPaid: 280, penalty: 0, netAmount: 280 },
    ],
  },
  {
    id: 'txn2', receiptNumber: 'GP-JLG-JAM-PAH-2026-000002',
    propertyId: 'prop2', propertyNumber: 'PAH-002-2024', ownerName: 'सुमित्रा पाटील',
    employeeId: 'emp1', employeeName: 'सुनील शिंदे', gramsevakId: 'gs1', gramsevakName: 'राजेश पाटील',
    collectionDate: '2026-07-15', collectionTime: '11:45', financialYear: '2026-27',
    cashAmount: 0, qrAmount: 1600, totalAmount: 1600, utrNumber: 'UTR4532876123', status: 'pending',
    ...GP_PAH,
    items: [
      { taxType: 'house', taxTypeMarathi: 'घरपट्टी', prevDemand: 800, prevPaid: 800, currDemand: 900, currPaid: 900, penalty: 0, netAmount: 900 },
      { taxType: 'lighting', taxTypeMarathi: 'दिवाबत्ती', prevDemand: 200, prevPaid: 200, currDemand: 220, currPaid: 220, penalty: 0, netAmount: 220 },
      { taxType: 'health', taxTypeMarathi: 'आरोग्य कर', prevDemand: 150, prevPaid: 150, currDemand: 180, currPaid: 180, penalty: 0, netAmount: 180 },
      { taxType: 'water', taxTypeMarathi: 'सामान्य पाणीपट्टी', prevDemand: 400, prevPaid: 400, currDemand: 450, currPaid: 450, penalty: 0, netAmount: 450 },
    ],
  },
  {
    id: 'txn3', receiptNumber: 'GP-JLG-JAM-PAH-2026-000003',
    propertyId: 'prop1', propertyNumber: 'PAH-001-2024', ownerName: 'रमेश जाधव',
    employeeId: 'emp1', employeeName: 'सुनील शिंदे', gramsevakId: 'gs1', gramsevakName: 'राजेश पाटील',
    collectionDate: '2026-06-16', collectionTime: '09:15', financialYear: '2026-27',
    cashAmount: 1200, qrAmount: 1100, totalAmount: 2300, utrNumber: 'UTR6712345890', status: 'pending',
    ...GP_PAH,
    items: [
      { taxType: 'house', taxTypeMarathi: 'घरपट्टी', prevDemand: 1200, prevPaid: 1200, currDemand: 1400, currPaid: 0, penalty: 0, netAmount: 1200 },
      { taxType: 'lighting', taxTypeMarathi: 'दिवाबत्ती', prevDemand: 300, prevPaid: 300, currDemand: 350, currPaid: 0, penalty: 0, netAmount: 300 },
      { taxType: 'health', taxTypeMarathi: 'आरोग्य कर', prevDemand: 200, prevPaid: 200, currDemand: 250, currPaid: 0, penalty: 0, netAmount: 200 },
      { taxType: 'water', taxTypeMarathi: 'सामान्य पाणीपट्टी', prevDemand: 600, prevPaid: 600, currDemand: 700, currPaid: 0, penalty: 0, netAmount: 600 },
    ],
  },
  // Demo transactions for सावदा GP
  {
    id: 'txn4', receiptNumber: 'GP-JLG-JAM-SAW-2026-000001',
    propertyId: 'prop7', propertyNumber: 'SAW-002-2024', ownerName: 'प्रिया देशमुख',
    employeeId: 'emp1', employeeName: 'सुनील शिंदे', gramsevakId: 'gs2', gramsevakName: 'विजय मोरे',
    collectionDate: '2026-07-05', collectionTime: '10:00', financialYear: '2026-27',
    cashAmount: 2970, qrAmount: 0, totalAmount: 2970, status: 'approved',
    approvedBy: 'विजय मोरे', approvedDate: '2026-07-05',
    ...GP_SAWA,
    items: [
      { taxType: 'house', taxTypeMarathi: 'घरपट्टी', prevDemand: 700, prevPaid: 700, currDemand: 800, currPaid: 800, penalty: 0, netAmount: 800 },
      { taxType: 'lighting', taxTypeMarathi: 'दिवाबत्ती', prevDemand: 180, prevPaid: 180, currDemand: 200, currPaid: 200, penalty: 0, netAmount: 200 },
    ],
  },
  // Demo transaction for बोदवड GP
  {
    id: 'txn5', receiptNumber: 'GP-JLG-BOD-BOD-2026-000001',
    propertyId: 'prop8', propertyNumber: 'BOD-001-2024', ownerName: 'संतोष निकम',
    employeeId: 'emp1', employeeName: 'सुनील शिंदे', gramsevakId: 'gs3', gramsevakName: 'अमित शर्मा',
    collectionDate: '2026-06-01', collectionTime: '11:00', financialYear: '2026-27',
    cashAmount: 3000, qrAmount: 0, totalAmount: 3000, status: 'approved',
    approvedBy: 'अमित शर्मा', approvedDate: '2026-06-01',
    ...GP_BOD,
    items: [
      { taxType: 'house', taxTypeMarathi: 'घरपट्टी', prevDemand: 1300, prevPaid: 1300, currDemand: 1450, currPaid: 1450, penalty: 0, netAmount: 1450 },
      { taxType: 'water', taxTypeMarathi: 'सामान्य पाणीपट्टी', prevDemand: 650, prevPaid: 650, currDemand: 720, currPaid: 720, penalty: 0, netAmount: 720 },
    ],
  },
];

const DEMO_NOTIFICATIONS: Notification[] = [
  { id: 'n1', title: 'नवीन वसुली', message: 'कर्मचारी सुनील शिंदे यांनी PAH-002-2024 साठी ₹१,६०० वसुली सादर केली.', date: '2026-07-15', time: '11:45', read: false, type: 'collection' },
  { id: 'n2', title: 'वसुली मंजूर', message: 'PAH-003-2024 साठी ₹२,०६० वसुली मंजूर झाली. पावती तयार झाली.', date: '2026-07-10', time: '10:45', read: true, type: 'approval' },
  { id: 'n3', title: 'नवीन तक्रार', message: 'रमेश जाधव यांनी नवीन तक्रार दाखल केली: कर चुकीचा आहे.', date: '2026-07-14', time: '14:30', read: false, type: 'complaint' },
  { id: 'n4', title: 'प्रणाली सूचना', message: 'आर्थिक वर्ष २०२६-२७ साठी कर मागणी अद्ययावत झाली.', date: '2026-04-01', time: '09:00', read: true, type: 'system' },
];

const DEMO_COMPLAINTS: Complaint[] = [
  { id: 'c1', complaintNumber: 'CMP-PAH-001', citizenId: 'cit1', citizenName: 'रमेश जाधव', propertyNumber: 'PAH-001-2024', subject: 'कर चुकीचा आहे', description: 'माझ्या मालमत्तेसाठी कर जास्त आकारला गेला आहे. कृपया तपासणी करावी.', status: 'pending', date: '2025-01-14' },
  { id: 'c2', complaintNumber: 'CMP-PAH-002', citizenId: 'cit1', citizenName: 'सुमित्रा पाटील', propertyNumber: 'PAH-002-2024', subject: 'पावती मिळाली नाही', description: 'नोव्हेंबरमध्ये भरणा केला परंतु पावती मिळाली नाही.', status: 'resolved', date: '2024-12-01', resolution: 'पावती पुन्हा पाठवण्यात आली.' },
];

export const DEMO_EMPLOYEES: EmployeeRecord[] = [
  { id: 'emp1', userId: 'employee', password: '123456', name: 'सुनील शिंदे', mobile: '9876543211', email: 'employee@pahalgaon.gov', designation: 'कर वसुली कर्मचारी', gramPanchayatId: 'gp1', gramPanchayatName: 'पाहलगाव ग्रामपंचायत', districtName: 'जळगाव', talukaName: 'जामनेर', joiningDate: '2021-03-15', status: 'active', createdBy: 'gs1' },
  { id: 'emp2', userId: 'emp_raju', password: '123456', name: 'राजू पवार', mobile: '9876500022', email: 'raju@pahalgaon.gov', designation: 'कर वसुली कर्मचारी', gramPanchayatId: 'gp1', gramPanchayatName: 'पाहलगाव ग्रामपंचायत', districtName: 'जळगाव', talukaName: 'जामनेर', joiningDate: '2022-08-10', status: 'active', createdBy: 'gs1' },
  { id: 'emp3', userId: 'emp_sita', password: '123456', name: 'सीता मोरे', mobile: '9876500033', email: 'sita@pahalgaon.gov', designation: 'कर वसुली कर्मचारी', gramPanchayatId: 'gp1', gramPanchayatName: 'पाहलगाव ग्रामपंचायत', districtName: 'जळगाव', talukaName: 'जामनेर', joiningDate: '2023-01-05', status: 'inactive', createdBy: 'gs1' },
];

// ── Employee record type ────────────────────────────────────────────────────
export interface EmployeeRecord {
  id: string;
  userId: string;
  password: string;
  name: string;
  mobile: string;
  email: string;
  designation: string;
  gramPanchayatId: string;
  gramPanchayatName: string;
  districtName: string;
  talukaName: string;
  joiningDate: string;
  status: 'active' | 'inactive';
  createdBy: string;
}

// ── Seed Firestore on first launch ─────────────────────────────────────────
export async function seedIfNeeded(): Promise<void> {
  try {
    await ensureFirebaseAuth();
    // Version key: bump this string to force a full re-seed (e.g. after fixing demo data)
    const SEED_VERSION = 'v4';
    const metaSnap = await getDoc(doc(db, COL.meta, 'state'));
    if (metaSnap.exists() && metaSnap.data()?.seeded === SEED_VERSION) return;

    // Seed users
    for (const [loginId, entry] of Object.entries(DEMO_USERS)) {
      await setDoc(doc(db, COL.users, loginId), { password: entry.password, user: entry.user });
    }
    // Seed properties
    for (const p of DEMO_PROPERTIES) {
      await setDoc(doc(db, COL.properties, p.id), p);
    }
    // Seed transactions
    for (const t of DEMO_TRANSACTIONS) {
      await setDoc(doc(db, COL.transactions, t.id), t);
    }
    // Seed notifications
    for (const n of DEMO_NOTIFICATIONS) {
      await setDoc(doc(db, COL.notifications, n.id), n);
    }
    // Seed complaints
    for (const c of DEMO_COMPLAINTS) {
      await setDoc(doc(db, COL.complaints, c.id), c);
    }
    // Seed employees
    for (const e of DEMO_EMPLOYEES) {
      await setDoc(doc(db, COL.employees, e.id), e);
    }
    // Mark seeded with current version
    await setDoc(doc(db, COL.meta, 'state'), { seeded: SEED_VERSION });
  } catch (err) {
    console.warn('[seedIfNeeded] Firestore error, skipping seed:', err);
  }
}

// ── Auth ───────────────────────────────────────────────────────────────────
export async function loginUser(
  userId: string, password: string,
): Promise<{ success: boolean; user?: User; message?: string }> {
  const id = userId.trim().toLowerCase();
  try {
    await ensureFirebaseAuth();
    // 1. Check built-in users
    const userSnap = await getDoc(doc(db, COL.users, id));
    if (userSnap.exists()) {
      const data = userSnap.data() as { password: string; user: User };
      if (data.password !== password) return { success: false, message: 'चुकीचा पासवर्ड.' };
      await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(data.user));
      return { success: true, user: data.user };
    }

    // 2. Check employees collection (gramsevak-created staff)
    const empQ = query(
      collection(db, COL.employees),
      where('userId', '==', id),
      where('status', '==', 'active'),
    );
    const empSnap = await getDocs(empQ);
    if (!empSnap.empty) {
      const emp = empSnap.docs[0].data() as EmployeeRecord;
      if (emp.password !== password) return { success: false, message: 'चुकीचा पासवर्ड.' };
      const user: User = {
        id: emp.id, name: emp.name, role: 'employee', email: emp.email,
        mobile: emp.mobile, gramPanchayatId: emp.gramPanchayatId,
        gramPanchayatName: emp.gramPanchayatName, districtName: emp.districtName,
        talukaName: emp.talukaName, designation: emp.designation,
        joiningDate: emp.joiningDate, status: 'active',
      };
      await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(user));
      return { success: true, user };
    }

    return { success: false, message: 'चुकीचा वापरकर्ता आयडी.' };
  } catch (err) {
    console.warn('[loginUser] Firestore error, falling back to demo users:', err);
    // Offline fallback — check hardcoded DEMO_USERS
    const entry = DEMO_USERS[id];
    if (!entry) return { success: false, message: 'चुकीचा वापरकर्ता आयडी.' };
    if (entry.password !== password) return { success: false, message: 'चुकीचा पासवर्ड.' };
    await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(entry.user));
    return { success: true, user: entry.user };
  }
}

export async function getSavedUser(): Promise<User | null> {
  const raw = await AsyncStorage.getItem(SESSION_KEY);
  return raw ? (JSON.parse(raw) as User) : null;
}

export async function logoutUser(): Promise<void> {
  await AsyncStorage.removeItem(SESSION_KEY);
}

// ── Sub-user management (hierarchy: super_admin→district→taluka→gramsevak) ──

/**
 * Create a new user in the gp_users collection.
 * Returns {success, message} so the caller can show an alert.
 */
export async function createSubUser(
  loginId: string,
  password: string,
  user: User,
): Promise<{ success: boolean; message?: string }> {
  const id = loginId.trim().toLowerCase();
  try {
    await ensureFirebaseAuth();
    // Reject if loginId already taken
    const existing = await getDoc(doc(db, COL.users, id));
    if (existing.exists()) return { success: false, message: `युजर ID "${id}" आधीच वापरात आहे. दुसरा ID निवडा.` };
    const clean = JSON.parse(JSON.stringify({ password, user }));
    await setDoc(doc(db, COL.users, id), clean);
    return { success: true };
  } catch (e) {
    return { success: false, message: `Firestore त्रुटी: ${String(e)}` };
  }
}

/**
 * Fetch all users of a given role, optionally filtered by jurisdiction.
 * filter keys: districtName, talukaName (client-side filter after fetch by role).
 */
export async function getSubUsers(
  role: UserRole,
  filter: { districtName?: string; talukaName?: string } = {},
): Promise<SubUserRecord[]> {
  try {
    await ensureFirebaseAuth();
    const q = query(collection(db, COL.users), where('user.role', '==', role));
    const snap = await getDocs(q);
    const all: SubUserRecord[] = snap.docs.map(d => {
      const data = d.data() as { password: string; user: User };
      return { loginId: d.id, password: data.password, user: data.user };
    });
    // Client-side jurisdiction filter
    return all.filter(r => {
      if (filter.districtName && r.user.districtName?.toLowerCase() !== filter.districtName.toLowerCase()) return false;
      if (filter.talukaName   && r.user.talukaName?.toLowerCase()   !== filter.talukaName.toLowerCase())   return false;
      return true;
    });
  } catch (e) {
    console.warn('[getSubUsers]', e);
    return [];
  }
}

/** Enable or disable a user created via createSubUser. */
export async function updateSubUserStatus(
  loginId: string,
  status: 'active' | 'inactive',
): Promise<void> {
  try {
    await ensureFirebaseAuth();
    await updateDoc(doc(db, COL.users, loginId), { 'user.status': status });
  } catch (e) {
    console.warn('[updateSubUserStatus]', e);
  }
}

/** Change the login password of a user in gp_users. */
export async function updateSubUserPassword(
  loginId: string,
  newPassword: string,
): Promise<void> {
  try {
    await ensureFirebaseAuth();
    await updateDoc(doc(db, COL.users, loginId), { password: newPassword });
  } catch (e) {
    console.warn('[updateSubUserPassword]', e);
  }
}

// ── Employee management ────────────────────────────────────────────────────
export async function getEmployees(): Promise<EmployeeRecord[]> {
  try {
    const snap = await getDocs(collection(db, COL.employees));
    return snap.docs.map(d => d.data() as EmployeeRecord);
  } catch {
    return DEMO_EMPLOYEES;
  }
}

export async function saveEmployee(
  emp: EmployeeRecord,
): Promise<{ success: boolean; message?: string }> {
  try {
    const q = query(collection(db, COL.employees), where('userId', '==', emp.userId.toLowerCase()));
    const snap = await getDocs(q);
    if (!snap.empty) return { success: false, message: `"${emp.userId}" हा युजर आयडी आधीच वापरात आहे.` };
    await setDoc(doc(db, COL.employees, emp.id), emp);
    return { success: true };
  } catch (err) {
    return { success: false, message: 'Firestore error: ' + String(err) };
  }
}

export async function updateEmployee(id: string, updates: Partial<EmployeeRecord>): Promise<void> {
  try {
    await updateDoc(doc(db, COL.employees, id), updates as Record<string, unknown>);
  } catch (err) {
    console.warn('[updateEmployee]', err);
  }
}

export async function updateEmployeePassword(id: string, newPassword: string): Promise<void> {
  await updateEmployee(id, { password: newPassword });
}

// ── Current user profile ───────────────────────────────────────────────────
export async function updateCurrentUserProfile(
  updates: Partial<Pick<User, 'name' | 'mobile' | 'email' | 'designation' | 'bankAccountNumber' | 'ifscCode'>>,
): Promise<User> {
  const raw = await AsyncStorage.getItem(SESSION_KEY);
  if (!raw) throw new Error('Not logged in');
  const user: User = JSON.parse(raw);
  const updated = { ...user, ...updates };
  await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(updated));
  // Also update in Firestore if the user exists in gp_users
  try {
    const snap = await getDoc(doc(db, COL.users, updated.id));
    if (snap.exists()) {
      await updateDoc(doc(db, COL.users, updated.id), { user: updated });
    }
  } catch { /* offline — session update is enough */ }
  return updated;
}

// ── Properties ─────────────────────────────────────────────────────────────
export async function getProperties(): Promise<Property[]> {
  try {
    const snap = await getDocs(collection(db, COL.properties));
    return snap.docs.map(d => d.data() as Property);
  } catch {
    return DEMO_PROPERTIES;
  }
}

export async function getPropertyById(id: string): Promise<Property | null> {
  try {
    const snap = await getDoc(doc(db, COL.properties, id));
    return snap.exists() ? (snap.data() as Property) : null;
  } catch {
    return DEMO_PROPERTIES.find(p => p.id === id) ?? null;
  }
}

export async function searchProperties(queryStr: string): Promise<Property[]> {
  const all = await getProperties();
  const q = queryStr.toLowerCase();
  return all.filter(p =>
    p.ownerName.includes(queryStr) ||
    p.ownerMobile.includes(q) ||
    p.propertyNumber.toLowerCase().includes(q),
  );
}

export async function saveProperty(property: Property): Promise<void> {
  await setDoc(doc(db, COL.properties, property.id), property);
}

export async function updateProperty(id: string, updates: Partial<Property>): Promise<void> {
  try {
    await updateDoc(doc(db, COL.properties, id), updates as Record<string, unknown>);
  } catch (err) {
    console.warn('[updateProperty]', err);
  }
}

// ── Transactions ───────────────────────────────────────────────────────────
export async function getTransactions(): Promise<Transaction[]> {
  try {
    const snap = await getDocs(collection(db, COL.transactions));
    const txns = snap.docs.map(d => d.data() as Transaction);
    // Sort newest first (client-side, no index needed)
    return txns.sort((a, b) =>
      (b.collectionDate + b.collectionTime).localeCompare(a.collectionDate + a.collectionTime),
    );
  } catch {
    return DEMO_TRANSACTIONS;
  }
}

export async function saveTransaction(tx: Transaction): Promise<void> {
  // Firestore rejects `undefined` field values — strip them via JSON round-trip
  // (JSON.stringify drops undefined keys; JSON.parse restores the clean object).
  const clean = JSON.parse(JSON.stringify(tx)) as Transaction;
  await setDoc(doc(db, COL.transactions, clean.id), clean);
}

export async function updateTransactionStatus(
  id: string,
  status: TxStatus,
  extra?: { approvedBy?: string; rejectReason?: string },
): Promise<void> {
  const updates: Record<string, unknown> = {
    status,
    approvedDate: new Date().toISOString().split('T')[0],
    ...(extra ?? {}),
  };
  try {
    await updateDoc(doc(db, COL.transactions, id), updates);
  } catch (err) {
    console.warn('[updateTransactionStatus]', err);
  }
}

export async function getPendingTransactions(): Promise<Transaction[]> {
  try {
    const q = query(collection(db, COL.transactions), where('status', '==', 'pending'));
    const snap = await getDocs(q);
    return snap.docs.map(d => d.data() as Transaction);
  } catch {
    return (await getTransactions()).filter(t => t.status === 'pending');
  }
}

// ── Dashboard Stats ────────────────────────────────────────────────────────
export async function getDashboardStats(): Promise<DashboardStats> {
  const [txns, properties, complaints, employees] = await Promise.all([
    getTransactions(),
    getProperties(),
    getComplaints(),
    getEmployees(),
  ]);

  const today = new Date().toISOString().split('T')[0];
  const thisMonth = today.slice(0, 7);
  const approved = txns.filter(t => t.status === 'approved');
  const todayTxns = approved.filter(t => t.collectionDate === today);
  const monthTxns = approved.filter(t => t.collectionDate.startsWith(thisMonth));
  const sum = (arr: Transaction[], field: keyof Transaction) =>
    arr.reduce((s, t) => s + ((t[field] as number) || 0), 0);

  const totalDemand = properties.reduce((s, p) => s + p.totalDemand, 0);
  const totalPaid = properties.reduce((s, p) => s + p.totalPaid, 0);

  return {
    todaysCollection: sum(todayTxns, 'totalAmount'),
    monthlyCollection: sum(monthTxns, 'totalAmount'),
    yearlyCollection: sum(approved, 'totalAmount'),
    cashToday: sum(todayTxns, 'cashAmount'),
    qrToday: sum(todayTxns, 'qrAmount'),
    pendingVerification: txns.filter(t => t.status === 'pending').length,
    approvedToday: todayTxns.length,
    rejectedToday: txns.filter(t => t.status === 'rejected' && t.approvedDate === today).length,
    totalProperties: properties.length,
    pendingComplaints: complaints.filter(c => c.status === 'pending').length,
    totalEmployees: employees.filter(e => e.status === 'active').length,
    recoveryPercent: totalDemand > 0 ? Math.round((totalPaid / totalDemand) * 100) : 0,
  };
}

// ── Notifications ──────────────────────────────────────────────────────────
export async function getNotifications(): Promise<Notification[]> {
  try {
    const snap = await getDocs(collection(db, COL.notifications));
    return snap.docs.map(d => d.data() as Notification);
  } catch {
    return DEMO_NOTIFICATIONS;
  }
}

export async function markNotificationRead(id: string): Promise<void> {
  try {
    await updateDoc(doc(db, COL.notifications, id), { read: true });
  } catch (err) {
    console.warn('[markNotificationRead]', err);
  }
}

// ── Complaints ─────────────────────────────────────────────────────────────
export async function getComplaints(): Promise<Complaint[]> {
  try {
    const snap = await getDocs(collection(db, COL.complaints));
    return snap.docs.map(d => d.data() as Complaint);
  } catch {
    return DEMO_COMPLAINTS;
  }
}

export async function saveComplaint(c: Complaint): Promise<void> {
  await setDoc(doc(db, COL.complaints, c.id), c);
}

// ── Utility helpers ────────────────────────────────────────────────────────
export function formatCurrency(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function formatDate(date: string): string {
  if (!date) return '';
  const d = new Date(date);
  return d.toLocaleDateString('mr-IN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function generateId(): string {
  return Date.now().toString() + Math.random().toString(36).substring(2, 9);
}

export function generateReceiptNumber(index: number): string {
  const num = String(index + 1).padStart(6, '0');
  return `GP-JLG-JAM-PAH-2025-${num}`;
}
