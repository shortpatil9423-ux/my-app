/**
 * edit-property.tsx — ग्रामसेवक: कर आकारणी दुरुस्ती
 * Receives `id` param via router; loads property, allows editing all tax demands.
 */
import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  TextInput, Alert, ActivityIndicator, Platform,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { getPropertyById, updateProperty, formatCurrency } from '@/lib/storage';
import type { Property } from '@/types';

// ── Config ─────────────────────────────────────────────────────────────────
const TAX_DEFS = [
  { label: 'घरपट्टी',           prevKey: 'prevHouseTax'        as keyof Property, currKey: 'currHouseTax'        as keyof Property },
  { label: 'दिवाबत्ती',         prevKey: 'prevLightTax'        as keyof Property, currKey: 'currLightTax'        as keyof Property },
  { label: 'आरोग्य कर',         prevKey: 'prevHealthTax'       as keyof Property, currKey: 'currHealthTax'       as keyof Property },
  { label: 'सामान्य पाणीपट्टी', prevKey: 'prevWaterTax'        as keyof Property, currKey: 'currWaterTax'        as keyof Property },
  { label: 'विशेष पाणीपट्टी',   prevKey: 'prevSpecialWaterTax' as keyof Property, currKey: 'currSpecialWaterTax' as keyof Property },
];

const WARDS = ['वार्ड १','वार्ड २','वार्ड ३','वार्ड ४','वार्ड ५','वार्ड ६','वार्ड ७','वार्ड ८','वार्ड ९','वार्ड १०'];

export default function EditPropertyScreen() {
  const colors  = useColors();
  const insets  = useSafeAreaInsets();
  const topPad  = Platform.OS === 'web' ? 67 : insets.top;
  const { id }  = useLocalSearchParams<{ id: string }>();

  const [property, setProperty]   = useState<Property | null>(null);
  const [loading,  setLoading]    = useState(true);
  const [saving,   setSaving]     = useState(false);

  // Editable basic info
  const [ownerName,  setOwnerName]   = useState('');
  const [ownerMobile,setOwnerMobile] = useState('');
  const [address,    setAddress]     = useState('');
  const [ward,       setWard]        = useState('');

  // Tax fields: stored as string for TextInput
  const [taxes,   setTaxes]   = useState<Record<string, string>>({});
  const [penalty, setPenalty] = useState('');

  // ── Load ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!id) return;
    getPropertyById(id).then(p => {
      if (!p) { setLoading(false); return; }
      setProperty(p);
      setOwnerName(p.ownerName);
      setOwnerMobile(p.ownerMobile);
      setAddress(p.address);
      setWard(p.ward);
      const t: Record<string, string> = {};
      TAX_DEFS.forEach(d => {
        t[d.prevKey as string] = String((p as any)[d.prevKey] || '');
        t[d.currKey as string] = String((p as any)[d.currKey] || '');
      });
      setTaxes(t);
      setPenalty(String(p.penalty || ''));
      setLoading(false);
    });
  }, [id]);

  const setTax = (key: string, val: string) => {
    if (val !== '' && !/^\d*\.?\d{0,2}$/.test(val)) return;
    setTaxes(p => ({ ...p, [key]: val }));
  };

  // ── Computed totals ───────────────────────────────────────────────────────
  const newTotalDemand =
    TAX_DEFS.reduce((s, t) =>
      s + (parseFloat(taxes[t.prevKey as string] ?? '0') || 0)
        + (parseFloat(taxes[t.currKey as string] ?? '0') || 0), 0
    ) + (parseFloat(penalty) || 0);

  const newPendingAmount = Math.max(0, newTotalDemand - (property?.totalPaid ?? 0));

  // ── Submit ────────────────────────────────────────────────────────────────
  const handleSubmit = async () => {
    if (!property) return;
    if (!ownerName.trim()) { Alert.alert('त्रुटी', 'मालकाचे नाव आवश्यक'); return; }
    if (newTotalDemand === 0) { Alert.alert('त्रुटी', 'किमान एक कर रकमे भरा'); return; }

    setSaving(true);
    try {
      const updates: Partial<Property> = {
        ownerName: ownerName.trim(),
        ownerMobile: ownerMobile.trim(),
        address: address.trim(),
        ward,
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
        totalDemand: newTotalDemand,
        pendingAmount: newPendingAmount,
      };
      await updateProperty(property.id, updates);
      Alert.alert(
        '✅ दुरुस्ती झाली',
        `${property.propertyNumber} — कर आकारणी अद्ययावत झाली.\nनवीन थकबाकी: ${formatCurrency(newPendingAmount)}`,
        [{ text: 'ठीक आहे', onPress: () => router.back() }],
      );
    } catch (e) {
      Alert.alert('त्रुटी', `अद्ययावत करताना समस्या: ${String(e)}`);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color="#E65100" />
      </View>
    );
  }
  if (!property) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <MaterialCommunityIcons name="home-alert-outline" size={48} color={colors.mutedForeground} />
        <Text style={[styles.errorMsg, { color: colors.mutedForeground }]}>मालमत्ता सापडली नाही</Text>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={{ color: '#E65100', fontWeight: '700', marginTop: 8 }}>← मागे जा</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: '#E65100', paddingTop: topPad + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#fff" />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.headerTitle}>कर आकारणी दुरुस्ती</Text>
          <Text style={styles.headerSub}>{property.propertyNumber} · {property.ownerName}</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 100 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Property number (read-only) */}
        <View style={[styles.propNumBox, { backgroundColor: '#FBE9E7', borderColor: '#FFCCBC' }]}>
          <MaterialCommunityIcons name="home-city-outline" size={18} color="#E65100" />
          <View>
            <Text style={styles.propNumLabel}>मालमत्ता क्रमांक (बदलता येत नाही)</Text>
            <Text style={styles.propNumValue}>{property.propertyNumber}</Text>
          </View>
        </View>

        {/* ── मालक माहिती ──────────────────────────────────────────── */}
        <SectionTitle title="मालक माहिती" icon="account-outline" color="#E65100" colors={colors} />
        <Card colors={colors}>
          <Field label="मालकाचे नाव *" colors={colors}>
            <TextInput style={inputStyle(colors)} value={ownerName} onChangeText={setOwnerName}
              placeholder="पूर्ण नाव" placeholderTextColor={colors.mutedForeground} />
          </Field>
          <Field label="मोबाइल" colors={colors}>
            <TextInput style={inputStyle(colors)} value={ownerMobile} onChangeText={setOwnerMobile}
              keyboardType="phone-pad" maxLength={10} placeholder="१०-अंकी नंबर" placeholderTextColor={colors.mutedForeground} />
          </Field>
          <Field label="पत्ता" colors={colors}>
            <TextInput style={[inputStyle(colors), { minHeight: 55, textAlignVertical: 'top' }]}
              value={address} onChangeText={setAddress} multiline
              placeholder="मु.पो. / गाव" placeholderTextColor={colors.mutedForeground} />
          </Field>

          {/* Ward */}
          <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>वार्ड</Text>
          <View style={styles.chipRow}>
            {WARDS.map(w => (
              <TouchableOpacity key={w}
                style={[styles.chip, { borderColor: colors.border, backgroundColor: ward === w ? '#E65100' : colors.muted }]}
                onPress={() => setWard(w)}
              >
                <Text style={[styles.chipText, { color: ward === w ? '#fff' : colors.foreground }]}>{w}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </Card>

        {/* ── कर आकारणी ──────────────────────────────────────────────── */}
        <SectionTitle title="कर आकारणी (दुरुस्ती)" icon="currency-inr" color="#E65100" colors={colors} />

        {/* Change summary */}
        <View style={[styles.diffBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <DiffRow label="जुनी एकूण मागणी"      value={formatCurrency(property.totalDemand)}    color={colors.mutedForeground} />
          <DiffRow label="नवीन एकूण मागणी"      value={formatCurrency(newTotalDemand)}           color="#E65100" bold />
          <DiffRow label="एकूण भरणा (अपरिवर्तित)" value={formatCurrency(property.totalPaid)}    color={colors.mutedForeground} />
          <DiffRow label="नवीन शिल्लक बाकी"      value={formatCurrency(newPendingAmount)}        color={newPendingAmount > 0 ? '#C62828' : '#2E7D32'} bold />
        </View>

        <Card colors={colors}>
          {/* Table header */}
          <View style={[styles.taxHeader, { borderBottomColor: colors.border }]}>
            <Text style={[styles.taxHeaderCell, styles.taxHeaderLabel, { color: colors.mutedForeground }]}>कर प्रकार</Text>
            <Text style={[styles.taxHeaderCell, { color: colors.mutedForeground }]}>मागील (₹)</Text>
            <Text style={[styles.taxHeaderCell, { color: colors.mutedForeground }]}>चालू (₹)</Text>
          </View>

          {TAX_DEFS.map(t => {
            const prevOld = (property as any)[t.prevKey] as number;
            const currOld = (property as any)[t.currKey] as number;
            const prevNew = parseFloat(taxes[t.prevKey as string] ?? '0') || 0;
            const currNew = parseFloat(taxes[t.currKey as string] ?? '0') || 0;
            const changed = prevNew !== prevOld || currNew !== currOld;
            return (
              <View key={t.label} style={[styles.taxRow, { borderBottomColor: colors.border, backgroundColor: changed ? '#FFF8E1' : 'transparent' }]}>
                <View style={styles.taxLabelWrap}>
                  <Text style={[styles.taxLabel, { color: colors.foreground }]}>{t.label}</Text>
                  {changed && <MaterialCommunityIcons name="pencil-circle-outline" size={12} color="#F9A825" />}
                </View>
                <TextInput
                  style={[styles.taxInput, { borderColor: changed ? '#FFB300' : colors.border, backgroundColor: colors.input, color: colors.foreground }]}
                  value={taxes[t.prevKey as string] ?? ''}
                  onChangeText={v => setTax(t.prevKey as string, v)}
                  keyboardType="numeric" placeholder="0" placeholderTextColor={colors.mutedForeground}
                />
                <TextInput
                  style={[styles.taxInput, { borderColor: changed ? '#FFB300' : colors.border, backgroundColor: colors.input, color: colors.foreground }]}
                  value={taxes[t.currKey as string] ?? ''}
                  onChangeText={v => setTax(t.currKey as string, v)}
                  keyboardType="numeric" placeholder="0" placeholderTextColor={colors.mutedForeground}
                />
              </View>
            );
          })}

          {/* Penalty */}
          <View style={[styles.taxRow, { borderBottomColor: 'transparent' }]}>
            <View style={styles.taxLabelWrap}>
              <Text style={[styles.taxLabel, { color: '#E65100' }]}>दंड</Text>
            </View>
            <View style={{ flex: 1 }} />
            <TextInput
              style={[styles.taxInput, { borderColor: '#FFB74D', backgroundColor: colors.input, color: '#E65100' }]}
              value={penalty}
              onChangeText={v => { if (v === '' || /^\d*\.?\d{0,2}$/.test(v)) setPenalty(v); }}
              keyboardType="numeric" placeholder="0" placeholderTextColor="#FFCC80"
            />
          </View>

          {/* Total */}
          <View style={[styles.totalRow, { borderTopColor: '#E65100' }]}>
            <Text style={[styles.totalLabel, { color: '#E65100' }]}>नवीन एकूण मागणी</Text>
            <Text style={[styles.totalValue, { color: '#E65100' }]}>{formatCurrency(newTotalDemand)}</Text>
          </View>
        </Card>

        {/* Warning */}
        <View style={[styles.noteBox, { backgroundColor: '#FFF3E0', borderColor: '#FFCC80' }]}>
          <MaterialCommunityIcons name="alert-outline" size={16} color="#E65100" />
          <Text style={[styles.noteText, { color: '#BF360C' }]}>
            कर आकारणी बदलल्यास आधीच्या व्यवहारांवर परिणाम होणार नाही. फक्त नवीन थकबाकी अद्ययावत होईल.
          </Text>
        </View>
      </ScrollView>

      {/* Submit */}
      <View style={[styles.bottomBar, { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom: insets.bottom + 8 }]}>
        <TouchableOpacity style={styles.cancelBtn} onPress={() => router.back()}>
          <Text style={[styles.cancelText, { color: colors.mutedForeground }]}>रद्द करा</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.submitBtn, { backgroundColor: '#E65100', opacity: saving ? 0.7 : 1 }]}
          onPress={handleSubmit}
          disabled={saving}
        >
          {saving
            ? <ActivityIndicator size="small" color="#fff" />
            : <MaterialCommunityIcons name="check-circle-outline" size={20} color="#fff" />}
          <Text style={styles.submitText}>{saving ? 'जतन होत आहे…' : 'दुरुस्ती जतन करा'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ── Sub-components ──────────────────────────────────────────────────────────
function SectionTitle({ title, icon, color, colors }: { title: string; icon: string; color: string; colors: any }) {
  return (
    <View style={styles.sectionTitleRow}>
      <MaterialCommunityIcons name={icon as any} size={16} color={color} />
      <Text style={[styles.sectionTitleText, { color: colors.mutedForeground }]}>{title}</Text>
    </View>
  );
}
function Card({ children, colors }: { children: React.ReactNode; colors: any }) {
  return <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>{children}</View>;
}
function Field({ label, colors, children }: { label: string; colors: any; children: React.ReactNode }) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>{label}</Text>
      {children}
    </View>
  );
}
function DiffRow({ label, value, color, bold }: { label: string; value: string; color: string; bold?: boolean }) {
  return (
    <View style={styles.diffRow}>
      <Text style={[styles.diffLabel]}>{label}</Text>
      <Text style={[styles.diffValue, { color, fontWeight: bold ? '800' : '600' }]}>{value}</Text>
    </View>
  );
}
function inputStyle(colors: any) {
  return {
    borderWidth: 1 as const, borderRadius: 10 as const,
    borderColor: colors.border, backgroundColor: colors.input, color: colors.foreground,
    paddingHorizontal: 12 as const, paddingVertical: 10 as const, fontSize: 14 as const,
  };
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  errorMsg: { fontSize: 16 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 14 },
  headerTitle: { color: '#fff', fontSize: 18, fontWeight: '800' },
  headerSub: { color: 'rgba(255,255,255,0.85)', fontSize: 12 },

  propNumBox: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 10, borderWidth: 1, padding: 12, marginBottom: 8 },
  propNumLabel: { fontSize: 10, color: '#E65100', fontWeight: '700', marginBottom: 2 },
  propNumValue: { fontSize: 15, fontWeight: '800', color: '#BF360C', fontFamily: Platform.OS === 'ios' ? 'Courier New' : 'monospace' },

  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 16, marginBottom: 8 },
  sectionTitleText: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8 },

  card: { borderRadius: 14, borderWidth: 1, padding: 14, marginBottom: 4 },
  fieldWrap: { marginBottom: 12 },
  fieldLabel: { fontSize: 12, fontWeight: '600', marginBottom: 6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 4 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1 },
  chipText: { fontSize: 12, fontWeight: '600' },

  diffBox: { borderRadius: 12, borderWidth: 1, padding: 12, marginBottom: 8 },
  diffRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  diffLabel: { fontSize: 12, color: '#888' },
  diffValue: { fontSize: 13 },

  taxHeader: { flexDirection: 'row', paddingBottom: 8, marginBottom: 4, borderBottomWidth: 1 },
  taxHeaderCell: { flex: 1, fontSize: 10, fontWeight: '700', textAlign: 'center', textTransform: 'uppercase' },
  taxHeaderLabel: { flex: 1.4, textAlign: 'left' },
  taxRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, gap: 6, borderRadius: 4 },
  taxLabelWrap: { flex: 1.4, flexDirection: 'row', alignItems: 'center', gap: 4 },
  taxLabel: { fontSize: 13, fontWeight: '600' },
  taxInput: { flex: 1, borderWidth: 1, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 6, fontSize: 13, textAlign: 'right' },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 10, marginTop: 6, borderTopWidth: 2 },
  totalLabel: { fontSize: 14, fontWeight: '800' },
  totalValue: { fontSize: 16, fontWeight: '900' },

  noteBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderRadius: 10, borderWidth: 1, padding: 12, marginTop: 8 },
  noteText: { flex: 1, fontSize: 12, lineHeight: 17 },

  bottomBar: { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', padding: 12, borderTopWidth: 1, gap: 10 },
  cancelBtn: { paddingHorizontal: 16, paddingVertical: 14, borderRadius: 12, justifyContent: 'center' },
  cancelText: { fontSize: 14, fontWeight: '600' },
  submitBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 14 },
  submitText: { color: '#fff', fontSize: 15, fontWeight: '700' },
});
