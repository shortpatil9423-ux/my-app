import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  TextInput, Alert, ActivityIndicator,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/contexts/AuthContext';
import { getPropertyById, formatCurrency, saveTransaction, getTransactions, generateId } from '@/lib/storage';
import M from '@/constants/marathi';
import type { Property, Transaction, TaxItem } from '@/types';

type PayMode = 'cash' | 'qr' | 'both';

const TAX_DEFS = [
  { key: 'house',  label: M.houseTax,        prevKey: 'prevHouseTax',        currKey: 'currHouseTax' },
  { key: 'light',  label: M.lightingTax,      prevKey: 'prevLightTax',        currKey: 'currLightTax' },
  { key: 'health', label: M.healthTax,        prevKey: 'prevHealthTax',       currKey: 'currHealthTax' },
  { key: 'water',  label: M.generalWaterTax,  prevKey: 'prevWaterTax',        currKey: 'currWaterTax' },
  { key: 'swater', label: M.specialWaterTax,  prevKey: 'prevSpecialWaterTax', currKey: 'currSpecialWaterTax' },
];

// amounts keys: `${taxKey}_prev`  and  `${taxKey}_curr`  plus 'penalty'

export default function TaxCollectionScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [property, setProperty] = useState<Property | null>(null);
  const [loading, setLoading] = useState(true);

  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [payMode, setPayMode] = useState<PayMode>('cash');
  const [cashAmt, setCashAmt] = useState('');
  const [qrAmt, setQrAmt] = useState('');
  const [remarks, setRemarks] = useState('');

  useEffect(() => {
    if (id) {
      getPropertyById(id).then(p => {
        setProperty(p);
        if (p) {
          const init: Record<string, string> = {};
          TAX_DEFS.forEach(t => {
            const prev = (p as any)[t.prevKey] as number;
            const curr = (p as any)[t.currKey] as number;
            if (prev > 0) init[`${t.key}_prev`] = String(prev);
            if (curr > 0) init[`${t.key}_curr`] = String(curr);
          });
          if (p.penalty > 0) init['penalty'] = String(p.penalty);
          setAmounts(init);
          setCashAmt(String(p.pendingAmount));
        }
        setLoading(false);
      });
    }
  }, [id]);

  const totalCollection = Object.values(amounts).reduce((s, v) => s + (parseFloat(v) || 0), 0);

  useEffect(() => {
    if (payMode === 'cash') {
      setCashAmt(String(totalCollection));
      setQrAmt('0');
    } else if (payMode === 'qr') {
      setQrAmt(String(totalCollection));
      setCashAmt('0');
    }
  }, [payMode, totalCollection]);

  const handleSetAmount = (key: string, val: string) => {
    if (val !== '' && !/^\d*\.?\d{0,2}$/.test(val)) return;
    setAmounts(prev => ({ ...prev, [key]: val }));
  };

  const validate = (): string | null => {
    if (!property) return 'मालमत्ता सापडली नाही.';
    const cashN = parseFloat(cashAmt) || 0;
    const qrN   = parseFloat(qrAmt)  || 0;
    if (Math.abs(cashN + qrN - totalCollection) > 0.5) {
      return `रोख + QR (${formatCurrency(cashN + qrN)}) = एकूण वसुली (${formatCurrency(totalCollection)}) असणे आवश्यक.`;
    }
    for (const t of TAX_DEFS) {
      const prevDemand = (property as any)[t.prevKey] as number;
      const currDemand = (property as any)[t.currKey] as number;
      const prevPaid = parseFloat(amounts[`${t.key}_prev`]) || 0;
      const currPaid = parseFloat(amounts[`${t.key}_curr`]) || 0;
      if (prevPaid > prevDemand) return `${M.amountExceedsDemand} (${t.label} - मागील)`;
      if (currPaid > currDemand) return `${M.amountExceedsDemand} (${t.label} - चालू)`;
    }
    return null;
  };

  const handleSubmit = async () => {
    const err = validate();
    if (err) { Alert.alert(M.error, err); return; }
    if (!property || !user) return;
    const cashN = parseFloat(cashAmt) || 0;
    const qrN   = parseFloat(qrAmt)  || 0;
    if (qrN > 0) {
      router.push({
        pathname: '/qr-payment',
        params: {
          propertyId: property.id,
          qrAmount: String(qrN),
          cashAmount: String(cashN),
          totalAmount: String(totalCollection),
          amountsJson: JSON.stringify(amounts),
          remarks,
        },
      });
      return;
    }
    await submitTransaction(cashN, 0, undefined);
  };

  const submitTransaction = async (cash: number, qr: number, utr?: string) => {
    if (!property || !user) return;
    const txns = await getTransactions();
    const receiptNum = `GP-JLG-JAM-PAH-2025-${String(txns.length + 1).padStart(6, '0')}`;
    const now = new Date();

    const items: TaxItem[] = TAX_DEFS.map(t => {
      const prevDemand = (property as any)[t.prevKey] as number;
      const currDemand = (property as any)[t.currKey] as number;
      const prevPaid   = parseFloat(amounts[`${t.key}_prev`]) || 0;
      const currPaid   = parseFloat(amounts[`${t.key}_curr`]) || 0;
      return {
        taxType: t.key, taxTypeMarathi: t.label,
        prevDemand, prevPaid,
        currDemand, currPaid,
        penalty: 0, netAmount: prevPaid + currPaid,
      };
    }).filter(item => item.prevPaid > 0 || item.currPaid > 0);

    if (property.penalty > 0 && amounts['penalty']) {
      items.push({
        taxType: 'penalty', taxTypeMarathi: M.penalty,
        prevDemand: 0, prevPaid: 0,
        currDemand: property.penalty,
        currPaid: parseFloat(amounts['penalty']) || 0,
        penalty: parseFloat(amounts['penalty']) || 0,
        netAmount: parseFloat(amounts['penalty']) || 0,
      });
    }

    const tx: Transaction = {
      id: generateId(),
      receiptNumber: receiptNum,
      propertyId: property.id,
      propertyNumber: property.propertyNumber,
      ownerName: property.ownerName,
      employeeId: user.id,
      employeeName: user.name,
      gramsevakId: user.id,
      gramsevakName: user.name,
      districtName: user.districtName,
      talukaName: user.talukaName,
      gramPanchayatName: user.gramPanchayatName,
      gramPanchayatId: user.gramPanchayatId,
      collectionDate: now.toISOString().split('T')[0],
      collectionTime: now.toTimeString().slice(0, 5),
      financialYear: '2025-26',
      cashAmount: cash, qrAmount: qr, totalAmount: cash + qr,
      utrNumber: utr ?? null,
      status: 'pending',
      remarks,
      items,
    };

    await saveTransaction(tx);
    Alert.alert(M.success, M.collectionSubmitted, [
      { text: 'ठीक आहे', onPress: () => router.replace('/(tabs)/history') },
    ]);
  };

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }
  if (!property) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.foreground }}>मालमत्ता सापडली नाही</Text>
      </View>
    );
  }

  // compute totals for footer summary
  const prevTotal = TAX_DEFS.reduce((s, t) => s + (parseFloat(amounts[`${t.key}_prev`]) || 0), 0);
  const currTotal = TAX_DEFS.reduce((s, t) => s + (parseFloat(amounts[`${t.key}_curr`]) || 0), 0);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 110 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Property banner */}
        <View style={[styles.propBanner, { backgroundColor: colors.primary }]}>
          <Text style={styles.propName}>{property.ownerName}</Text>
          <Text style={styles.propNum}>{property.propertyNumber} · {property.ward}</Text>
          <Text style={styles.propPending}>थकबाकी: {formatCurrency(property.pendingAmount)}</Text>
        </View>

        {/* Tax table */}
        <View style={[styles.tableCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.tableTitle, { color: colors.foreground }]}>कर भरणा रक्कम</Text>

          {/* Header */}
          <View style={[styles.headerRow, { backgroundColor: colors.muted, borderBottomColor: colors.border }]}>
            <Text style={[styles.hTaxType, { color: colors.mutedForeground }]}>कर प्रकार</Text>
            <Text style={[styles.hDemand, { color: colors.mutedForeground }]}>मागणी</Text>
            <Text style={[styles.hPaid,   { color: colors.mutedForeground }]}>भरणा</Text>
          </View>

          {TAX_DEFS.map(t => {
            const prevDemand = (property as any)[t.prevKey] as number;
            const currDemand = (property as any)[t.currKey] as number;
            if (prevDemand === 0 && currDemand === 0) return null;

            return (
              <View key={t.key} style={[styles.taxBlock, { borderTopColor: colors.border }]}>
                {/* Tax name */}
                <Text style={[styles.taxBlockLabel, { color: colors.foreground, borderBottomColor: colors.border }]}>
                  {t.label}
                </Text>

                {/* मागील row */}
                {prevDemand > 0 && (
                  <View style={styles.subRow}>
                    <View style={[styles.yearBadge, { backgroundColor: '#FFF3E0' }]}>
                      <Text style={[styles.yearBadgeText, { color: '#E65100' }]}>मागील</Text>
                    </View>
                    <Text style={[styles.subDemand, { color: colors.mutedForeground }]}>
                      {formatCurrency(prevDemand)}
                    </Text>
                    <TextInput
                      style={[styles.subInput, { borderColor: colors.border, backgroundColor: colors.input, color: colors.foreground }]}
                      value={amounts[`${t.key}_prev`] ?? ''}
                      onChangeText={v => handleSetAmount(`${t.key}_prev`, v)}
                      keyboardType="numeric"
                      placeholder="0"
                      placeholderTextColor={colors.mutedForeground}
                    />
                  </View>
                )}

                {/* चालू row */}
                {currDemand > 0 && (
                  <View style={styles.subRow}>
                    <View style={[styles.yearBadge, { backgroundColor: '#E8F5E9' }]}>
                      <Text style={[styles.yearBadgeText, { color: '#2E7D32' }]}>चालू</Text>
                    </View>
                    <Text style={[styles.subDemand, { color: colors.mutedForeground }]}>
                      {formatCurrency(currDemand)}
                    </Text>
                    <TextInput
                      style={[styles.subInput, { borderColor: colors.border, backgroundColor: colors.input, color: colors.foreground }]}
                      value={amounts[`${t.key}_curr`] ?? ''}
                      onChangeText={v => handleSetAmount(`${t.key}_curr`, v)}
                      keyboardType="numeric"
                      placeholder="0"
                      placeholderTextColor={colors.mutedForeground}
                    />
                  </View>
                )}
              </View>
            );
          })}

          {/* Penalty row */}
          {property.penalty > 0 && (
            <View style={[styles.taxBlock, { borderTopColor: colors.border }]}>
              <Text style={[styles.taxBlockLabel, { color: colors.warning, borderBottomColor: colors.border, backgroundColor: colors.warningBg }]}>
                {M.penalty}
              </Text>
              <View style={styles.subRow}>
                <View style={[styles.yearBadge, { backgroundColor: '#FFF8E1' }]}>
                  <Text style={[styles.yearBadgeText, { color: '#F9A825' }]}>दंड</Text>
                </View>
                <Text style={[styles.subDemand, { color: colors.warning }]}>
                  {formatCurrency(property.penalty)}
                </Text>
                <TextInput
                  style={[styles.subInput, { borderColor: colors.warning, backgroundColor: colors.input, color: colors.foreground }]}
                  value={amounts['penalty'] ?? ''}
                  onChangeText={v => handleSetAmount('penalty', v)}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={colors.mutedForeground}
                />
              </View>
            </View>
          )}

          {/* Subtotal summary */}
          <View style={[styles.subtotalRow, { borderTopColor: colors.border, backgroundColor: colors.muted }]}>
            <Text style={[styles.subtotalLabel, { color: colors.mutedForeground }]}>मागील भरणा</Text>
            <Text style={[styles.subtotalValue, { color: '#E65100' }]}>{formatCurrency(prevTotal)}</Text>
            <Text style={[styles.subtotalLabel, { color: colors.mutedForeground, marginLeft: 12 }]}>चालू भरणा</Text>
            <Text style={[styles.subtotalValue, { color: '#2E7D32' }]}>{formatCurrency(currTotal)}</Text>
          </View>

          {/* Grand total */}
          <View style={[styles.totalRow, { borderTopColor: colors.primary }]}>
            <Text style={[styles.totalLabel, { color: colors.primary }]}>एकूण वसुली</Text>
            <Text style={[styles.totalValue, { color: colors.primary }]}>{formatCurrency(totalCollection)}</Text>
          </View>
        </View>

        {/* Payment mode */}
        <View style={[styles.modeCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.modeTitle, { color: colors.foreground }]}>{M.paymentMode}</Text>
          <View style={styles.modeBtns}>
            {[
              { key: 'cash', label: M.cash,        icon: 'cash' },
              { key: 'qr',   label: 'QR',           icon: 'qrcode-scan' },
              { key: 'both', label: 'रोख + QR',     icon: 'swap-horizontal' },
            ].map(m => (
              <TouchableOpacity
                key={m.key}
                style={[
                  styles.modeBtn,
                  { borderColor: colors.border },
                  payMode === m.key && { backgroundColor: colors.primary, borderColor: colors.primary },
                ]}
                onPress={() => setPayMode(m.key as PayMode)}
              >
                <MaterialCommunityIcons
                  name={m.icon as any}
                  size={20}
                  color={payMode === m.key ? '#fff' : colors.mutedForeground}
                />
                <Text style={[styles.modeBtnText, { color: payMode === m.key ? '#fff' : colors.foreground }]}>
                  {m.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {payMode === 'both' && (
            <View style={styles.splitInputs}>
              <View style={styles.splitField}>
                <Text style={[styles.splitLabel, { color: colors.mutedForeground }]}>{M.cashAmount}</Text>
                <TextInput
                  style={[styles.splitInput, { backgroundColor: colors.input, borderColor: colors.border, color: colors.foreground }]}
                  value={cashAmt}
                  onChangeText={setCashAmt}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={colors.mutedForeground}
                />
              </View>
              <View style={styles.splitField}>
                <Text style={[styles.splitLabel, { color: colors.mutedForeground }]}>{M.qrAmount}</Text>
                <TextInput
                  style={[styles.splitInput, { backgroundColor: colors.input, borderColor: colors.border, color: colors.foreground }]}
                  value={qrAmt}
                  onChangeText={setQrAmt}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={colors.mutedForeground}
                />
              </View>
            </View>
          )}
        </View>

        {/* Remarks */}
        <View style={[styles.remarksCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.modeTitle, { color: colors.foreground }]}>{M.remarks}</Text>
          <TextInput
            style={[styles.remarksInput, { backgroundColor: colors.input, borderColor: colors.border, color: colors.foreground }]}
            value={remarks}
            onChangeText={setRemarks}
            placeholder="ऐच्छिक शेरा..."
            placeholderTextColor={colors.mutedForeground}
            multiline
            numberOfLines={2}
          />
        </View>
      </ScrollView>

      {/* Bottom submit bar */}
      <View style={[styles.bottomBar, { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom: insets.bottom + 8 }]}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.bottomLabel, { color: colors.mutedForeground }]}>एकूण वसुली</Text>
          <Text style={[styles.bottomAmount, { color: colors.primary }]}>{formatCurrency(totalCollection)}</Text>
          <Text style={[styles.bottomSub, { color: colors.mutedForeground }]}>
            मागील {formatCurrency(prevTotal)} · चालू {formatCurrency(currTotal)}
          </Text>
        </View>
        <TouchableOpacity
          style={[styles.submitBtn, { backgroundColor: colors.primary }]}
          onPress={handleSubmit}
          activeOpacity={0.8}
        >
          <MaterialCommunityIcons
            name={payMode !== 'cash' ? 'qrcode-scan' : 'check'}
            size={20}
            color="#fff"
          />
          <Text style={styles.submitBtnText}>
            {payMode !== 'cash' ? 'QR पेमेंट' : M.submit}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  propBanner: { padding: 16, gap: 4 },
  propName: { color: '#fff', fontSize: 18, fontWeight: '800' },
  propNum:  { color: 'rgba(255,255,255,0.85)', fontSize: 13 },
  propPending: { color: '#fff', fontSize: 14, fontWeight: '700', marginTop: 4 },

  tableCard: { margin: 16, borderRadius: 14, borderWidth: 1, overflow: 'hidden' },
  tableTitle: { fontSize: 14, fontWeight: '700', padding: 14, paddingBottom: 10 },

  // Table header
  headerRow: { flexDirection: 'row', paddingVertical: 8, paddingHorizontal: 12, borderBottomWidth: 1 },
  hTaxType:  { flex: 2, fontSize: 11, fontWeight: '700' },
  hDemand:   { flex: 1.4, fontSize: 11, fontWeight: '700', textAlign: 'center' },
  hPaid:     { flex: 1.4, fontSize: 11, fontWeight: '700', textAlign: 'center' },

  // Tax block (one per tax type)
  taxBlock: { borderTopWidth: 1 },
  taxBlockLabel: {
    fontSize: 13, fontWeight: '700',
    paddingHorizontal: 12, paddingVertical: 7,
    borderBottomWidth: 1,
  },

  // Sub-row (मागील / चालू)
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 8,
  },
  yearBadge: {
    width: 44,
    borderRadius: 6,
    paddingVertical: 2,
    alignItems: 'center',
  },
  yearBadgeText: { fontSize: 10, fontWeight: '700' },
  subDemand: { flex: 1.4, fontSize: 13, textAlign: 'center' },
  subInput: {
    flex: 1.4,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
    fontSize: 14,
    textAlign: 'right',
  },

  // Subtotal bar
  subtotalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderTopWidth: 1,
  },
  subtotalLabel: { fontSize: 11, fontWeight: '600' },
  subtotalValue: { fontSize: 13, fontWeight: '700', marginLeft: 4 },

  // Grand total
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderTopWidth: 2,
  },
  totalLabel: { fontSize: 15, fontWeight: '800' },
  totalValue: { fontSize: 18, fontWeight: '800' },

  // Payment mode
  modeCard: { marginHorizontal: 16, borderRadius: 14, borderWidth: 1, padding: 16, marginBottom: 12, gap: 12 },
  modeTitle: { fontSize: 14, fontWeight: '700' },
  modeBtns:  { flexDirection: 'row', gap: 8 },
  modeBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 6,
    paddingVertical: 10, borderRadius: 10, borderWidth: 1.5,
  },
  modeBtnText: { fontSize: 13, fontWeight: '600' },
  splitInputs: { flexDirection: 'row', gap: 12 },
  splitField:  { flex: 1, gap: 6 },
  splitLabel:  { fontSize: 12, fontWeight: '600' },
  splitInput: {
    borderRadius: 10, borderWidth: 1,
    paddingHorizontal: 12, paddingVertical: 10,
    fontSize: 16, textAlign: 'right',
  },

  // Remarks
  remarksCard: { marginHorizontal: 16, borderRadius: 14, borderWidth: 1, padding: 16, marginBottom: 16, gap: 8 },
  remarksInput: {
    borderRadius: 10, borderWidth: 1,
    paddingHorizontal: 12, paddingVertical: 10,
    fontSize: 14, minHeight: 60, textAlignVertical: 'top',
  },

  // Bottom bar
  bottomBar: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingTop: 12,
    borderTopWidth: 1, gap: 12,
  },
  bottomLabel:  { fontSize: 11 },
  bottomAmount: { fontSize: 18, fontWeight: '800' },
  bottomSub:    { fontSize: 10, marginTop: 1 },
  submitBtn: {
    flexDirection: 'row', alignItems: 'center',
    gap: 8, paddingHorizontal: 20, paddingVertical: 14, borderRadius: 14,
  },
  submitBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
