import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  TextInput, Alert, Image, ActivityIndicator,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/contexts/AuthContext';
import {
  getPropertyById, saveTransaction, getTransactions, generateId, formatCurrency,
} from '@/lib/storage';
import M from '@/constants/marathi';
import type { Property, Transaction, TaxItem } from '@/types';

const QR_IMAGE_URL = 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d0/QR_code_for_mobile_English_Wikipedia.svg/320px-QR_code_for_mobile_English_Wikipedia.svg.png';

const TAX_DEFS = [
  { key: 'house', label: M.houseTax, prevKey: 'prevHouseTax', currKey: 'currHouseTax' },
  { key: 'light', label: M.lightingTax, prevKey: 'prevLightTax', currKey: 'currLightTax' },
  { key: 'health', label: M.healthTax, prevKey: 'prevHealthTax', currKey: 'currHealthTax' },
  { key: 'water', label: M.generalWaterTax, prevKey: 'prevWaterTax', currKey: 'currWaterTax' },
  { key: 'swater', label: M.specialWaterTax, prevKey: 'prevSpecialWaterTax', currKey: 'currSpecialWaterTax' },
  { key: 'penalty', label: M.penalty, prevKey: '', currKey: '' },
];

export default function QRPaymentScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const params = useLocalSearchParams<{
    propertyId: string; qrAmount: string; cashAmount: string;
    totalAmount: string; amountsJson: string; remarks: string;
  }>();

  const [property, setProperty] = useState<Property | null>(null);
  const [utr, setUtr] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [countdown, setCountdown] = useState(300); // 5 min timer

  const qrAmount = parseFloat(params.qrAmount ?? '0');
  const cashAmount = parseFloat(params.cashAmount ?? '0');
  const totalAmount = parseFloat(params.totalAmount ?? '0');
  const amounts: Record<string, string> = params.amountsJson ? JSON.parse(params.amountsJson) : {};

  useEffect(() => {
    if (params.propertyId) {
      getPropertyById(params.propertyId).then(setProperty);
    }
  }, [params.propertyId]);

  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown(c => { if (c <= 1) { clearInterval(timer); return 0; } return c - 1; });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatCountdown = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const validateUTR = (v: string) => /^[A-Za-z0-9]{12,22}$/.test(v.trim());

  const handleSubmit = async () => {
    if (!utr.trim()) { Alert.alert(M.error, M.enterUtrNumber); return; }
    if (!validateUTR(utr)) { Alert.alert(M.error, M.invalidUtr); return; }
    if (!property || !user) return;

    setSubmitting(true);
    try {
      const txns = await getTransactions();
      const receiptNum = `GP-JLG-JAM-PAH-2025-${String(txns.length + 1).padStart(6, '0')}`;
      const now = new Date();

      const items: TaxItem[] = TAX_DEFS.map(t => {
        if (!amounts[t.key]) return null;
        const prevDemand = t.prevKey ? (property as any)[t.prevKey] as number : 0;
        const currDemand = t.currKey ? (property as any)[t.currKey] as number : 0;
        const paid = parseFloat(amounts[t.key]) || 0;
        return {
          taxType: t.key, taxTypeMarathi: t.label,
          prevDemand, prevPaid: prevDemand, currDemand, currPaid: paid,
          penalty: t.key === 'penalty' ? paid : 0, netAmount: paid,
        };
      }).filter(Boolean) as TaxItem[];

      const tx: Transaction = {
        id: generateId(),
        receiptNumber: receiptNum,
        propertyId: property.id,
        propertyNumber: property.propertyNumber,
        ownerName: property.ownerName,
        employeeId: user.id,
        employeeName: user.name,
        gramsevakId: 'gs1',
        gramsevakName: 'राजेश पाटील',
        collectionDate: now.toISOString().split('T')[0],
        collectionTime: now.toTimeString().slice(0, 5),
        financialYear: '2025-26',
        cashAmount, qrAmount, totalAmount,
        utrNumber: utr.trim().toUpperCase(),
        status: 'pending',
        remarks: params.remarks,
        items,
      };

      await saveTransaction(tx);
      Alert.alert(M.success, M.collectionSubmitted, [
        { text: 'पावती पहा', onPress: () => router.replace({ pathname: '/receipt', params: { id: tx.id } }) },
        { text: 'ठीक आहे', onPress: () => router.replace('/(tabs)/history') },
      ]);
    } catch (e) {
      Alert.alert(M.error, M.loginFailed);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Property info */}
        <View style={[styles.propBanner, { backgroundColor: '#F57C00' }]}>
          <Text style={styles.propName}>{property?.ownerName ?? '...'}</Text>
          <Text style={styles.propNum}>{property?.propertyNumber}</Text>
        </View>

        {/* Amount summary */}
        <View style={[styles.amountCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.amountRow}>
            <Text style={[styles.amountLabel, { color: colors.mutedForeground }]}>QR पेमेंट रक्कम</Text>
            <Text style={[styles.amountValue, { color: colors.primary }]}>{formatCurrency(qrAmount)}</Text>
          </View>
          {cashAmount > 0 && (
            <View style={styles.amountRow}>
              <Text style={[styles.amountLabel, { color: colors.mutedForeground }]}>{M.cashAmount}</Text>
              <Text style={[styles.amountValue, { color: colors.foreground }]}>{formatCurrency(cashAmount)}</Text>
            </View>
          )}
          <View style={[styles.amountDivider, { backgroundColor: colors.border }]} />
          <View style={styles.amountRow}>
            <Text style={[styles.totalLabel, { color: colors.foreground }]}>एकूण</Text>
            <Text style={[styles.totalValue, { color: colors.primary }]}>{formatCurrency(totalAmount)}</Text>
          </View>
        </View>

        {/* QR Code */}
        <View style={[styles.qrCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.qrTitle, { color: colors.foreground }]}>ग्रामपंचायत UPI QR कोड</Text>
          <View style={[styles.qrFrame, { borderColor: colors.primary }]}>
            <Image
              source={{ uri: QR_IMAGE_URL }}
              style={styles.qrImage}
              resizeMode="contain"
            />
          </View>
          <View style={[styles.timerBox, { backgroundColor: countdown < 60 ? colors.dangerBg : colors.accent }]}>
            <MaterialCommunityIcons name="timer-outline" size={16} color={countdown < 60 ? colors.danger : colors.primary} />
            <Text style={[styles.timerText, { color: countdown < 60 ? colors.danger : colors.primary }]}>
              {formatCountdown(countdown)} शिल्लक
            </Text>
          </View>
          <Text style={[styles.qrDesc, { color: colors.mutedForeground }]}>
            वरील QR कोड स्कॅन करा आणि {formatCurrency(qrAmount)} पाठवा.
          </Text>
          <View style={[styles.upiRow, { backgroundColor: colors.muted }]}>
            <MaterialCommunityIcons name="bank-outline" size={16} color={colors.mutedForeground} />
            <Text style={[styles.upiId, { color: colors.foreground }]}>pahalgaon-gp@oksbi</Text>
            <TouchableOpacity>
              <MaterialCommunityIcons name="content-copy" size={16} color={colors.primary} />
            </TouchableOpacity>
          </View>
        </View>

        {/* UTR Input */}
        <View style={[styles.utrCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.utrTitle, { color: colors.foreground }]}>{M.utrNumber} *</Text>
          <Text style={[styles.utrDesc, { color: colors.mutedForeground }]}>
            पेमेंट केल्यावर UTR / Transaction ID येथे टाका
          </Text>
          <TextInput
            style={[styles.utrInput, { backgroundColor: colors.input, borderColor: utr && !validateUTR(utr) ? colors.danger : colors.border, color: colors.foreground }]}
            value={utr}
            onChangeText={v => setUtr(v.toUpperCase())}
            placeholder="UTRNUMBER12345678"
            placeholderTextColor={colors.mutedForeground}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={22}
          />
          {utr && !validateUTR(utr) && (
            <Text style={[styles.utrError, { color: colors.danger }]}>{M.invalidUtr}</Text>
          )}
        </View>
      </ScrollView>

      {/* Submit */}
      <View style={[styles.bottomBar, { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom: insets.bottom + 8 }]}>
        <TouchableOpacity
          style={[styles.submitBtn, { backgroundColor: colors.primary }, (submitting || !utr) && { opacity: 0.6 }]}
          onPress={handleSubmit}
          disabled={submitting || !utr.trim()}
          activeOpacity={0.8}
        >
          {submitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <MaterialCommunityIcons name="check-circle-outline" size={22} color="#fff" />
              <Text style={styles.submitBtnText}>{M.verifyAndSubmit}</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  propBanner: { padding: 16, gap: 4 },
  propName: { color: '#fff', fontSize: 18, fontWeight: '800' },
  propNum: { color: 'rgba(255,255,255,0.85)', fontSize: 13 },
  amountCard: { margin: 16, borderRadius: 14, borderWidth: 1, padding: 16, gap: 10, marginBottom: 8 },
  amountRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  amountLabel: { fontSize: 13 },
  amountValue: { fontSize: 16, fontWeight: '700' },
  amountDivider: { height: 1, marginVertical: 4 },
  totalLabel: { fontSize: 15, fontWeight: '700' },
  totalValue: { fontSize: 22, fontWeight: '800' },
  qrCard: { marginHorizontal: 16, borderRadius: 14, borderWidth: 1, padding: 16, alignItems: 'center', gap: 12, marginBottom: 12 },
  qrTitle: { fontSize: 15, fontWeight: '700' },
  qrFrame: { borderWidth: 3, borderRadius: 12, padding: 8 },
  qrImage: { width: 180, height: 180 },
  timerBox: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20 },
  timerText: { fontSize: 14, fontWeight: '700' },
  qrDesc: { fontSize: 13, textAlign: 'center' },
  upiRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  upiId: { flex: 1, fontSize: 14, fontWeight: '600' },
  utrCard: { marginHorizontal: 16, borderRadius: 14, borderWidth: 1, padding: 16, gap: 8, marginBottom: 16 },
  utrTitle: { fontSize: 15, fontWeight: '700' },
  utrDesc: { fontSize: 12 },
  utrInput: { borderRadius: 10, borderWidth: 1.5, paddingHorizontal: 14, paddingVertical: 14, fontSize: 16, letterSpacing: 1.5, textAlign: 'center' },
  utrError: { fontSize: 12 },
  bottomBar: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 16, borderTopWidth: 1 },
  submitBtn: { borderRadius: 14, paddingVertical: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  submitBtnText: { color: '#fff', fontSize: 17, fontWeight: '700' },
});
