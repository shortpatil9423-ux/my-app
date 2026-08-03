/**
 * मागणी व वसुली नोंदवही
 * Property-wise tax demand & collection register — matches the uploaded Excel format exactly.
 * Columns: property info (5) · demand per tax type ×5 +दंड (16) · receipt+payment ×5 +दंड+total (20)
 */
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  Platform, Alert, ActivityIndicator, TextInput,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/contexts/AuthContext';
import { getProperties, getTransactions } from '@/lib/storage';
import type { Property, Transaction, TaxItem } from '@/types';

// ─── Helpers ──────────────────────────────────────────────────────────────────
function rs(n: number | undefined | null) {
  if (!n) return '—';
  return `₹${(n).toLocaleString('en-IN')}`;
}
function num(n: number | undefined | null): string {
  if (!n) return '—';
  return n.toLocaleString('en-IN');
}

function getTaxItem(tx: Transaction | null, type: string): TaxItem | null {
  if (!tx?.items) return null;
  return tx.items.find(it => it.taxType === type) ?? null;
}

// ─── Tax type definitions — same order as Excel ──────────────────────────────
const TAX_DEFS = [
  { key: 'house',        label: 'घरपट्टी',       prevProp: 'prevHouseTax',        currProp: 'currHouseTax' },
  { key: 'lighting',     label: 'दिवाबत्ती',      prevProp: 'prevLightTax',        currProp: 'currLightTax' },
  { key: 'health',       label: 'आरोग्य',         prevProp: 'prevHealthTax',       currProp: 'currHealthTax' },
  { key: 'water',        label: 'ज.पाणीपट्टी',    prevProp: 'prevWaterTax',        currProp: 'currWaterTax' },
  { key: 'specialwater', label: 'स्पे.पाणीपट्टी', prevProp: 'prevSpecialWaterTax', currProp: 'currSpecialWaterTax' },
] as const;

// ─── Row data ─────────────────────────────────────────────────────────────────
interface Row {
  prop: Property;
  tx: Transaction | null;
}

type StatusFilter = 'all' | 'paid' | 'unpaid';

// ─── Excel export (matches uploaded format exactly) ───────────────────────────
async function doExport(rows: Row[], gpName: string, onDone: () => void) {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const XLSX = require('xlsx');

    const H1 = [
      'मालमत्ता क्र.','मोबाईल नं.','मालमत्ता धारकांचे नाव','वॉर्ड','पत्ता',
      'घरपट्टी','','',
      'दिवाबत्ती','','',
      'आरोग्य','','',
      'ज.पाणीपट्टी','','',
      'स्पे.पाणीपट्टी','','',
      'दंड',
      'कर वसुली पावती नंबर','दिनांक व वेळ','युजर',
      'घरपट्टी भरणा','','',
      'दिवाबत्ती भरणा','','',
      'आरोग्य भरणा','','',
      'ज.पाणीपट्टी भरणा','','',
      'स्पे.पाणीपट्टी भरणा','','',
      'दंड भरणा','एकूण वसुल',
    ];
    const H2 = [
      '','','','','',
      'मागील','चालू','एकूण',
      'मागील','चालू','एकूण',
      'मागील','चालू','एकूण',
      'मागील','चालू','एकूण',
      'मागील','चालू','एकूण',
      '',
      '','','',
      'मागील','चालू','एकूण',
      'मागील','चालू','एकूण',
      'मागील','चालू','एकूण',
      'मागील','चालू','एकूण',
      'मागील','चालू','एकूण',
      '','',
    ];

    const dataRows = rows.map(({ prop, tx }) => {
      const dt = tx ? `${tx.collectionDate} · ${tx.collectionTime}` : '';
      const penalty = tx?.items?.reduce((s, it) => s + (it.penalty ?? 0), 0) ?? 0;
      return [
        prop.propertyNumber, prop.ownerMobile, prop.ownerName, prop.ward, prop.address,
        prop.prevHouseTax,        prop.currHouseTax,        prop.prevHouseTax + prop.currHouseTax,
        prop.prevLightTax,        prop.currLightTax,        prop.prevLightTax + prop.currLightTax,
        prop.prevHealthTax,       prop.currHealthTax,       prop.prevHealthTax + prop.currHealthTax,
        prop.prevWaterTax,        prop.currWaterTax,        prop.prevWaterTax + prop.currWaterTax,
        prop.prevSpecialWaterTax, prop.currSpecialWaterTax, prop.prevSpecialWaterTax + prop.currSpecialWaterTax,
        prop.penalty,
        tx?.receiptNumber ?? '', dt, tx?.employeeName ?? '',
        getTaxItem(tx,'house')?.prevPaid        ?? '', getTaxItem(tx,'house')?.currPaid        ?? '', ((getTaxItem(tx,'house')?.prevPaid        ?? 0) + (getTaxItem(tx,'house')?.currPaid        ?? 0)) || '',
        getTaxItem(tx,'lighting')?.prevPaid     ?? '', getTaxItem(tx,'lighting')?.currPaid     ?? '', ((getTaxItem(tx,'lighting')?.prevPaid     ?? 0) + (getTaxItem(tx,'lighting')?.currPaid     ?? 0)) || '',
        getTaxItem(tx,'health')?.prevPaid       ?? '', getTaxItem(tx,'health')?.currPaid       ?? '', ((getTaxItem(tx,'health')?.prevPaid       ?? 0) + (getTaxItem(tx,'health')?.currPaid       ?? 0)) || '',
        getTaxItem(tx,'water')?.prevPaid        ?? '', getTaxItem(tx,'water')?.currPaid        ?? '', ((getTaxItem(tx,'water')?.prevPaid        ?? 0) + (getTaxItem(tx,'water')?.currPaid        ?? 0)) || '',
        getTaxItem(tx,'specialwater')?.prevPaid ?? '', getTaxItem(tx,'specialwater')?.currPaid ?? '', ((getTaxItem(tx,'specialwater')?.prevPaid ?? 0) + (getTaxItem(tx,'specialwater')?.currPaid ?? 0)) || '',
        penalty,
        tx?.totalAmount ?? '',
      ];
    });

    const ws   = (XLSX.utils.aoa_to_sheet as (data: unknown[][]) => unknown)([H1, H2, ...dataRows]);
    const wb   = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'मालमत्ता डेटा');

    // Apply merge cells (same as original Excel)
    (ws as any)['!merges'] = [
      // Row 1 single-row spans for cols 0–4, 20–23, 39
      {s:{r:0,c:0},e:{r:1,c:0}},{s:{r:0,c:1},e:{r:1,c:1}},{s:{r:0,c:2},e:{r:1,c:2}},
      {s:{r:0,c:3},e:{r:1,c:3}},{s:{r:0,c:4},e:{r:1,c:4}},{s:{r:0,c:20},e:{r:1,c:20}},
      {s:{r:0,c:21},e:{r:1,c:21}},{s:{r:0,c:22},e:{r:1,c:22}},{s:{r:0,c:23},e:{r:1,c:23}},
      {s:{r:0,c:39},e:{r:1,c:39}},{s:{r:0,c:40},e:{r:1,c:40}},
      // Row 1 three-col spans for each tax group
      {s:{r:0,c:5},e:{r:0,c:7}},{s:{r:0,c:8},e:{r:0,c:10}},{s:{r:0,c:11},e:{r:0,c:13}},
      {s:{r:0,c:14},e:{r:0,c:16}},{s:{r:0,c:17},e:{r:0,c:19}},
      {s:{r:0,c:24},e:{r:0,c:26}},{s:{r:0,c:27},e:{r:0,c:29}},{s:{r:0,c:30},e:{r:0,c:32}},
      {s:{r:0,c:33},e:{r:0,c:35}},{s:{r:0,c:36},e:{r:0,c:38}},
    ];

    const filename = `मागणी_वसुली_${gpName}_${Date.now()}.xlsx`;

    if (Platform.OS === 'web') {
      const buf: ArrayBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click();
      document.body.removeChild(a); URL.revokeObjectURL(url);
    } else {
      const base64: string = XLSX.write(wb, { bookType: 'xlsx', type: 'base64' });
      const path = (FileSystem.cacheDirectory ?? '') + filename;
      await FileSystem.writeAsStringAsync(path, base64, { encoding: FileSystem.EncodingType.Base64 });
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(path, {
          mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          UTI: 'com.microsoft.excel.xlsx',
        });
      } else {
        Alert.alert('जतन झाले', `Excel येथे जतन झाली:\n${path}`);
      }
    }
  } catch (err) {
    Alert.alert('त्रुटी', `Excel export त्रुटी:\n${String(err)}`);
  } finally {
    onDone();
  }
}

// ─── Mini table cell ──────────────────────────────────────────────────────────
function TC({
  v, w, right, bold, bg, color,
}: {
  v: string; w: number; right?: boolean; bold?: boolean; bg?: string; color?: string;
}) {
  return (
    <View style={[tcs.cell, { width: w, backgroundColor: bg ?? 'transparent' }]}>
      <Text
        numberOfLines={1}
        style={[
          tcs.txt,
          right && { textAlign: 'right' },
          bold  && { fontWeight: '700' },
          color ? { color } : {},
        ]}
      >
        {v}
      </Text>
    </View>
  );
}
const tcs = StyleSheet.create({
  cell: { borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: '#ccc', paddingHorizontal: 4, paddingVertical: 4, justifyContent: 'center' },
  txt:  { fontSize: 11, color: '#222' },
});

// ─── Demand table (matches Excel cols 5–20) ───────────────────────────────────
function DemandTable({ prop }: { prop: Property }) {
  const W = { tax: 70, sub: 52 };
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 6 }}>
      <View>
        {/* Header row 1 */}
        <View style={[dt.row, { backgroundColor: '#4E342E' }]}>
          {TAX_DEFS.map(t => (
            <TC key={t.key} v={t.label} w={W.sub * 3} bold bg="#4E342E" color="#fff" />
          ))}
          <TC v="दंड" w={W.sub} bold bg="#4E342E" color="#fff" />
          <TC v="एकूण मागणी" w={W.sub * 2} bold bg="#5D4037" color="#fff" />
        </View>
        {/* Header row 2 */}
        <View style={[dt.row, { backgroundColor: '#6D4C41' }]}>
          {TAX_DEFS.map(t => (
            <React.Fragment key={t.key}>
              <TC v="मागील" w={W.sub} bold bg="#6D4C41" color="#FFCCBC" />
              <TC v="चालू"  w={W.sub} bold bg="#6D4C41" color="#FFCCBC" />
              <TC v="एकूण"  w={W.sub} bold bg="#6D4C41" color="#fff" />
            </React.Fragment>
          ))}
          <TC v="" w={W.sub} bg="#6D4C41" color="#fff" />
          <TC v="" w={W.sub} bg="#6D4C41" color="#fff" />
          <TC v="" w={W.sub} bg="#6D4C41" color="#fff" />
        </View>
        {/* Data row */}
        <View style={dt.row}>
          {TAX_DEFS.map(t => {
            const prev = (prop as Record<string,number>)[t.prevProp] ?? 0;
            const curr = (prop as Record<string,number>)[t.currProp] ?? 0;
            return (
              <React.Fragment key={t.key}>
                <TC v={num(prev)} w={W.sub} right />
                <TC v={num(curr)} w={W.sub} right />
                <TC v={num(prev + curr)} w={W.sub} right bold />
              </React.Fragment>
            );
          })}
          <TC v={num(prop.penalty)} w={W.sub} right color="#C62828" />
          <TC v={num(prop.totalDemand)} w={W.sub} right bold color="#1565C0" />
          <TC v="" w={W.sub} />
        </View>
      </View>
    </ScrollView>
  );
}
const dt = StyleSheet.create({
  row: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#ddd' },
});

// ─── Payment table (matches Excel cols 21–40) ─────────────────────────────────
function PaymentTable({ tx }: { tx: Transaction }) {
  const W = { sub: 52, info: 80 };
  const penalty = tx.items?.reduce((s, it) => s + (it.penalty ?? 0), 0) ?? 0;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <View>
        {/* Header row 1 */}
        <View style={[dt.row, { backgroundColor: '#1B5E20' }]}>
          <TC v="पावती नं." w={W.info * 1.6} bold bg="#1B5E20" color="#fff" />
          <TC v="दिनांक व वेळ" w={W.info * 1.5} bold bg="#1B5E20" color="#fff" />
          <TC v="युजर" w={W.info} bold bg="#1B5E20" color="#fff" />
          {TAX_DEFS.map(t => (
            <TC key={t.key} v={`${t.label} भरणा`} w={W.sub * 3} bold bg="#1B5E20" color="#C8E6C9" />
          ))}
          <TC v="दंड भरणा" w={W.sub} bold bg="#1B5E20" color="#C8E6C9" />
          <TC v="एकूण वसुल" w={W.sub * 2} bold bg="#2E7D32" color="#fff" />
        </View>
        {/* Header row 2 */}
        <View style={[dt.row, { backgroundColor: '#2E7D32' }]}>
          <TC v="" w={W.info * 1.6} bg="#2E7D32" color="#fff" />
          <TC v="" w={W.info * 1.5} bg="#2E7D32" color="#fff" />
          <TC v="" w={W.info}        bg="#2E7D32" color="#fff" />
          {TAX_DEFS.map(t => (
            <React.Fragment key={t.key}>
              <TC v="मागील" w={W.sub} bold bg="#2E7D32" color="#A5D6A7" />
              <TC v="चालू"  w={W.sub} bold bg="#2E7D32" color="#A5D6A7" />
              <TC v="एकूण"  w={W.sub} bold bg="#2E7D32" color="#fff" />
            </React.Fragment>
          ))}
          <TC v="" w={W.sub} bg="#2E7D32" color="#fff" />
          <TC v="" w={W.sub} bg="#2E7D32" color="#fff" />
          <TC v="" w={W.sub} bg="#2E7D32" color="#fff" />
        </View>
        {/* Data row */}
        <View style={[dt.row, { backgroundColor: '#F1F8E9' }]}>
          <TC v={tx.receiptNumber} w={W.info * 1.6} color="#1B5E20" bold />
          <TC v={`${tx.collectionDate} · ${tx.collectionTime}`} w={W.info * 1.5} />
          <TC v={tx.employeeName} w={W.info} />
          {TAX_DEFS.map(t => {
            const it = getTaxItem(tx, t.key);
            const total = (it?.prevPaid ?? 0) + (it?.currPaid ?? 0);
            return (
              <React.Fragment key={t.key}>
                <TC v={num(it?.prevPaid)} w={W.sub} right />
                <TC v={num(it?.currPaid)} w={W.sub} right />
                <TC v={num(total)} w={W.sub} right bold color="#1B5E20" />
              </React.Fragment>
            );
          })}
          <TC v={num(penalty)} w={W.sub} right color="#C62828" />
          <TC v={num(tx.totalAmount)} w={W.sub} right bold color="#1B5E20" />
          <TC v="" w={W.sub} />
        </View>
      </View>
    </ScrollView>
  );
}

// ─── Property row card ─────────────────────────────────────────────────────────
function PropertyCard({
  row, colors, expanded, onToggle,
}: {
  row: Row; colors: ReturnType<typeof useColors>; expanded: boolean; onToggle: () => void;
}) {
  const { prop, tx } = row;
  const isPaid    = prop.pendingAmount === 0 && prop.totalPaid > 0;
  const isPartial = prop.totalPaid > 0 && prop.pendingAmount > 0;

  const badge = isPaid
    ? { label: 'पूर्ण भरणा', bg: '#E8F5E9', fg: '#2E7D32' }
    : isPartial
    ? { label: 'अंशतः',     bg: '#FFF8E1', fg: '#F57F17' }
    : { label: 'थकबाकी',   bg: '#FFEBEE', fg: '#C62828' };

  const borderColor = isPaid ? '#4CAF50' : isPartial ? '#FFC107' : '#F44336';

  return (
    <View style={[s.card, { borderLeftColor: borderColor, backgroundColor: colors.surface }]}>
      {/* ── tap header ── */}
      <TouchableOpacity onPress={onToggle} activeOpacity={0.7} style={s.cardHead}>
        <View style={{ flex: 1 }}>
          <View style={s.titleRow}>
            <Text style={[s.propNo, { color: colors.primary }]}>{prop.propertyNumber}</Text>
            {!!prop.ward && (
              <Text style={[s.ward, { color: colors.textSecondary }]}>{prop.ward}</Text>
            )}
            <View style={[s.badge, { backgroundColor: badge.bg }]}>
              <Text style={[s.badgeTxt, { color: badge.fg }]}>{badge.label}</Text>
            </View>
          </View>
          <Text style={[s.ownerName, { color: colors.text }]}>{prop.ownerName}</Text>
          {!!prop.address && (
            <Text style={[s.addr, { color: colors.textSecondary }]}>{prop.address}</Text>
          )}
        </View>
        <MaterialCommunityIcons
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={20} color={colors.textSecondary}
        />
      </TouchableOpacity>

      {/* ── always-visible amount strip ── */}
      <View style={s.amtStrip}>
        <AmtPill label="मागणी"   v={rs(prop.totalDemand)}    c="#1565C0" />
        <AmtPill label="वसुली"   v={rs(prop.totalPaid)}      c="#2E7D32" />
        <AmtPill label="थकबाकी" v={rs(prop.pendingAmount)}  c={prop.pendingAmount > 0 ? '#C62828' : '#757575'} />
        {!!prop.ownerMobile && (
          <AmtPill label="मोबाईल" v={prop.ownerMobile} c={colors.textSecondary} />
        )}
      </View>

      {/* ── expanded: full demand + payment tables ── */}
      {expanded && (
        <View style={s.detail}>
          <Text style={[s.secLabel, { color: '#4E342E' }]}>📋 कर मागणी तपशील</Text>
          <DemandTable prop={prop} />

          {tx ? (
            <>
              <Text style={[s.secLabel, { color: '#1B5E20', marginTop: 8 }]}>✅ वसुली तपशील</Text>
              <PaymentTable tx={tx} />
            </>
          ) : (
            <View style={s.noPayment}>
              <MaterialCommunityIcons name="clock-alert-outline" size={15} color="#E65100" />
              <Text style={s.noPayTxt}>वसुली झालेली नाही · थकबाकी: {rs(prop.pendingAmount)}</Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

function AmtPill({ label, v, c }: { label: string; v: string; c: string }) {
  return (
    <View style={s.pill}>
      <Text style={s.pillLabel}>{label}</Text>
      <Text style={[s.pillVal, { color: c }]}>{v}</Text>
    </View>
  );
}

// ─── Totals bar ───────────────────────────────────────────────────────────────
function TotalsBar({ rows }: { rows: Row[] }) {
  const totalDemand    = rows.reduce((a, r) => a + r.prop.totalDemand,   0);
  const totalCollected = rows.reduce((a, r) => a + r.prop.totalPaid,     0);
  const totalPending   = rows.reduce((a, r) => a + r.prop.pendingAmount, 0);
  const pct = totalDemand ? Math.round((totalCollected / totalDemand) * 100) : 0;

  return (
    <View style={s.totals}>
      <TCol label="मालमत्ता" v={`${rows.length}`}          c="#222" />
      <TCol label="एकूण मागणी"  v={rs(totalDemand)}        c="#1565C0" />
      <TCol label="एकूण वसुली"  v={rs(totalCollected)}     c="#2E7D32" />
      <TCol label="एकूण थकबाकी" v={rs(totalPending)}       c={totalPending > 0 ? '#C62828' : '#757575'} />
      <TCol label="वसुली %"     v={`${pct}%`}              c={pct >= 75 ? '#2E7D32' : pct >= 40 ? '#E65100' : '#C62828'} />
    </View>
  );
}
function TCol({ label, v, c }: { label: string; v: string; c: string }) {
  return (
    <View style={s.tcol}>
      <Text style={s.tcolLabel}>{label}</Text>
      <Text style={[s.tcolVal, { color: c }]}>{v}</Text>
    </View>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function DemandCollectionReportScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === 'web' ? 67 : insets.top;
  const router = useRouter();
  const { user } = useAuth();

  const [rows,       setRows]       = useState<Row[]>([]);
  const [loading,    setLoading]    = useState(true);
  const [exporting,  setExporting]  = useState(false);
  const [search,     setSearch]     = useState('');
  const [status,     setStatus]     = useState<StatusFilter>('all');
  const [ward,       setWard]       = useState('');
  const [expanded,   setExpanded]   = useState<Set<string>>(new Set());

  // ── load ─────────────────────────────────────────────────────────────────────
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [props, txns] = await Promise.all([getProperties(), getTransactions()]);
      // Latest approved tx per property
      const txMap: Record<string, Transaction> = {};
      txns
        .filter(t => t.status === 'approved')
        .forEach(t => {
          if (!txMap[t.propertyId] || t.collectionDate > txMap[t.propertyId].collectionDate)
            txMap[t.propertyId] = t;
        });
      setRows(props.map(p => ({ prop: p, tx: txMap[p.id] ?? null })));
    } catch (e) {
      Alert.alert('त्रुटी', String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // ── filter ────────────────────────────────────────────────────────────────────
  const allWards = Array.from(new Set(rows.map(r => r.prop.ward).filter(Boolean))).sort();

  const filtered = rows.filter(r => {
    const q = search.trim().toLowerCase();
    if (q) {
      const hit =
        r.prop.ownerName.toLowerCase().includes(q) ||
        r.prop.propertyNumber.toLowerCase().includes(q) ||
        (r.prop.ward ?? '').toLowerCase().includes(q) ||
        (r.tx?.receiptNumber ?? '').toLowerCase().includes(q);
      if (!hit) return false;
    }
    if (ward && r.prop.ward !== ward) return false;
    if (status === 'paid')   return r.prop.pendingAmount === 0 && r.prop.totalPaid > 0;
    if (status === 'unpaid') return r.prop.totalPaid === 0 || r.prop.pendingAmount > 0;
    return true;
  });

  const toggle = (id: string) => {
    setExpanded(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const expandAll   = () => setExpanded(new Set(filtered.map(r => r.prop.id)));
  const collapseAll = () => setExpanded(new Set());

  // ── render ────────────────────────────────────────────────────────────────────
  return (
    <View style={[s.root, { backgroundColor: colors.background }]}>

      {/* Header */}
      <View style={[s.header, { paddingTop: topPad + 8, backgroundColor: colors.primary }]}>
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#fff" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={s.hTitle}>मागणी व वसुली नोंदवही</Text>
          <Text style={s.hSub}>{user?.gramPanchayatName ?? ''} · आ.व. २०२५-२६</Text>
        </View>
        <TouchableOpacity onPress={() => { if (!exporting) { setExporting(true); doExport(filtered, user?.gramPanchayatName ?? 'GP', () => setExporting(false)); } }} style={s.exportBtn} disabled={exporting}>
          {exporting
            ? <ActivityIndicator size="small" color="#fff" />
            : <MaterialCommunityIcons name="microsoft-excel" size={24} color="#fff" />}
        </TouchableOpacity>
      </View>

      {/* Totals */}
      {!loading && <TotalsBar rows={rows} />}

      {/* Filters */}
      <View style={[s.filterWrap, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        {/* Search */}
        <View style={[s.searchBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <MaterialCommunityIcons name="magnify" size={18} color={colors.textSecondary} />
          <TextInput
            value={search} onChangeText={setSearch}
            placeholder="नाव · मालमत्ता क्र. · पावती नं. शोधा"
            placeholderTextColor={colors.textSecondary}
            style={[s.searchIn, { color: colors.text }]}
          />
          {!!search && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <MaterialCommunityIcons name="close-circle" size={16} color={colors.textSecondary} />
            </TouchableOpacity>
          )}
        </View>

        {/* Status + Ward chips */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 6 }}>
          {(['all','paid','unpaid'] as StatusFilter[]).map(sf => {
            const lbl = sf === 'all' ? 'सर्व' : sf === 'paid' ? '✓ भरणा' : '✗ थकबाकी';
            const active = status === sf;
            return (
              <TouchableOpacity key={sf} onPress={() => setStatus(sf)}
                style={[s.chip, active ? { backgroundColor: colors.primary } : { backgroundColor: colors.background, borderColor: colors.border, borderWidth: 1 }]}>
                <Text style={{ color: active ? '#fff' : colors.textSecondary, fontSize: 12 }}>{lbl}</Text>
              </TouchableOpacity>
            );
          })}
          {allWards.map(w => {
            const active = ward === w;
            return (
              <TouchableOpacity key={w} onPress={() => setWard(prev => prev === w ? '' : w)}
                style={[s.chip, active ? { backgroundColor: '#5D4037' } : { backgroundColor: colors.background, borderColor: colors.border, borderWidth: 1 }]}>
                <Text style={{ color: active ? '#fff' : colors.textSecondary, fontSize: 12 }}>{w}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Count + expand/collapse */}
        <View style={s.countRow}>
          <Text style={[s.countTxt, { color: colors.textSecondary }]}>{filtered.length} नोंदी</Text>
          <TouchableOpacity onPress={expandAll}   style={s.ecBtn}><Text style={{ color: colors.primary, fontSize: 12 }}>सर्व उघडा</Text></TouchableOpacity>
          <TouchableOpacity onPress={collapseAll} style={s.ecBtn}><Text style={{ color: colors.primary, fontSize: 12 }}>सर्व बंद करा</Text></TouchableOpacity>
        </View>
      </View>

      {/* List */}
      {loading ? (
        <View style={s.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={{ color: colors.textSecondary, marginTop: 10 }}>डेटा लोड होत आहे…</Text>
        </View>
      ) : filtered.length === 0 ? (
        <View style={s.center}>
          <MaterialCommunityIcons name="file-search-outline" size={48} color={colors.textSecondary} />
          <Text style={{ color: colors.textSecondary, marginTop: 10 }}>कोणतीही नोंद आढळली नाही</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={s.list} showsVerticalScrollIndicator={false}>
          {filtered.map(row => (
            <PropertyCard key={row.prop.id} row={row} colors={colors}
              expanded={expanded.has(row.prop.id)} onToggle={() => toggle(row.prop.id)} />
          ))}
          <View style={{ height: 48 }} />
        </ScrollView>
      )}
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  root:    { flex: 1 },

  // Header
  header:  { flexDirection: 'row', alignItems: 'flex-end', paddingBottom: 12, paddingHorizontal: 16 },
  backBtn: { padding: 4, marginRight: 10 },
  hTitle:  { color: '#fff', fontSize: 17, fontWeight: '700' },
  hSub:    { color: 'rgba(255,255,255,0.8)', fontSize: 12, marginTop: 1 },
  exportBtn:{ padding: 6, marginLeft: 8 },

  // Totals bar
  totals:  { flexDirection: 'row', flexWrap: 'wrap', paddingVertical: 6, paddingHorizontal: 6, borderBottomWidth: 1, borderBottomColor: '#e0e0e0', backgroundColor: '#fff' },
  tcol:    { alignItems: 'center', paddingHorizontal: 8, paddingVertical: 3, minWidth: 76 },
  tcolLabel:{ fontSize: 10, color: '#888' },
  tcolVal:  { fontSize: 13, fontWeight: '700', marginTop: 1 },

  // Filters
  filterWrap:{ paddingHorizontal: 12, paddingTop: 8, paddingBottom: 6, borderBottomWidth: 1 },
  searchBox: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  searchIn:  { flex: 1, fontSize: 13, padding: 0, marginLeft: 4 },
  chip:      { borderRadius: 16, paddingHorizontal: 10, paddingVertical: 4, marginRight: 6 },
  countRow:  { flexDirection: 'row', alignItems: 'center', marginTop: 6 },
  countTxt:  { flex: 1, fontSize: 11 },
  ecBtn:     { paddingHorizontal: 8, paddingVertical: 2 },

  // List
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  list:   { padding: 10 },

  // Card
  card:     { borderLeftWidth: 4, borderRadius: 8, marginBottom: 8, overflow: 'hidden', elevation: 1, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.07, shadowRadius: 2 },
  cardHead: { flexDirection: 'row', alignItems: 'center', padding: 10, paddingBottom: 6 },
  titleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginBottom: 2 },
  propNo:   { fontSize: 13, fontWeight: '700', marginRight: 6 },
  ward:     { fontSize: 12, marginRight: 6 },
  badge:    { borderRadius: 10, paddingHorizontal: 7, paddingVertical: 1 },
  badgeTxt: { fontSize: 10, fontWeight: '700' },
  ownerName:{ fontSize: 14, fontWeight: '600' },
  addr:     { fontSize: 11, marginTop: 1 },

  // Amount strip
  amtStrip: { flexDirection: 'row', paddingHorizontal: 10, paddingBottom: 8, flexWrap: 'wrap' },
  pill:     { alignItems: 'center', paddingHorizontal: 8, paddingVertical: 4, marginRight: 4, marginBottom: 2, backgroundColor: '#f5f5f5', borderRadius: 6 },
  pillLabel:{ fontSize: 9, color: '#888' },
  pillVal:  { fontSize: 11, fontWeight: '700', marginTop: 1 },

  // Detail
  detail:   { paddingHorizontal: 8, paddingBottom: 10 },
  secLabel: { fontSize: 11, fontWeight: '700', marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.5 },
  noPayment:{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF8E1', borderRadius: 6, padding: 8, marginTop: 6 },
  noPayTxt: { fontSize: 12, color: '#E65100', fontWeight: '600', marginLeft: 6 },
});
