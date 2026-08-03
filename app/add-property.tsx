/**
 * add-property.tsx — ग्रामसेवक: नवीन मालमत्ताधारक नोंद
 */
import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  TextInput, Alert, ActivityIndicator, Platform,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { getProperties, saveProperty, generateId, formatCurrency } from '@/lib/storage';
import type { Property } from '@/types';

// ── Config ─────────────────────────────────────────────────────────────────
const TAX_DEFS = [
  { label: 'घरपट्टी',           prevKey: 'prevHouseTax',        currKey: 'currHouseTax' },
  { label: 'दिवाबत्ती',         prevKey: 'prevLightTax',        currKey: 'currLightTax' },
  { label: 'आरोग्य कर',         prevKey: 'prevHealthTax',       currKey: 'currHealthTax' },
  { label: 'सामान्य पाणीपट्टी', prevKey: 'prevWaterTax',        currKey: 'currWaterTax' },
  { label: 'विशेष पाणीपट्टी',   prevKey: 'prevSpecialWaterTax', currKey: 'currSpecialWaterTax' },
];

const WARDS = ['वार्ड १','वार्ड २','वार्ड ३','वार्ड ४','वार्ड ५','वार्ड ६','वार्ड ७','वार्ड ८','वार्ड ९','वार्ड १०'];
const HOUSE_TYPES = ['निवासी घर','दुकान / व्यावसायिक','शेत / कृषी','औद्योगिक','इतर'];

type FieldErrors = Record<string, string>;

export default function AddPropertyScreen() {
  const colors  = useColors();
  const insets  = useSafeAreaInsets();
  const topPad  = Platform.OS === 'web' ? 67 : insets.top;
  const [saving, setSaving] = useState(false);
  const [propCount, setPropCount] = useState(0);

  // ── Form state ────────────────────────────────────────────────────────────
  const [propNum,    setPropNum]    = useState('');
  const [ownerName,  setOwnerName]  = useState('');
  const [ownerMobile,setOwnerMobile]= useState('');
  const [address,    setAddress]    = useState('');
  const [ward,       setWard]       = useState('');
  const [houseType,  setHouseType]  = useState('');
  const [taxes,      setTaxes]      = useState<Record<string, string>>({});
  const [penalty,    setPenalty]    = useState('');
  const [errors,     setErrors]     = useState<FieldErrors>({});

  // ── Auto-suggest property number ─────────────────────────────────────────
  useEffect(() => {
    getProperties().then(props => {
      const n = props.length + 1;
      setPropCount(n);
      setPropNum(`PAH-${String(n).padStart(3, '0')}-2025`);
    });
  }, []);

  const setTax = (key: string, val: string) => {
    if (val !== '' && !/^\d*\.?\d{0,2}$/.test(val)) return;
    setTaxes(p => ({ ...p, [key]: val }));
    setErrors(p => { const n = { ...p }; delete n[key]; return n; });
  };

  // ── Computed totals ───────────────────────────────────────────────────────
  const totalDemand =
    TAX_DEFS.reduce((s, t) =>
      s + (parseFloat(taxes[t.prevKey] ?? '0') || 0) + (parseFloat(taxes[t.currKey] ?? '0') || 0), 0
    ) + (parseFloat(penalty) || 0);

  // ── Validation ────────────────────────────────────────────────────────────
  const validate = (): boolean => {
    const errs: FieldErrors = {};
    if (!propNum.trim())    errs.propNum    = 'मालमत्ता क्रमांक आवश्यक';
    if (!ownerName.trim())  errs.ownerName  = 'मालकाचे नाव आवश्यक';
    if (!ownerMobile.trim() || ownerMobile.length < 10) errs.ownerMobile = '१० अंकी मोबाइल नंबर आवश्यक';
    if (!address.trim())    errs.address    = 'पत्ता आवश्यक';
    if (!ward)              errs.ward       = 'वार्ड निवडा';
    if (!houseType)         errs.houseType  = 'मालमत्ता प्रकार निवडा';
    if (totalDemand === 0)  errs.totalDemand = 'किमान एक कर रकमे भरा';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  // ── Submit ────────────────────────────────────────────────────────────────
  const handleSubmit = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      const td = totalDemand;
      const property: Property = {
        id: generateId(),
        propertyNumber: propNum.trim(),
        ownerName: ownerName.trim(),
        ownerMobile: ownerMobile.trim(),
        address: address.trim(),
        ward,
        houseType,
        prevHouseTax:        parseFloat(taxes['prevHouseTax']        ?? '0') || 0,
        currHouseTax:        parseFloat(taxes['currHouseTax']        ?? '0') || 0,
        prevLightTax:        parseFloat(taxes['prevLightTax']        ?? '0') || 0,
        currLightTax:        parseFloat(taxes['currLightTax']        ?? '0') || 0,
        prevHealthTax:       parseFloat(taxes['prevHealthTax']       ?? '0') || 0,
        currHealthTax:       parseFloat(taxes['currHealthTax']       ?? '0') || 0,
        prevWaterTax:        parseFloat(taxes['prevWaterTax']        ?? '0') || 0,
        currWaterTax:        parseFloat(taxes['currWaterTax']        ?? '0') || 0,
        prevSpecialWaterTax: parseFloat(taxes['prevSpecialWaterTax'] ?? '0') || 0,
        currSpecialWaterTax: parseFloat(taxes['currSpecialWaterTax'] ?? '0') || 0,
        penalty: parseFloat(penalty) || 0,
        totalDemand: td,
        totalPaid: 0,
        pendingAmount: td,
        status: 'active',
      };
      await saveProperty(property);
      Alert.alert('✅ नोंद झाली', `मालमत्ता ${propNum} यशस्वीरित्या नोंदवण्यात आली.`, [
        { text: 'ठीक आहे', onPress: () => router.back() },
      ]);
    } catch (e) {
      Alert.alert('त्रुटी', `मालमत्ता जतन करताना समस्या: ${String(e)}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: '#2E7D32', paddingTop: topPad + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#fff" />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.headerTitle}>नवीन मालमत्ता नोंद</Text>
          <Text style={styles.headerSub}>नवीन मालमत्ताधारकाची नोंद करा</Text>
        </View>
        <View style={[styles.headerBadge]}>
          <Text style={styles.headerBadgeText}>#{propCount + 1}</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 100 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* ── मालमत्ता माहिती ─────────────────────────────────────────── */}
        <SectionTitle title="मालमत्ता माहिती" icon="home-city-outline" colors={colors} />
        <Card colors={colors}>
          <Field label="मालमत्ता क्रमांक *" error={errors.propNum} colors={colors}>
            <TextInput style={inputStyle(colors)} value={propNum} onChangeText={v => { setPropNum(v); setErrors(p => ({ ...p, propNum: '' })); }}
              placeholder="PAH-001-2025" placeholderTextColor={colors.mutedForeground} />
          </Field>
          <Field label="मालकाचे नाव *" error={errors.ownerName} colors={colors}>
            <TextInput style={inputStyle(colors)} value={ownerName} onChangeText={v => { setOwnerName(v); setErrors(p => ({ ...p, ownerName: '' })); }}
              placeholder="पूर्ण नाव" placeholderTextColor={colors.mutedForeground} />
          </Field>
          <Field label="मोबाइल नंबर *" error={errors.ownerMobile} colors={colors}>
            <TextInput style={inputStyle(colors)} value={ownerMobile} onChangeText={v => { setOwnerMobile(v); setErrors(p => ({ ...p, ownerMobile: '' })); }}
              placeholder="१०-अंकी नंबर" keyboardType="phone-pad" maxLength={10} placeholderTextColor={colors.mutedForeground} />
          </Field>
          <Field label="पत्ता *" error={errors.address} colors={colors}>
            <TextInput style={[inputStyle(colors), { minHeight: 60, textAlignVertical: 'top' }]} value={address}
              onChangeText={v => { setAddress(v); setErrors(p => ({ ...p, address: '' })); }}
              placeholder="मु.पो. / गाव / तालुका" placeholderTextColor={colors.mutedForeground} multiline />
          </Field>

          {/* Ward picker */}
          <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>वार्ड *</Text>
          {errors.ward ? <Text style={styles.errorText}>{errors.ward}</Text> : null}
          <View style={styles.chipRow}>
            {WARDS.map(w => (
              <TouchableOpacity key={w}
                style={[styles.chip, { borderColor: colors.border, backgroundColor: ward === w ? '#2E7D32' : colors.muted }]}
                onPress={() => { setWard(w); setErrors(p => ({ ...p, ward: '' })); }}
              >
                <Text style={[styles.chipText, { color: ward === w ? '#fff' : colors.foreground }]}>{w}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* House type picker */}
          <Text style={[styles.fieldLabel, { color: colors.mutedForeground, marginTop: 12 }]}>मालमत्ता प्रकार *</Text>
          {errors.houseType ? <Text style={styles.errorText}>{errors.houseType}</Text> : null}
          <View style={styles.chipRow}>
            {HOUSE_TYPES.map(h => (
              <TouchableOpacity key={h}
                style={[styles.chip, { borderColor: colors.border, backgroundColor: houseType === h ? '#2E7D32' : colors.muted }]}
                onPress={() => { setHouseType(h); setErrors(p => ({ ...p, houseType: '' })); }}
              >
                <Text style={[styles.chipText, { color: houseType === h ? '#fff' : colors.foreground }]}>{h}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </Card>

        {/* ── कर आकारणी ──────────────────────────────────────────────── */}
        <SectionTitle title="कर आकारणी" icon="currency-inr" colors={colors} />
        {errors.totalDemand ? (
          <Text style={[styles.errorText, { marginBottom: 8 }]}>{errors.totalDemand}</Text>
        ) : null}
        <Card colors={colors}>
          {/* Table header */}
          <View style={[styles.taxHeader, { borderBottomColor: colors.border }]}>
            <Text style={[styles.taxHeaderCell, styles.taxHeaderLabel, { color: colors.mutedForeground }]}>कर प्रकार</Text>
            <Text style={[styles.taxHeaderCell, { color: colors.mutedForeground }]}>मागील (₹)</Text>
            <Text style={[styles.taxHeaderCell, { color: colors.mutedForeground }]}>चालू (₹)</Text>
          </View>

          {TAX_DEFS.map(t => (
            <View key={t.label} style={[styles.taxRow, { borderBottomColor: colors.border }]}>
              <Text style={[styles.taxLabel, { color: colors.foreground }]}>{t.label}</Text>
              <TextInput
                style={[styles.taxInput, { borderColor: colors.border, backgroundColor: colors.input, color: colors.foreground }]}
                value={taxes[t.prevKey] ?? ''}
                onChangeText={v => setTax(t.prevKey, v)}
                keyboardType="numeric" placeholder="0" placeholderTextColor={colors.mutedForeground}
              />
              <TextInput
                style={[styles.taxInput, { borderColor: colors.border, backgroundColor: colors.input, color: colors.foreground }]}
                value={taxes[t.currKey] ?? ''}
                onChangeText={v => setTax(t.currKey, v)}
                keyboardType="numeric" placeholder="0" placeholderTextColor={colors.mutedForeground}
              />
            </View>
          ))}

          {/* Penalty */}
          <View style={[styles.taxRow, { borderBottomColor: 'transparent' }]}>
            <Text style={[styles.taxLabel, { color: '#E65100' }]}>दंड</Text>
            <View style={{ flex: 1 }} />
            <TextInput
              style={[styles.taxInput, { borderColor: '#FFB74D', backgroundColor: colors.input, color: '#E65100' }]}
              value={penalty}
              onChangeText={v => { if (v === '' || /^\d*\.?\d{0,2}$/.test(v)) setPenalty(v); }}
              keyboardType="numeric" placeholder="0" placeholderTextColor="#FFCC80"
            />
          </View>

          {/* Total */}
          <View style={[styles.totalRow, { borderTopColor: '#2E7D32' }]}>
            <Text style={styles.totalLabel}>एकूण मागणी</Text>
            <Text style={styles.totalValue}>{formatCurrency(totalDemand)}</Text>
          </View>
        </Card>

        {/* Info note */}
        <View style={[styles.noteBox, { backgroundColor: '#E8F5E9', borderColor: '#A5D6A7' }]}>
          <MaterialCommunityIcons name="information-outline" size={16} color="#2E7D32" />
          <Text style={[styles.noteText, { color: '#1B5E20' }]}>
            एकूण थकबाकी ({formatCurrency(totalDemand)}) आपोआप सेट होईल. मालमत्ता नोंद झाल्यावर कर्मचाऱ्याद्वारे वसुली सुरू होईल.
          </Text>
        </View>
      </ScrollView>

      {/* Submit */}
      <View style={[styles.bottomBar, { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom: insets.bottom + 8 }]}>
        <TouchableOpacity style={styles.cancelBtn} onPress={() => router.back()}>
          <Text style={[styles.cancelText, { color: colors.mutedForeground }]}>रद्द करा</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.submitBtn, { backgroundColor: '#2E7D32', opacity: saving ? 0.7 : 1 }]}
          onPress={handleSubmit}
          disabled={saving}
        >
          {saving
            ? <ActivityIndicator size="small" color="#fff" />
            : <MaterialCommunityIcons name="content-save-outline" size={20} color="#fff" />}
          <Text style={styles.submitText}>{saving ? 'जतन होत आहे…' : 'मालमत्ता नोंदवा'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ── Sub-components ──────────────────────────────────────────────────────────
function SectionTitle({ title, icon, colors }: { title: string; icon: string; colors: any }) {
  return (
    <View style={styles.sectionTitleRow}>
      <MaterialCommunityIcons name={icon as any} size={16} color="#2E7D32" />
      <Text style={[styles.sectionTitleText, { color: colors.mutedForeground }]}>{title}</Text>
    </View>
  );
}
function Card({ children, colors }: { children: React.ReactNode; colors: any }) {
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      {children}
    </View>
  );
}
function Field({ label, error, colors, children }: { label: string; error?: string; colors: any; children: React.ReactNode }) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>{label}</Text>
      {children}
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}
function inputStyle(colors: any) {
  return {
    borderWidth: 1 as const,
    borderRadius: 10 as const,
    borderColor: colors.border,
    backgroundColor: colors.input,
    color: colors.foreground,
    paddingHorizontal: 12 as const,
    paddingVertical: 10 as const,
    fontSize: 14 as const,
  };
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 14 },
  headerTitle: { color: '#fff', fontSize: 18, fontWeight: '800' },
  headerSub: { color: 'rgba(255,255,255,0.8)', fontSize: 12 },
  headerBadge: { backgroundColor: 'rgba(255,255,255,0.25)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  headerBadgeText: { color: '#fff', fontWeight: '700', fontSize: 12 },

  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 16, marginBottom: 8 },
  sectionTitleText: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8 },

  card: { borderRadius: 14, borderWidth: 1, padding: 14, marginBottom: 4 },
  fieldWrap: { marginBottom: 12 },
  fieldLabel: { fontSize: 12, fontWeight: '600', marginBottom: 6 },
  errorText: { color: '#C62828', fontSize: 11, marginTop: 3 },

  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 4 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1 },
  chipText: { fontSize: 12, fontWeight: '600' },

  taxHeader: { flexDirection: 'row', paddingBottom: 8, marginBottom: 4, borderBottomWidth: 1 },
  taxHeaderCell: { flex: 1, fontSize: 10, fontWeight: '700', textAlign: 'center', textTransform: 'uppercase' },
  taxHeaderLabel: { flex: 1.4, textAlign: 'left' },
  taxRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, gap: 6 },
  taxLabel: { flex: 1.4, fontSize: 13, fontWeight: '600' },
  taxInput: { flex: 1, borderWidth: 1, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 6, fontSize: 13, textAlign: 'right' },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 10, marginTop: 6, borderTopWidth: 2 },
  totalLabel: { fontSize: 14, fontWeight: '800', color: '#2E7D32' },
  totalValue: { fontSize: 16, fontWeight: '900', color: '#2E7D32' },

  noteBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderRadius: 10, borderWidth: 1, padding: 12, marginTop: 8, marginBottom: 4 },
  noteText: { flex: 1, fontSize: 12, lineHeight: 17 },

  bottomBar: { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', padding: 12, borderTopWidth: 1, gap: 10 },
  cancelBtn: { paddingHorizontal: 16, paddingVertical: 14, borderRadius: 12, justifyContent: 'center' },
  cancelText: { fontSize: 14, fontWeight: '600' },
  submitBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 14 },
  submitText: { color: '#fff', fontSize: 15, fontWeight: '700' },
});
