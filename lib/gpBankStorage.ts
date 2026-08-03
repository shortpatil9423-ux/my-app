/**
 * ग्रामपंचायत बँक तपशील storage
 * Firestore: gp_meta/bank_{gpId}
 * AsyncStorage fallback: GP_BANK_{gpId}
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore/lite';
import { db, ensureFirebaseAuth } from './firebase';
import type { GPBankDetails } from '@/types';

const META_COL = 'gp_meta';
const bankDocId = (gpId: string) => `bank_${gpId}`;
const asKey      = (gpId: string) => `GP_BANK_${gpId}`;

// ── Read ────────────────────────────────────────────────────────────────────
export async function getGPBankDetails(gpId: string): Promise<GPBankDetails | null> {
  try {
    await ensureFirebaseAuth();
    const snap = await getDoc(doc(db, META_COL, bankDocId(gpId)));
    if (snap.exists()) return snap.data() as GPBankDetails;
    // Firestore miss → try AsyncStorage fallback
    const raw = await AsyncStorage.getItem(asKey(gpId));
    return raw ? (JSON.parse(raw) as GPBankDetails) : null;
  } catch {
    const raw = await AsyncStorage.getItem(asKey(gpId));
    return raw ? (JSON.parse(raw) as GPBankDetails) : null;
  }
}

// ── Save (only when not frozen) ─────────────────────────────────────────────
export async function saveGPBankDetails(
  gpId: string,
  data: { accountNumber: string; bankName: string; ifscCode: string },
  savedBy: string,
): Promise<{ success: boolean; message?: string }> {
  const existing = await getGPBankDetails(gpId);
  if (existing?.isFrozen) {
    return { success: false, message: 'बँक तपशील फ्रीज आहेत. बदलासाठी सुपर अॅडमिनची परवानगी आवश्यक आहे.' };
  }
  const details: GPBankDetails = {
    gpId,
    accountNumber: data.accountNumber.trim(),
    bankName: data.bankName.trim(),
    ifscCode: data.ifscCode.trim().toUpperCase(),
    isFrozen: false,
  };
  try {
    await ensureFirebaseAuth();
    await setDoc(doc(db, META_COL, bankDocId(gpId)), details);
  } catch {
    // ignore Firestore error, save to AsyncStorage
  }
  await AsyncStorage.setItem(asKey(gpId), JSON.stringify(details));
  return { success: true };
}

// ── Freeze ───────────────────────────────────────────────────────────────────
export async function freezeGPBankDetails(
  gpId: string,
  frozenBy: string,
  frozenByName: string,
): Promise<{ success: boolean; message?: string }> {
  const existing = await getGPBankDetails(gpId);
  if (!existing) return { success: false, message: 'आधी बँक तपशील जतन करा.' };
  if (!existing.accountNumber || !existing.bankName || !existing.ifscCode) {
    return { success: false, message: 'सर्व तपशील भरल्यानंतरच फ्रीज करता येईल.' };
  }
  if (existing.isFrozen) return { success: false, message: 'बँक तपशील आधीच फ्रीज आहेत.' };

  const updated: GPBankDetails = {
    ...existing,
    isFrozen: true,
    frozenAt: new Date().toISOString().slice(0, 10),
    frozenBy,
    frozenByName,
  };
  try {
    await ensureFirebaseAuth();
    await setDoc(doc(db, META_COL, bankDocId(gpId)), updated);
  } catch { /* ignore */ }
  await AsyncStorage.setItem(asKey(gpId), JSON.stringify(updated));
  return { success: true };
}

// ── Request Change (when frozen, gramsevak requests a change) ────────────────
export async function requestGPBankDetailsChange(
  gpId: string,
  newData: { accountNumber: string; bankName: string; ifscCode: string },
  requestedBy: string,
  requestedByName: string,
): Promise<{ success: boolean; message?: string }> {
  const existing = await getGPBankDetails(gpId);
  if (!existing) return { success: false, message: 'बँक तपशील सापडले नाहीत.' };
  if (!existing.isFrozen) return { success: false, message: 'बँक तपशील फ्रीज नाहीत — थेट संपादित करा.' };
  if (existing.pendingChange) {
    return { success: false, message: 'आधीची विनंती प्रलंबित आहे. सुपर अॅडमिन प्रतिसाद देईपर्यंत प्रतीक्षा करा.' };
  }

  const updated: GPBankDetails = {
    ...existing,
    pendingChange: {
      accountNumber: newData.accountNumber.trim(),
      bankName: newData.bankName.trim(),
      ifscCode: newData.ifscCode.trim().toUpperCase(),
      requestedBy,
      requestedByName,
      requestedAt: new Date().toISOString().slice(0, 10),
    },
  };
  try {
    await ensureFirebaseAuth();
    await setDoc(doc(db, META_COL, bankDocId(gpId)), updated);
  } catch { /* ignore */ }
  await AsyncStorage.setItem(asKey(gpId), JSON.stringify(updated));
  return { success: true };
}

// ── Approve Change (super_admin) ─────────────────────────────────────────────
export async function approveGPBankDetailsChange(
  gpId: string,
  approvedBy: string,
): Promise<{ success: boolean; message?: string }> {
  const existing = await getGPBankDetails(gpId);
  if (!existing?.pendingChange) return { success: false, message: 'कोणतीही प्रलंबित विनंती नाही.' };

  const updated: GPBankDetails = {
    ...existing,
    accountNumber: existing.pendingChange.accountNumber,
    bankName: existing.pendingChange.bankName,
    ifscCode: existing.pendingChange.ifscCode,
    isFrozen: true,
    frozenAt: existing.frozenAt,
    frozenBy: existing.frozenBy,
    frozenByName: existing.frozenByName,
    pendingChange: undefined,
  };
  try {
    await ensureFirebaseAuth();
    await setDoc(doc(db, META_COL, bankDocId(gpId)), updated);
  } catch { /* ignore */ }
  await AsyncStorage.setItem(asKey(gpId), JSON.stringify(updated));
  return { success: true };
}

// ── Reject Change (super_admin) ──────────────────────────────────────────────
export async function rejectGPBankDetailsChange(
  gpId: string,
): Promise<{ success: boolean; message?: string }> {
  const existing = await getGPBankDetails(gpId);
  if (!existing?.pendingChange) return { success: false, message: 'कोणतीही प्रलंबित विनंती नाही.' };

  const updated: GPBankDetails = { ...existing, pendingChange: undefined };
  try {
    await ensureFirebaseAuth();
    await setDoc(doc(db, META_COL, bankDocId(gpId)), updated);
  } catch { /* ignore */ }
  await AsyncStorage.setItem(asKey(gpId), JSON.stringify(updated));
  return { success: true };
}

// ── Get all pending bank change requests (super_admin) ───────────────────────
// In demo mode, we only have one GP; for multi-GP this would query all gp_meta docs.
export async function getPendingBankChangeRequests(
  gpIds: string[],
): Promise<Array<{ gpId: string; details: GPBankDetails }>> {
  const results: Array<{ gpId: string; details: GPBankDetails }> = [];
  for (const gpId of gpIds) {
    const d = await getGPBankDetails(gpId);
    if (d?.pendingChange) results.push({ gpId, details: d });
  }
  return results;
}
