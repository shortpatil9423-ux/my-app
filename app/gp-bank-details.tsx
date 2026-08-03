/**
 * ग्रामपंचायत बँक तपशील स्क्रीन
 * Gramsevak: enter/edit → freeze. After freeze: request change (goes to super_admin).
 */
import React, { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  Alert, TextInput, ActivityIndicator, Platform,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/contexts/AuthContext';
import {
  getGPBankDetails, saveGPBankDetails, freezeGPBankDetails, requestGPBankDetailsChange,
} from '@/lib/gpBankStorage';
import type { GPBankDetails } from '@/types';

export default function GPBankDetailsScreen() {
  const colors  = useColors();
  const insets  = useSafeAreaInsets();
  const { user } = useAuth();
  const topPad  = Platform.OS === 'web' ? 67 : insets.top;

  const [details, setDetails]   = useState<GPBankDetails | null>(null);
  const [loading, setLoading]   = useState(true);
  const [saving, setSaving]     = useState(false);
  const [editMode, setEditMode] = useState(false);

  // Form fields
  const [acctNo, setAcctNo]   = useState('');
  const [bankNm, setBankNm]   = useState('');
  const [ifsc, setIfsc]       = useState('');

  const gpId = user?.gramPanchayatId ?? 'gp_demo';

  const load = useCallback(async () => {
    setLoading(true);
    const d = await getGPBankDetails(gpId);
    setDetails(d);
    if (d) { setAcctNo(d.accountNumber); setBankNm(d.bankName); setIfsc(d.ifscCode); }
    setLoading(false);
  }, [gpId]);

  React.useEffect(() => { load(); }, [load]);

  // ── Validation ─────────────────────────────────────────────────────────────
  function validate(): boolean {
    if (!acctNo.trim()) { Alert.alert('त्रुटी', 'खाते क्रमांक रिकामा असू शकत नाही.'); return false; }
    if (!/^\d{9,18}$/.test(acctNo.trim())) { Alert.alert('त्रुटी', 'खाते क्रमांक ९ ते १८ अंकांचा असावा.'); return false; }
    if (!bankNm.trim()) { Alert.alert('त्रुटी', 'बँकेचे नांव रिकामे असू शकत नाही.'); return false; }
    if (!ifsc.trim()) { Alert.alert('त्रुटी', 'IFSC कोड रिकामा असू शकत नाही.'); return false; }
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc.trim().toUpperCase())) {
      Alert.alert('त्रुटी', 'IFSC कोड चुकीचा आहे. (उदा: SBIN0001234)'); return false;
    }
    return true;
  }

  // ── Save (not frozen) ───────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!validate()) return;
    setSaving(true);
    const res = await saveGPBankDetails(gpId, { accountNumber: acctNo, bankName: bankNm, ifscCode: ifsc }, user?.id ?? '');
    setSaving(false);
    if (!res.success) { Alert.alert('त्रुटी', res.message); return; }
    Alert.alert('यशस्वी', 'बँक तपशील जतन झाले!');
    setEditMode(false);
    load();
  };

  // ── Freeze ──────────────────────────────────────────────────────────────────
  const handleFreeze = () => {
    Alert.alert(
      'बँक तपशील फ्रीज करा',
      'एकदा फ्रीज केल्यानंतर बदल करण्यासाठी सुपर अॅडमिनची परवानगी लागेल. फ्रीज करायचे का?',
      [
        { text: 'रद्द करा', style: 'cancel' },
        {
          text: 'फ्रीज करा',
          style: 'destructive',
          onPress: async () => {
            setSaving(true);
            const res = await freezeGPBankDetails(gpId, user?.id ?? '', user?.name ?? '');
            setSaving(false);
            if (!res.success) { Alert.alert('त्रुटी', res.message); return; }
            Alert.alert('फ्रीज झाले', 'ग्रामपंचायत बँक तपशील फ्रीज झाले आहेत.');
            load();
          },
        },
      ],
    );
  };

  // ── Request change (frozen) ─────────────────────────────────────────────────
  const handleRequestChange = () => {
    if (!validate()) return;
    Alert.alert(
      'बदल विनंती',
      'हे नवीन बँक तपशील सुपर अॅडमिनकडे मंजुरीसाठी पाठवले जातील.',
      [
        { text: 'रद्द करा', style: 'cancel' },
        {
          text: 'विनंती पाठवा',
          onPress: async () => {
            setSaving(true);
            const res = await requestGPBankDetailsChange(
              gpId, { accountNumber: acctNo, bankName: bankNm, ifscCode: ifsc },
              user?.id ?? '', user?.name ?? '',
            );
            setSaving(false);
            if (!res.success) { Alert.alert('त्रुटी', res.message); return; }
            Alert.alert('विनंती पाठवली', 'सुपर अॅडमिन मंजुरी दिल्यानंतर तपशील अपडेट होतील.');
            setEditMode(false);
            load();
          },
        },
      ],
    );
  };

  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={[styles.header, { backgroundColor: colors.primary, paddingTop: topPad + 8 }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <MaterialCommunityIcons name="arrow-left" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>ग्रामपंचायत बँक तपशील</Text>
        </View>
        <View style={styles.center}><ActivityIndicator size="large" color={colors.primary} /></View>
      </View>
    );
  }

  const isFrozen = details?.isFrozen ?? false;
  const hasPending = !!details?.pendingChange;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.primary, paddingTop: topPad + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>ग्रामपंचायत बँक तपशील</Text>
        {isFrozen && (
          <View style={styles.frozenBadge}>
            <MaterialCommunityIcons name="lock" size={13} color="#fff" />
            <Text style={styles.frozenBadgeTxt}>फ्रीज</Text>
          </View>
        )}
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 100 }}>

        {/* GP Info */}
        <View style={[styles.gpCard, { backgroundColor: colors.accent, borderColor: colors.border }]}>
          <MaterialCommunityIcons name="home-city-outline" size={20} color={colors.primary} />
          <Text style={[styles.gpName, { color: colors.primary }]}>{user?.gramPanchayatName}</Text>
        </View>

        {/* Pending change notice */}
        {hasPending && (
          <View style={[styles.noticeCard, { backgroundColor: '#FFF3E0', borderColor: '#FF9800' }]}>
            <MaterialCommunityIcons name="clock-outline" size={20} color="#E65100" />
            <View style={{ flex: 1 }}>
              <Text style={[styles.noticeTitle, { color: '#E65100' }]}>बदल विनंती प्रलंबित</Text>
              <Text style={[styles.noticeDesc, { color: '#BF360C' }]}>
                {details!.pendingChange!.requestedByName} यांनी {details!.pendingChange!.requestedAt} रोजी बदल विनंती केली.{'\n'}
                सुपर अॅडमिन मंजुरी देईपर्यंत जुने तपशील वापरले जातात.
              </Text>
            </View>
          </View>
        )}

        {/* Freeze notice */}
        {isFrozen && !editMode && !hasPending && (
          <View style={[styles.noticeCard, { backgroundColor: '#E8F5E9', borderColor: '#4CAF50' }]}>
            <MaterialCommunityIcons name="lock-check" size={20} color="#2E7D32" />
            <View style={{ flex: 1 }}>
              <Text style={[styles.noticeTitle, { color: '#2E7D32' }]}>बँक तपशील फ्रीज आहेत</Text>
              <Text style={[styles.noticeDesc, { color: '#388E3C' }]}>
                {details!.frozenByName} यांनी {details!.frozenAt} रोजी फ्रीज केले.{'\n'}
                बदल करण्यासाठी सुपर अॅडमिनची परवानगी लागेल.
              </Text>
            </View>
          </View>
        )}

        {/* Details card */}
        <View style={[styles.detailsCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>बँक खाते माहिती</Text>

          {/* Account Number */}
          <View style={styles.field}>
            <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>खाते क्रमांक</Text>
            {editMode ? (
              <TextInput
                style={[styles.input, { backgroundColor: colors.input, borderColor: colors.border, color: colors.foreground }]}
                value={acctNo} onChangeText={setAcctNo}
                placeholder="बँक खाते क्रमांक" placeholderTextColor={colors.mutedForeground}
                keyboardType="numeric" maxLength={18}
              />
            ) : (
              <Text style={[styles.fieldValue, { color: details ? colors.foreground : colors.mutedForeground }]}>
                {details?.accountNumber || 'अद्याप भरलेले नाही'}
              </Text>
            )}
          </View>

          {/* Bank Name */}
          <View style={styles.field}>
            <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>बँकेचे नांव</Text>
            {editMode ? (
              <TextInput
                style={[styles.input, { backgroundColor: colors.input, borderColor: colors.border, color: colors.foreground }]}
                value={bankNm} onChangeText={setBankNm}
                placeholder="उदा: स्टेट बँक ऑफ इंडिया" placeholderTextColor={colors.mutedForeground}
              />
            ) : (
              <Text style={[styles.fieldValue, { color: details ? colors.foreground : colors.mutedForeground }]}>
                {details?.bankName || 'अद्याप भरलेले नाही'}
              </Text>
            )}
          </View>

          {/* IFSC */}
          <View style={[styles.field, { borderBottomWidth: 0 }]}>
            <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>IFSC कोड</Text>
            {editMode ? (
              <TextInput
                style={[styles.input, { backgroundColor: colors.input, borderColor: colors.border, color: colors.foreground }]}
                value={ifsc} onChangeText={t => setIfsc(t.toUpperCase())}
                placeholder="उदा: SBIN0001234" placeholderTextColor={colors.mutedForeground}
                autoCapitalize="characters" maxLength={11}
              />
            ) : (
              <Text style={[styles.fieldValue, { color: details ? colors.foreground : colors.mutedForeground }]}>
                {details?.ifscCode || 'अद्याप भरलेले नाही'}
              </Text>
            )}
          </View>
        </View>

        {/* Actions */}
        {saving ? (
          <View style={styles.center}><ActivityIndicator color={colors.primary} /></View>
        ) : editMode ? (
          <>
            {/* Save / Cancel in edit mode */}
            {isFrozen ? (
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: '#FF9800' }]}
                onPress={handleRequestChange} activeOpacity={0.8}
              >
                <MaterialCommunityIcons name="send-outline" size={20} color="#fff" />
                <Text style={styles.actionBtnTxt}>बदल विनंती पाठवा</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: colors.primary }]}
                onPress={handleSave} activeOpacity={0.8}
              >
                <MaterialCommunityIcons name="content-save-outline" size={20} color="#fff" />
                <Text style={styles.actionBtnTxt}>जतन करा</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.outlineBtn, { borderColor: colors.border }]}
              onPress={() => { setEditMode(false); if (details) { setAcctNo(details.accountNumber); setBankNm(details.bankName); setIfsc(details.ifscCode); } }}
              activeOpacity={0.8}
            >
              <Text style={[styles.outlineBtnTxt, { color: colors.foreground }]}>रद्द करा</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            {!hasPending && (
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: colors.primary }]}
                onPress={() => setEditMode(true)} activeOpacity={0.8}
              >
                <MaterialCommunityIcons name="pencil-outline" size={20} color="#fff" />
                <Text style={styles.actionBtnTxt}>{isFrozen ? 'बदल विनंती करा' : (details ? 'संपादित करा' : 'तपशील भरा')}</Text>
              </TouchableOpacity>
            )}
            {!isFrozen && details?.accountNumber && (
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: '#E53935' }]}
                onPress={handleFreeze} activeOpacity={0.8}
              >
                <MaterialCommunityIcons name="lock-outline" size={20} color="#fff" />
                <Text style={styles.actionBtnTxt}>बँक तपशील फ्रीज करा</Text>
              </TouchableOpacity>
            )}
          </>
        )}

        {/* Info note */}
        <View style={[styles.infoNote, { backgroundColor: colors.muted }]}>
          <MaterialCommunityIcons name="information-outline" size={16} color={colors.mutedForeground} />
          <Text style={[styles.infoNoteText, { color: colors.mutedForeground }]}>
            फ्रीज केल्यानंतर बँक तपशील बदलण्यासाठी सुपर अॅडमिनची मंजुरी आवश्यक असेल.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 16, gap: 12 },
  headerTitle: { flex: 1, color: '#fff', fontSize: 20, fontWeight: '800' },
  backBtn: { padding: 4 },
  frozenBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.25)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  frozenBadgeTxt: { color: '#fff', fontSize: 12, fontWeight: '700' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  gpCard: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 10, borderWidth: 1, padding: 14, marginBottom: 12 },
  gpName: { fontSize: 15, fontWeight: '700' },
  noticeCard: { flexDirection: 'row', gap: 12, borderRadius: 10, borderWidth: 1, padding: 14, marginBottom: 12, alignItems: 'flex-start' },
  noticeTitle: { fontSize: 14, fontWeight: '700', marginBottom: 2 },
  noticeDesc: { fontSize: 13, lineHeight: 18 },
  detailsCard: { borderRadius: 12, borderWidth: 1, padding: 16, marginBottom: 16 },
  sectionTitle: { fontSize: 16, fontWeight: '800', marginBottom: 12 },
  field: { paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#e0e0e0', gap: 4 },
  fieldLabel: { fontSize: 12, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  fieldValue: { fontSize: 16, fontWeight: '600' },
  input: { borderRadius: 10, borderWidth: 1, padding: 12, fontSize: 16, marginTop: 4 },
  actionBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 14, paddingVertical: 16, marginBottom: 10 },
  actionBtnTxt: { color: '#fff', fontSize: 16, fontWeight: '700' },
  outlineBtn: { borderRadius: 14, borderWidth: 1, paddingVertical: 16, alignItems: 'center', marginBottom: 10 },
  outlineBtnTxt: { fontSize: 16, fontWeight: '600' },
  infoNote: { flexDirection: 'row', gap: 8, borderRadius: 10, padding: 12, alignItems: 'flex-start', marginTop: 4 },
  infoNoteText: { flex: 1, fontSize: 12, lineHeight: 18 },
});
