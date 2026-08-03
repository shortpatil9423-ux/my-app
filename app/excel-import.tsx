/**
 * Excel / XLSX आयात स्क्रीन — Gramsevak only
 *
 * Flow:
 *  1. DOWNLOAD — user attached template (.xlsx) is served directly.
 *  2. IMPORT   — user picks the filled .xlsx (same column format) and
 *                we parse it with the `xlsx` library; CSV still works as fallback.
 *
 * Template column layout (rows 0-1 are merged headers, data starts at row 2):
 *  col 0  मालमत्ता क्र.         → propertyNumber
 *  col 1  मोबाईल नं.            → ownerMobile
 *  col 2  मालमत्ता धारकांचे नाव → ownerName
 *  col 3  वॉर्ड                 → ward
 *  col 4  पत्ता                 → address
 *  col 5  घरपट्टी मागील         → prevHouseTax
 *  col 6  घरपट्टी चालू          → currHouseTax
 *  col 7  घरपट्टी एकूण          (skip — derived)
 *  col 8  दिवाबत्ती मागील       → prevLightTax
 *  col 9  दिवाबत्ती चालू        → currLightTax
 *  col 10 दिवाबत्ती एकूण        (skip)
 *  col 11 आरोग्य मागील          → prevHealthTax
 *  col 12 आरोग्य चालू           → currHealthTax
 *  col 13 आरोग्य एकूण           (skip)
 *  col 14 ज.पाणीपट्टी मागील    → prevWaterTax
 *  col 15 ज.पाणीपट्टी चालू     → currWaterTax
 *  col 16 ज.पाणीपट्टी एकूण     (skip)
 *  col 17 स्पे.पाणीपट्टी मागील → prevSpecialWaterTax
 *  col 18 स्पे.पाणीपट्टी चालू  → currSpecialWaterTax
 *  col 19 स्पे.पाणीपट्टी एकूण  (skip)
 *  col 20 दंड                   → penalty
 */

import React, { useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  Alert, ActivityIndicator, Platform,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Asset } from 'expo-asset';
import * as XLSX from 'xlsx';
import { useColors } from '@/hooks/useColors';

// Module-level require so Metro bundles the xlsx asset at build time
// eslint-disable-next-line @typescript-eslint/no-require-imports
const TEMPLATE_ASSET = require('@/assets/templates/bulk_upload_template.xlsx');
import { getProperties, saveProperty, getSavedUser, generateId } from '@/lib/storage';
import type { Property } from '@/types';

// ── Column index mapping (0-based) ─────────────────────────────────────────
// data rows start at index 2 (rows 0 and 1 are merged headers)
const COL = {
  propertyNumber:       0,
  ownerMobile:          1,
  ownerName:            2,
  ward:                 3,
  address:              4,
  prevHouseTax:         5,
  currHouseTax:         6,
  // col 7 = एकूण (skip)
  prevLightTax:         8,
  currLightTax:         9,
  // col 10 = एकूण (skip)
  prevHealthTax:        11,
  currHealthTax:        12,
  // col 13 = एकूण (skip)
  prevWaterTax:         14,
  currWaterTax:         15,
  // col 16 = एकूण (skip)
  prevSpecialWaterTax:  17,
  currSpecialWaterTax:  18,
  // col 19 = एकूण (skip)
  penalty:              20,
} as const;

const NUMBER_COLS = new Set<number>([5,6,8,9,11,12,14,15,17,18,20]);

// ── XLSX parser ────────────────────────────────────────────────────────────
function parseXlsxBase64(base64: string): Property[] {
  const wb = XLSX.read(base64, { type: 'base64' });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows: (string | number)[][] = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' }) as any;

  const results: Property[] = [];

  // Skip rows 0 & 1 (merged header); data starts at index 2
  for (let i = 2; i < rows.length; i++) {
    const row = rows[i];
    const propNum = String(row[COL.propertyNumber] ?? '').trim();
    const ownerNm = String(row[COL.ownerName]      ?? '').trim();
    if (!propNum || !ownerNm) continue;

    const num = (idx: number) => {
      const v = row[idx];
      return typeof v === 'number' ? v : parseFloat(String(v ?? '0')) || 0;
    };

    const prevHouseTax        = num(COL.prevHouseTax);
    const currHouseTax        = num(COL.currHouseTax);
    const prevLightTax        = num(COL.prevLightTax);
    const currLightTax        = num(COL.currLightTax);
    const prevHealthTax       = num(COL.prevHealthTax);
    const currHealthTax       = num(COL.currHealthTax);
    const prevWaterTax        = num(COL.prevWaterTax);
    const currWaterTax        = num(COL.currWaterTax);
    const prevSpecialWaterTax = num(COL.prevSpecialWaterTax);
    const currSpecialWaterTax = num(COL.currSpecialWaterTax);
    const penalty             = num(COL.penalty);

    const totalDemand =
      prevHouseTax + currHouseTax +
      prevLightTax + currLightTax +
      prevHealthTax + currHealthTax +
      prevWaterTax + currWaterTax +
      prevSpecialWaterTax + currSpecialWaterTax +
      penalty;

    results.push({
      id:                   generateId(),
      propertyNumber:       propNum,
      ownerName:            ownerNm,
      ownerMobile:          String(row[COL.ownerMobile] ?? '').trim(),
      ward:                 String(row[COL.ward]        ?? '').trim(),
      address:              String(row[COL.address]     ?? '').trim(),
      houseType:            '',
      prevHouseTax,
      currHouseTax,
      prevLightTax,
      currLightTax,
      prevHealthTax,
      currHealthTax,
      prevWaterTax,
      currWaterTax,
      prevSpecialWaterTax,
      currSpecialWaterTax,
      penalty,
      totalDemand,
      pendingAmount: totalDemand,
      totalPaid:     0,
      status:        'active',
    });
  }
  return results;
}

// ── Fallback CSV parser (legacy) ────────────────────────────────────────────
const CSV_COLS = [
  { key: 'propertyNumber',      label: 'मालमत्ता_क्रमांक' },
  { key: 'ownerName',           label: 'मालक_नाव' },
  { key: 'ownerMobile',         label: 'मोबाइल' },
  { key: 'address',             label: 'पत्ता' },
  { key: 'ward',                label: 'वार्ड' },
  { key: 'houseType',           label: 'घर_प्रकार' },
  { key: 'prevHouseTax',        label: 'मागील_घरपट्टी' },
  { key: 'currHouseTax',        label: 'चालू_घरपट्टी' },
  { key: 'prevLightTax',        label: 'मागील_दिवाबत्ती' },
  { key: 'currLightTax',        label: 'चालू_दिवाबत्ती' },
  { key: 'prevHealthTax',       label: 'मागील_आरोग्य_कर' },
  { key: 'currHealthTax',       label: 'चालू_आरोग्य_कर' },
  { key: 'prevWaterTax',        label: 'मागील_पाणीपट्टी' },
  { key: 'currWaterTax',        label: 'चालू_पाणीपट्टी' },
  { key: 'prevSpecialWaterTax', label: 'मागील_विशेष_पाणीपट्टी' },
  { key: 'currSpecialWaterTax', label: 'चालू_विशेष_पाणीपट्टी' },
  { key: 'penalty',             label: 'दंड' },
];
const CSV_NUM_KEYS = new Set(['prevHouseTax','currHouseTax','prevLightTax','currLightTax',
  'prevHealthTax','currHealthTax','prevWaterTax','currWaterTax',
  'prevSpecialWaterTax','currSpecialWaterTax','penalty']);

function parseCsvText(text: string): Property[] {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) return [];
  const headers = lines[0].split(',').map(h => h.trim());
  const labelToKey: Record<string,string> = {};
  CSV_COLS.forEach(c => { labelToKey[c.label] = c.key; });

  const results: Property[] = [];
  for (const line of lines.slice(1)) {
    const values = line.split(',');
    const row: Record<string,any> = { id: generateId(), status: 'active', totalPaid: 0 };
    let hasPropNum = false;
    headers.forEach((h, i) => {
      const key = labelToKey[h] ?? h;
      const raw = (values[i] ?? '').trim();
      if (key === 'propertyNumber' && raw) hasPropNum = true;
      row[key] = CSV_NUM_KEYS.has(key) ? (parseFloat(raw) || 0) : raw;
    });
    if (!hasPropNum || !row.ownerName) continue;
    const taxKeys = ['prevHouseTax','prevLightTax','prevHealthTax','prevWaterTax','prevSpecialWaterTax',
                     'currHouseTax','currLightTax','currHealthTax','currWaterTax','currSpecialWaterTax'];
    const total = taxKeys.reduce((s,k) => s + (row[k] || 0), 0) + (row.penalty || 0);
    row.totalDemand = total;
    row.pendingAmount = total;
    results.push(row as Property);
  }
  return results;
}

// ── Component ────────────────────────────────────────────────────────────────
export default function ExcelImportScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [downloading, setDownloading] = useState(false);
  const [uploading,   setUploading]   = useState(false);
  const [importResult, setImportResult] = useState<{ added: number; skipped: number } | null>(null);

  // ── Download actual template xlsx ─────────────────────────────────────────
  const handleDownload = async () => {
    setDownloading(true);
    try {
      if (Platform.OS === 'web') {
        // Web: use fetch + createObjectURL
        const asset = Asset.fromModule(TEMPLATE_ASSET);
        await asset.downloadAsync();
        const resp = await fetch(asset.uri);
        const blob = await resp.blob();
        const url  = URL.createObjectURL(blob);
        const a    = document.createElement('a');
        a.href     = url;
        a.download = 'GP_मालमत्ता_टेम्पलेट.xlsx';
        a.click();
        URL.revokeObjectURL(url);
      } else {
        const asset = Asset.fromModule(TEMPLATE_ASSET);
        await asset.downloadAsync();
        const dest = `${FileSystem.cacheDirectory}GP_मालमत्ता_टेम्पलेट.xlsx`;
        await FileSystem.copyAsync({ from: asset.localUri!, to: dest });
        const canShare = await Sharing.isAvailableAsync();
        if (canShare) {
          await Sharing.shareAsync(dest, {
            mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            dialogTitle: 'टेम्पलेट जतन करा किंवा शेअर करा',
            UTI: 'com.microsoft.excel.xlsx',
          });
        } else {
          Alert.alert('माहिती', `फाईल येथे जतन झाली:\n${dest}`);
        }
      }
    } catch (e: any) {
      Alert.alert('त्रुटी', `टेम्पलेट डाउनलोड अयशस्वी:\n${e.message}`);
    } finally {
      setDownloading(false);
    }
  };

  // ── Import xlsx / csv ─────────────────────────────────────────────────────
  const handleUpload = async () => {
    setUploading(true);
    setImportResult(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'application/vnd.ms-excel',
          'text/csv',
          'text/comma-separated-values',
          'text/plain',
          '*/*',
        ],
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets?.length) {
        setUploading(false);
        return;
      }

      const asset   = result.assets[0];
      const name    = (asset.name ?? '').toLowerCase();
      let properties: Property[] = [];

      if (name.endsWith('.xlsx') || name.endsWith('.xls')) {
        let b64: string;
        if (Platform.OS === 'web') {
          // Web: uri is a blob: URL — use fetch to read it
          const resp = await fetch(asset.uri);
          const buf  = await resp.arrayBuffer();
          const bytes = new Uint8Array(buf);
          let bin = '';
          for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
          b64 = btoa(bin);
        } else {
          b64 = await FileSystem.readAsStringAsync(asset.uri, { encoding: FileSystem.EncodingType.Base64 });
        }
        properties = parseXlsxBase64(b64);
      } else {
        // CSV fallback
        let text: string;
        if (Platform.OS === 'web') {
          const resp = await fetch(asset.uri);
          text = await resp.text();
        } else {
          text = await FileSystem.readAsStringAsync(asset.uri, { encoding: FileSystem.EncodingType.UTF8 });
        }
        properties = parseCsvText(text);
      }

      if (properties.length === 0) {
        Alert.alert('त्रुटी', 'फाईलमध्ये कोणताही वैध डेटा सापडला नाही.\n\nकृपया दिलेल्या टेम्पलेटनुसार फाईल भरा — मालमत्ता क्र. आणि मालक नाव अनिवार्य आहेत.');
        setUploading(false);
        return;
      }

      // Get current user's jurisdiction info to stamp on each property
      const currentUser = await getSavedUser();
      const jurisdiction = {
        gramPanchayatId:   currentUser?.gramPanchayatId   ?? '',
        gramPanchayatName: currentUser?.gramPanchayatName ?? '',
        districtName:      currentUser?.districtName      ?? '',
        talukaName:        currentUser?.talukaName        ?? '',
      };

      const existing    = await getProperties();
      const existingSet = new Set(existing.map(p => p.propertyNumber));
      const toAdd: Property[] = [];
      let skipped = 0;

      for (const prop of properties) {
        if (existingSet.has(prop.propertyNumber)) { skipped++; continue; }
        // Attach jurisdiction fields from the logged-in user
        toAdd.push({ ...prop, ...jurisdiction });
        existingSet.add(prop.propertyNumber);
      }

      if (toAdd.length === 0) {
        Alert.alert('माहिती', `कोणतीही नवीन मालमत्ता आढळली नाही.\n${skipped} ओळी वगळल्या (डुप्लिकेट).`);
        setUploading(false);
        return;
      }

      // Save each new property to Firestore via saveProperty()
      let savedCount = 0;
      const saveErrors: string[] = [];
      for (const prop of toAdd) {
        try {
          await saveProperty(prop);
          savedCount++;
        } catch (err: any) {
          saveErrors.push(prop.propertyNumber);
        }
      }

      if (savedCount === 0) {
        Alert.alert(
          'त्रुटी',
          'मालमत्ता जतन करता आली नाही.\n\nडेमो मोड मध्ये Firebase कनेक्ट नसल्याने save होत नाही. Firebase config तपासा.',
        );
        setUploading(false);
        return;
      }

      setImportResult({ added: savedCount, skipped: skipped + saveErrors.length });

    } catch (e: any) {
      Alert.alert('त्रुटी', `फाईल आयात अयशस्वी:\n${e.message}`);
    } finally {
      setUploading(false);
    }
  };

  // ── UI ────────────────────────────────────────────────────────────────────
  const templateColumns = [
    { label: 'मालमत्ता क्र.', color: '#1B5E20' },
    { label: 'मोबाईल नं.', color: '#0D47A1' },
    { label: 'मालक नाव', color: '#B71C1C' },
    { label: 'वॉर्ड', color: '#4A148C' },
    { label: 'पत्ता', color: '#E65100' },
    { label: 'घरपट्टी (मागील/चालू)', color: '#1B5E20' },
    { label: 'दिवाबत्ती (मागील/चालू)', color: '#0D47A1' },
    { label: 'आरोग्य कर (मागील/चालू)', color: '#B71C1C' },
    { label: 'पाणीपट्टी (मागील/चालू)', color: '#4A148C' },
    { label: 'स्पे. पाणीपट्टी (मागील/चालू)', color: '#E65100' },
    { label: 'दंड', color: '#BF360C' },
  ];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Info banner */}
        <View style={[styles.banner, { backgroundColor: '#E8F5E9' }]}>
          <MaterialCommunityIcons name="microsoft-excel" size={22} color="#2E7D32" />
          <Text style={[styles.bannerText, { color: '#1B5E20' }]}>
            <Text style={{ fontWeight: '800' }}>कसे वापरायचे: </Text>
            टेम्पलेट डाउनलोड करा → Excel मध्ये उघडा → मालमत्ता माहिती भरा → फाईल Upload करा.
          </Text>
        </View>

        {/* ── STEP 1: Download template ── */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.stepHeader}>
            <View style={[styles.stepBadge, { backgroundColor: colors.primary }]}>
              <Text style={styles.stepNum}>१</Text>
            </View>
            <Text style={[styles.stepTitle, { color: colors.foreground }]}>टेम्पलेट डाउनलोड करा</Text>
          </View>

          <Text style={[styles.stepDesc, { color: colors.mutedForeground }]}>
            ग्रामपंचायतीने पाठवलेली अधिकृत XLSX टेम्पलेट फाईल डाउनलोड करा. त्यात खालील columns आहेत:
          </Text>

          {/* Column chips */}
          <View style={[styles.colPreview, { backgroundColor: colors.muted, borderColor: colors.border }]}>
            <View style={styles.colChips}>
              {templateColumns.map((c, i) => (
                <View key={i} style={[styles.colChip, { backgroundColor: c.color + '18', borderColor: c.color + '44' }]}>
                  <Text style={[styles.colChipText, { color: c.color }]}>{c.label}</Text>
                </View>
              ))}
            </View>
          </View>

          <TouchableOpacity
            style={[styles.actionBtn, { backgroundColor: '#2E7D32' }]}
            onPress={handleDownload}
            disabled={downloading}
            activeOpacity={0.85}
          >
            {downloading ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <MaterialCommunityIcons name="microsoft-excel" size={22} color="#fff" />
                <Text style={styles.actionBtnText}>GP_मालमत्ता_टेम्पलेट.xlsx डाउनलोड करा</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* ── STEP 2: Fill instructions ── */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.stepHeader}>
            <View style={[styles.stepBadge, { backgroundColor: '#1565C0' }]}>
              <Text style={styles.stepNum}>२</Text>
            </View>
            <Text style={[styles.stepTitle, { color: colors.foreground }]}>टेम्पलेट भरा</Text>
          </View>

          {[
            { icon: 'microsoft-excel', color: '#217346', text: 'Excel मध्ये उघडा — rows 1 आणि 2 म्हणजे header. Row 3 पासून डेटा भरा.' },
            { icon: 'account-outline', color: '#1565C0', text: 'मालमत्ता क्र. आणि मालक नाव अनिवार्य आहेत. रिकामे असल्यास ती ओळ वगळली जाईल.' },
            { icon: 'numeric', color: '#6A1B9A', text: 'कर columns मध्ये फक्त संख्या (₹ नको). रिकामे असल्यास 0 ठेवा.' },
            { icon: 'floppy', color: '#E65100', text: 'भरल्यानंतर .xlsx फाईल जशी आहे तशीच save करा — CSV मध्ये convert करायची गरज नाही.' },
          ].map((item, i) => (
            <View key={i} style={styles.instrRow}>
              <View style={[styles.instrIcon, { backgroundColor: item.color + '20' }]}>
                <MaterialCommunityIcons name={item.icon as any} size={18} color={item.color} />
              </View>
              <Text style={[styles.instrText, { color: colors.foreground }]}>{item.text}</Text>
            </View>
          ))}
        </View>

        {/* ── STEP 3: Upload & import ── */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.stepHeader}>
            <View style={[styles.stepBadge, { backgroundColor: '#E65100' }]}>
              <Text style={styles.stepNum}>३</Text>
            </View>
            <Text style={[styles.stepTitle, { color: colors.foreground }]}>फाईल Upload करा</Text>
          </View>

          <Text style={[styles.stepDesc, { color: colors.mutedForeground }]}>
            भरलेली .xlsx फाईल निवडा. App आपोआप मालमत्ता आयात करेल. आधीपासून असलेले मालमत्ता क्रमांक वगळले जातील.
          </Text>

          <TouchableOpacity
            style={[styles.actionBtn, { backgroundColor: colors.primary }]}
            onPress={handleUpload}
            disabled={uploading}
            activeOpacity={0.85}
          >
            {uploading ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <MaterialCommunityIcons name="upload-outline" size={22} color="#fff" />
                <Text style={styles.actionBtnText}>XLSX फाईल निवडा आणि आयात करा</Text>
              </>
            )}
          </TouchableOpacity>

          {/* Result */}
          {importResult && (
            <View style={[styles.resultBox, { backgroundColor: '#E8F5E9', borderColor: '#2E7D32' }]}>
              <MaterialCommunityIcons name="check-circle-outline" size={24} color="#2E7D32" />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={[styles.resultTitle, { color: '#1B5E20' }]}>आयात यशस्वी!</Text>
                <Text style={[styles.resultDesc, { color: '#2E7D32' }]}>
                  ✅ {importResult.added} नवीन मालमत्ता जोडल्या
                  {importResult.skipped > 0 ? `\n⏭ ${importResult.skipped} ओळी वगळल्या (डुप्लिकेट)` : ''}
                </Text>
                <TouchableOpacity onPress={() => router.replace('/(tabs)/search')}>
                  <Text style={[styles.resultLink, { color: '#1565C0' }]}>→ मालमत्ता यादी पहा</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>

        {/* Notes */}
        <View style={[styles.notesBox, { backgroundColor: colors.muted, borderColor: colors.border }]}>
          <Text style={[styles.notesTitle, { color: colors.mutedForeground }]}>⚠ महत्त्वाच्या सूचना</Text>
          {[
            'टेम्पलेटमधील header rows (ओळ १ आणि २) बदलू नका.',
            'मालमत्ता क्र. आणि मालक नाव अनिवार्य आहेत.',
            'आधीपासून असलेले मालमत्ता क्रमांक पुन्हा आयात होणार नाहीत.',
            'CSV फाईल पण स्वीकारली जाते (जुन्या format साठी).',
            'आयात केलेला डेटा ग्रामसेवकाने तपासणे आवश्यक आहे.',
          ].map((note, i) => (
            <Text key={i} style={[styles.noteItem, { color: colors.mutedForeground }]}>• {note}</Text>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },

  banner: { margin: 16, borderRadius: 12, padding: 14, flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  bannerText: { flex: 1, fontSize: 13, lineHeight: 20 },

  card: { marginHorizontal: 16, marginBottom: 12, borderRadius: 14, borderWidth: 1, padding: 16, gap: 12 },

  stepHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBadge:  { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  stepNum:    { color: '#fff', fontSize: 16, fontWeight: '800' },
  stepTitle:  { fontSize: 16, fontWeight: '800' },
  stepDesc:   { fontSize: 13, lineHeight: 20 },

  colPreview: { borderRadius: 10, borderWidth: 1, padding: 12, gap: 8 },
  colChips:   { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  colChip:    { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 6, borderWidth: 1 },
  colChipText: { fontSize: 11, fontWeight: '700' },

  actionBtn:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 14, borderRadius: 14 },
  actionBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },

  instrRow:  { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  instrIcon: { width: 34, height: 34, borderRadius: 8, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  instrText: { flex: 1, fontSize: 13, lineHeight: 20, paddingTop: 6 },

  resultBox:   { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 14, borderRadius: 12, borderWidth: 1.5 },
  resultTitle: { fontSize: 15, fontWeight: '800' },
  resultDesc:  { fontSize: 13, lineHeight: 20 },
  resultLink:  { fontSize: 13, fontWeight: '700', marginTop: 4 },

  notesBox:   { margin: 16, marginTop: 4, borderRadius: 12, borderWidth: 1, padding: 14, gap: 6 },
  notesTitle: { fontSize: 12, fontWeight: '800', marginBottom: 4 },
  noteItem:   { fontSize: 12, lineHeight: 18 },
});
