import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, Platform,
  Modal, FlatList, ActivityIndicator, RefreshControl, Alert,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/contexts/AuthContext';
import {
  getTransactions, getProperties, getEmployees,
  formatCurrency, formatDate,
} from '@/lib/storage';
import type { Transaction, Property } from '@/types';

// ── Types ─────────────────────────────────────────────────────────────────
type ReportKind =
  | 'daily' | 'monthly' | 'yearly'
  | 'employee' | 'taxwise' | 'wardwise'
  | 'pending' | 'penalty' | 'topdefault'
  | 'approved' | 'rejected' | 'receipts';

type DrillLevel = 'district' | 'taluka' | 'gp';

interface JurisdRow {
  name: string;
  demand: number;
  collected: number;
  pending: number;
  txCount: number;
  propCount: number;
}

interface HierarchyState {
  level: DrillLevel;
  districtFilter?: string;
  talukaFilter?: string;
  breadcrumbs: string[];
}

interface ModalData {
  title: string;
  rows: { label: string; value: string; sub?: string; tag?: string; tagColor?: string }[];
}

// ── Helpers ───────────────────────────────────────────────────────────────
function today() { return new Date().toISOString().split('T')[0]; }
function thisMonth() { return today().slice(0, 7); }
function thisYear() { return today().slice(0, 4); }
// आर्थिक वर्ष: एप्रिल ते मार्च
function currentFY(): { label: string; start: string; end: string } {
  const d = new Date();
  const month = d.getMonth() + 1; // 1-12
  const year  = d.getFullYear();
  const fyStart = month >= 4 ? year : year - 1;
  const fyEnd   = fyStart + 1;
  return {
    label: `${fyStart}-${String(fyEnd).slice(2)}`,
    start: `${fyStart}-04-01`,
    end:   `${fyEnd}-03-31`,
  };
}
function sumTx(txns: Transaction[], field: keyof Transaction) {
  return txns.reduce((s, t) => s + ((t[field] as number) || 0), 0);
}
// UTF-8 → base64: TextEncoder वापरून exact Devanagari bytes लिहितो
function csvToBase64(str: string): string {
  const bytes = new TextEncoder().encode(str); // exact UTF-8 bytes
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}
function pct(collected: number, demand: number) {
  if (!demand) return 0;
  return Math.round((collected / demand) * 100);
}
function pctColor(p: number) {
  if (p >= 75) return '#2E7D32';
  if (p >= 40) return '#E65100';
  return '#C62828';
}

// ── Build hierarchy rows ──────────────────────────────────────────────────
function buildJurisdRows(
  txns: Transaction[],
  props: Property[],
  level: DrillLevel,
  districtFilter?: string,
  talukaFilter?: string,
): JurisdRow[] {
  const approved = txns.filter(t => t.status === 'approved');

  let filteredTxns = approved;
  let filteredProps = props;

  if (districtFilter) {
    filteredTxns = filteredTxns.filter(t => t.districtName === districtFilter);
    filteredProps = filteredProps.filter(p => p.districtName === districtFilter);
  }
  if (talukaFilter) {
    filteredTxns = filteredTxns.filter(t => t.talukaName === talukaFilter);
    filteredProps = filteredProps.filter(p => p.talukaName === talukaFilter);
  }

  const key = (item: any): string => {
    if (level === 'district') return item.districtName ?? '';
    if (level === 'taluka')   return item.talukaName ?? '';
    return item.gramPanchayatName ?? '';
  };

  // Demand & pending from properties
  const demandMap: Record<string, number> = {};
  const pendingMap: Record<string, number> = {};
  const propCountMap: Record<string, number> = {};
  filteredProps.forEach(p => {
    const k = key(p);
    if (!k) return;
    demandMap[k]    = (demandMap[k]    ?? 0) + (p.totalDemand   ?? 0);
    pendingMap[k]   = (pendingMap[k]   ?? 0) + (p.pendingAmount ?? 0);
    propCountMap[k] = (propCountMap[k] ?? 0) + 1;
  });

  // Collected & tx count from transactions
  const collectedMap: Record<string, number> = {};
  const txCountMap:   Record<string, number> = {};
  filteredTxns.forEach(t => {
    const k = key(t);
    if (!k) return;
    collectedMap[k] = (collectedMap[k] ?? 0) + t.totalAmount;
    txCountMap[k]   = (txCountMap[k]   ?? 0) + 1;
  });

  const allKeys = new Set([...Object.keys(demandMap), ...Object.keys(collectedMap)]);

  return Array.from(allKeys)
    .filter(k => k.trim() !== '')
    .map(k => ({
      name:       k,
      demand:     demandMap[k]    ?? 0,
      collected:  collectedMap[k] ?? 0,
      pending:    pendingMap[k]   ?? Math.max(0, (demandMap[k] ?? 0) - (collectedMap[k] ?? 0)),
      txCount:    txCountMap[k]   ?? 0,
      propCount:  propCountMap[k] ?? 0,
    }))
    .sort((a, b) => b.demand - a.demand);
}

// ── Web CSV download helper ────────────────────────────────────────────────
function webDownloadCsv(csvContent: string, filename: string) {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ── Web PDF download helper ────────────────────────────────────────────────
function webPrintHtml(html: string) {
  const win = window.open('', '_blank');
  if (win) {
    win.document.write(html);
    win.document.close();
    win.onload = () => { win.focus(); win.print(); };
  }
}

// ── Detail report: modal rows → Excel (.xlsx) → share ────────────────────────
async function downloadDetailCsv(
  data: ModalData,
  setDownloading: (v: 'pdf' | 'csv' | 'detail-csv' | null) => void,
) {
  setDownloading('detail-csv');
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const XLSX = require('xlsx');

    const rows = data.rows.filter(r => !r.label.startsWith('─') && (r.label || r.value));
    const hasSub = rows.some(r => r.sub);
    const hasTag = rows.some(r => r.tag);

    // Build header + data as array-of-arrays
    const header: string[] = ['तपशील', 'रक्कम'];
    if (hasSub) header.push('अधिक माहिती');
    if (hasTag) header.push('टॅग');

    const dataRows = rows.map(r => {
      const row: string[] = [r.label ?? '', r.value ?? ''];
      if (hasSub) row.push(r.sub ?? '');
      if (hasTag) row.push(r.tag ?? '');
      return row;
    });

    const ws = XLSX.utils.aoa_to_sheet([header, ...dataRows]);

    // Style header row bold (basic column widths)
    ws['!cols'] = header.map((_, i) => ({ wch: i === 0 ? 28 : 16 }));

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'रिपोर्ट');

    const safe = data.title.replace(/\s+/g, '_').replace(/[^\w\u0900-\u097F_]/g, '');
    const filename = `${safe}_${Date.now()}.xlsx`;
    const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

    if (Platform.OS === 'web') {
      const buf: ArrayBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([buf], { type: mime });
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click();
      document.body.removeChild(a); URL.revokeObjectURL(url);
      return;
    }

    const base64: string = XLSX.write(wb, { bookType: 'xlsx', type: 'base64' });
    const path = (FileSystem.cacheDirectory ?? '') + filename;
    await FileSystem.writeAsStringAsync(path, base64, { encoding: FileSystem.EncodingType.Base64 });
    const canShare = await Sharing.isAvailableAsync();
    if (canShare) {
      await Sharing.shareAsync(path, { mimeType: mime, UTI: 'com.microsoft.excel.xlsx' });
    } else {
      Alert.alert('जतन झाले', `Excel येथे जतन झाली:\n${path}`);
    }
  } catch (e) {
    Alert.alert('त्रुटी', `Excel तयार करताना त्रुटी: ${String(e)}`);
  } finally {
    setDownloading(null);
  }
}

// ── Level labels ──────────────────────────────────────────────────────────
const LEVEL_MR: Record<DrillLevel, string> = {
  district: 'जिल्हानिहाय',
  taluka:   'तालुकानिहाय',
  gp:       'ग्रामपंचायत निहाय',
};
const LEVEL_COL_MR: Record<DrillLevel, string> = {
  district: 'जिल्हा',
  taluka:   'तालुका',
  gp:       'ग्रामपंचायत',
};
const LEVEL_NEXT: Record<DrillLevel, DrillLevel | null> = {
  district: 'taluka',
  taluka:   'gp',
  gp:       null,
};

// ── PDF HTML builder ─────────────────────────────────────────────────────
function buildPdfHtml(title: string, subtitle: string, level: DrillLevel, rows: JurisdRow[]) {
  const colLabel = LEVEL_COL_MR[level];
  const rowsHtml = rows.map(r => {
    const p = pct(r.collected, r.demand);
    return `<tr>
      <td>${r.name}</td>
      <td class="num">${r.propCount}</td>
      <td class="num">₹${r.demand.toLocaleString('en-IN')}</td>
      <td class="num">₹${r.collected.toLocaleString('en-IN')}</td>
      <td class="num">₹${r.pending.toLocaleString('en-IN')}</td>
      <td class="num ${p >= 75 ? 'green' : p >= 40 ? 'orange' : 'red'}">${p}%</td>
    </tr>`;
  }).join('');

  const total = rows.reduce((s, r) => ({
    demand: s.demand + r.demand,
    collected: s.collected + r.collected,
    pending: s.pending + r.pending,
    propCount: s.propCount + r.propCount,
    txCount: s.txCount + r.txCount,
  }), { demand: 0, collected: 0, pending: 0, propCount: 0, txCount: 0 });

  const totalPct = pct(total.collected, total.demand);

  return `<!DOCTYPE html>
<html><head>
<meta charset="UTF-8">
<style>
  body { font-family: Arial, sans-serif; font-size: 12px; margin: 20px; color: #222; }
  h1 { font-size: 18px; margin-bottom: 4px; color: #4E342E; }
  .subtitle { color: #777; font-size: 11px; margin-bottom: 16px; }
  table { width: 100%; border-collapse: collapse; }
  th { background: #6D4C41; color: #fff; padding: 8px 6px; text-align: left; font-size: 11px; }
  td { padding: 7px 6px; border-bottom: 1px solid #eee; }
  .num { text-align: right; }
  .footer-row td { background: #FBE9E7; font-weight: bold; }
  .green { color: #2E7D32; font-weight: bold; }
  .orange { color: #E65100; font-weight: bold; }
  .red { color: #C62828; font-weight: bold; }
</style>
</head><body>
<h1>ग्रामपंचायत कर व्यवस्थापन — ${title}</h1>
<p class="subtitle">${subtitle} · आर्थिक वर्ष २०२५-२६</p>
<table>
  <thead>
    <tr>
      <th>${colLabel}</th>
      <th class="num">मालमत्ता</th>
      <th class="num">एकूण मागणी</th>
      <th class="num">वसुली</th>
      <th class="num">थकबाकी</th>
      <th class="num">वसुली %</th>
    </tr>
  </thead>
  <tbody>
    ${rowsHtml}
    <tr class="footer-row">
      <td>एकूण</td>
      <td class="num">${total.propCount}</td>
      <td class="num">₹${total.demand.toLocaleString('en-IN')}</td>
      <td class="num">₹${total.collected.toLocaleString('en-IN')}</td>
      <td class="num">₹${total.pending.toLocaleString('en-IN')}</td>
      <td class="num ${totalPct >= 75 ? 'green' : totalPct >= 40 ? 'orange' : 'red'}">${totalPct}%</td>
    </tr>
  </tbody>
</table>
</body></html>`;
}

// ── CSV builder ───────────────────────────────────────────────────────────
function buildCsv(level: DrillLevel, rows: JurisdRow[]) {
  const col = LEVEL_COL_MR[level];
  const header = `${col},मालमत्ता संख्या,एकूण मागणी,एकूण वसुली,थकबाकी,वसुली %`;
  const dataRows = rows.map(r =>
    `"${r.name}",${r.propCount},${r.demand},${r.collected},${r.pending},${pct(r.collected, r.demand)}%`
  );
  const total = rows.reduce((s, r) => ({
    demand: s.demand + r.demand, collected: s.collected + r.collected,
    pending: s.pending + r.pending, propCount: s.propCount + r.propCount,
  }), { demand: 0, collected: 0, pending: 0, propCount: 0 });
  dataRows.push(`"एकूण",${total.propCount},${total.demand},${total.collected},${total.pending},${pct(total.collected, total.demand)}%`);
  return [header, ...dataRows].join('\n');
}

// ── Existing report modal builder ─────────────────────────────────────────
function buildModal(kind: ReportKind, txns: Transaction[], props: Property[], employees: { id: string; name: string }[]): ModalData {
  const approved = txns.filter(t => t.status === 'approved');
  switch (kind) {
    case 'daily': {
      const td = today();
      const list = approved.filter(t => t.collectionDate === td);
      return {
        title: `दैनंदिन रिपोर्ट — ${formatDate(td)}`,
        rows: list.length === 0
          ? [{ label: 'आज कोणतीही वसुली नाही', value: '' }]
          : [
            { label: 'एकूण व्यवहार', value: `${list.length}` },
            { label: 'एकूण वसुली', value: formatCurrency(sumTx(list, 'totalAmount')) },
            { label: 'रोख', value: formatCurrency(sumTx(list, 'cashAmount')) },
            { label: 'QR / UPI', value: formatCurrency(sumTx(list, 'qrAmount')) },
            ...list.map(t => ({ label: t.ownerName, value: formatCurrency(t.totalAmount), sub: `${t.propertyNumber} · ${t.collectionTime}` })),
          ],
      };
    }
    case 'monthly': {
      const mo = thisMonth();
      const list = approved.filter(t => t.collectionDate.startsWith(mo));
      const byDay: Record<string, number> = {};
      list.forEach(t => { byDay[t.collectionDate] = (byDay[t.collectionDate] || 0) + t.totalAmount; });
      const days = Object.keys(byDay).sort().reverse();
      return {
        title: `मासिक रिपोर्ट — ${mo}`,
        rows: [
          { label: 'एकूण व्यवहार', value: `${list.length}` },
          { label: 'एकूण वसुली', value: formatCurrency(sumTx(list, 'totalAmount')) },
          { label: '─────────', value: '' },
          ...days.map(d => ({ label: formatDate(d), value: formatCurrency(byDay[d]), sub: `${list.filter(t => t.collectionDate === d).length} व्यवहार` })),
        ],
      };
    }
    case 'yearly': {
      const fy = currentFY();
      const list = approved.filter(t => t.collectionDate >= fy.start && t.collectionDate <= fy.end);
      const byMonth: Record<string, number> = {};
      list.forEach(t => { const m = t.collectionDate.slice(0, 7); byMonth[m] = (byMonth[m] || 0) + t.totalAmount; });
      const months = Object.keys(byMonth).sort().reverse();
      const MONTH_MR: Record<string, string> = { '01': 'जानेवारी', '02': 'फेब्रुवारी', '03': 'मार्च', '04': 'एप्रिल', '05': 'मे', '06': 'जून', '07': 'जुलै', '08': 'ऑगस्ट', '09': 'सप्टेंबर', '10': 'ऑक्टोबर', '11': 'नोव्हेंबर', '12': 'डिसेंबर' };
      return {
        title: `वार्षिक रिपोर्ट — आ.व. ${fy.label}`,
        rows: [
          { label: 'एकूण व्यवहार', value: `${list.length}` },
          { label: 'एकूण वसुली', value: formatCurrency(sumTx(list, 'totalAmount')) },
          { label: '─────────', value: '' },
          ...months.map(m => ({ label: `${MONTH_MR[m.slice(5)] ?? m.slice(5)}-${m.slice(0, 4)}`, value: formatCurrency(byMonth[m]), sub: `${list.filter(t => t.collectionDate.startsWith(m)).length} व्यवहार` })),
        ],
      };
    }
    case 'employee': {
      const byEmp: Record<string, { name: string; count: number; total: number }> = {};
      approved.forEach(t => {
        if (!byEmp[t.employeeId]) byEmp[t.employeeId] = { name: t.employeeName, count: 0, total: 0 };
        byEmp[t.employeeId].count++;
        byEmp[t.employeeId].total += t.totalAmount;
      });
      const empList = Object.values(byEmp).sort((a, b) => b.total - a.total);
      return {
        title: 'कर्मचारीनिहाय रिपोर्ट',
        rows: empList.length === 0
          ? [{ label: 'कोणताही डेटा नाही', value: '' }]
          : empList.map(e => ({ label: e.name, value: formatCurrency(e.total), sub: `${e.count} व्यवहार` })),
      };
    }
    case 'taxwise': {
      const totals: Record<string, number> = {};
      approved.forEach(t => t.items?.forEach(it => {
        totals[it.taxTypeMarathi] = (totals[it.taxTypeMarathi] || 0) + it.netAmount;
      }));
      return {
        title: 'करप्रकारनिहाय रिपोर्ट',
        rows: Object.keys(totals).length === 0
          ? [{ label: 'कोणताही डेटा नाही', value: '' }]
          : Object.entries(totals).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: k, value: formatCurrency(v) })),
      };
    }
    case 'wardwise': {
      const byWard: Record<string, { count: number; total: number }> = {};
      approved.forEach(t => {
        const prop = props.find(p => p.id === t.propertyId);
        const w = prop?.ward ?? 'अज्ञात';
        if (!byWard[w]) byWard[w] = { count: 0, total: 0 };
        byWard[w].count++;
        byWard[w].total += t.totalAmount;
      });
      return {
        title: 'वार्डनिहाय रिपोर्ट',
        rows: Object.keys(byWard).length === 0
          ? [{ label: 'कोणताही डेटा नाही', value: '' }]
          : Object.entries(byWard).sort((a, b) => b[1].total - a[1].total).map(([w, v]) => ({ label: w, value: formatCurrency(v.total), sub: `${v.count} व्यवहार` })),
      };
    }
    case 'pending': {
      const pendingProps = props.filter(p => p.pendingAmount > 0).sort((a, b) => b.pendingAmount - a.pendingAmount);
      return {
        title: 'प्रलंबित रकमांचा तपशील',
        rows: [
          { label: 'एकूण मालमत्ता', value: `${pendingProps.length}` },
          { label: 'एकूण थकबाकी', value: formatCurrency(pendingProps.reduce((s, p) => s + p.pendingAmount, 0)) },
          { label: '─────────', value: '' },
          ...pendingProps.map(p => ({ label: p.ownerName, value: formatCurrency(p.pendingAmount), sub: p.propertyNumber, tag: 'प्रलंबित', tagColor: '#C62828' })),
        ],
      };
    }
    case 'penalty': {
      const withPenalty = props.filter(p => p.penalty > 0).sort((a, b) => b.penalty - a.penalty);
      return {
        title: 'दंड रिपोर्ट',
        rows: [
          { label: 'एकूण दंड रक्कम', value: formatCurrency(withPenalty.reduce((s, p) => s + p.penalty, 0)) },
          { label: '─────────', value: '' },
          ...withPenalty.map(p => ({ label: p.ownerName, value: formatCurrency(p.penalty), sub: p.propertyNumber })),
        ],
      };
    }
    case 'topdefault': {
      const top10 = props.filter(p => p.pendingAmount > 0).sort((a, b) => b.pendingAmount - a.pendingAmount).slice(0, 10);
      return {
        title: 'शीर्ष थकबाकीदार',
        rows: top10.map((p, i) => ({ label: `${i + 1}. ${p.ownerName}`, value: formatCurrency(p.pendingAmount), sub: `${p.propertyNumber} · ${p.ward}` })),
      };
    }
    case 'approved': {
      const list = txns.filter(t => t.status === 'approved');
      return {
        title: 'मंजूर व्यवहार',
        rows: [
          { label: 'एकूण मंजूर', value: `${list.length}` },
          { label: 'एकूण रक्कम', value: formatCurrency(sumTx(list, 'totalAmount')) },
          { label: '─────────', value: '' },
          ...list.slice(0, 20).map(t => ({ label: t.ownerName, value: formatCurrency(t.totalAmount), sub: `${t.receiptNumber} · ${formatDate(t.collectionDate)}`, tag: '✓ मंजूर', tagColor: '#2E7D32' })),
        ],
      };
    }
    case 'rejected': {
      const list = txns.filter(t => t.status === 'rejected');
      return {
        title: 'नाकारलेले व्यवहार',
        rows: list.length === 0
          ? [{ label: 'कोणतेही नाकारलेले व्यवहार नाहीत', value: '' }]
          : list.map(t => ({ label: t.ownerName, value: formatCurrency(t.totalAmount), sub: `${t.receiptNumber} · ${t.rejectReason ?? ''}`, tag: '✗ नाकारले', tagColor: '#C62828' })),
      };
    }
    case 'receipts': {
      const list = txns.filter(t => t.status === 'approved');
      return {
        title: 'पावती नोंदवही',
        rows: list.map(t => ({ label: t.receiptNumber, value: formatCurrency(t.totalAmount), sub: `${t.ownerName} · ${formatDate(t.collectionDate)}` })),
      };
    }
    default: return { title: '', rows: [] };
  }
}

// ── Report groups config ──────────────────────────────────────────────────
const REPORT_GROUPS: { title: string; items: { label: string; icon: string; desc: string; kind: ReportKind }[] }[] = [
  {
    title: 'वसुली रिपोर्ट',
    items: [
      { label: 'दैनंदिन रिपोर्ट',  icon: 'calendar-today',         desc: 'आजची संपूर्ण वसुली',        kind: 'daily' },
      { label: 'मासिक रिपोर्ट',    icon: 'calendar-month-outline', desc: 'मासिक वसुली सारांश',        kind: 'monthly' },
      { label: 'वार्षिक रिपोर्ट',  icon: 'calendar-range-outline', desc: 'वार्षिक वसुली आढावा',       kind: 'yearly' },
    ],
  },
  {
    title: 'विश्लेषण रिपोर्ट',
    items: [
      { label: 'कर्मचारी रिपोर्ट',    icon: 'account-tie-outline',       desc: 'कर्मचारीनिहाय कामगिरी',    kind: 'employee' },
      { label: 'करनिहाय रिपोर्ट',     icon: 'tag-multiple-outline',      desc: 'करप्रकारनिहाय वसुली',      kind: 'taxwise' },
      { label: 'वार्डनिहाय रिपोर्ट',  icon: 'map-marker-radius-outline', desc: 'वार्डनिहाय वसुली',         kind: 'wardwise' },
    ],
  },
  {
    title: 'थकबाकी रिपोर्ट',
    items: [
      { label: 'प्रलंबित रिपोर्ट',   icon: 'alert-circle-outline',  desc: 'प्रलंबित रकमांचा तपशील',  kind: 'pending' },
      { label: 'दंड रिपोर्ट',        icon: 'gavel',                 desc: 'दंड आणि शुल्क विवरण',     kind: 'penalty' },
      { label: 'शीर्ष थकबाकीदार',    icon: 'account-alert-outline', desc: 'सर्वाधिक थकबाकी',          kind: 'topdefault' },
    ],
  },
  {
    title: 'मंजुरी रिपोर्ट',
    items: [
      { label: 'मंजूर व्यवहार',     icon: 'check-circle-outline', desc: 'मंजूर झालेले सर्व व्यवहार',       kind: 'approved' },
      { label: 'नाकारलेले व्यवहार', icon: 'close-circle-outline', desc: 'नाकारलेल्या व्यवहारांचे विश्लेषण', kind: 'rejected' },
      { label: 'पावती नोंदवही',     icon: 'receipt',              desc: 'सर्व पावत्यांची नोंद',            kind: 'receipts' },
    ],
  },
];

// ── Role-based report filtering ───────────────────────────────────────────
// Higher-level roles (super_admin / district / taluka) work at aggregate level.
// GP-operational reports (ward-wise, penalty, pending, approvals, receipts)
// are only meaningful for gramsevak / employee / sarpanch / citizen.
const HIGHER_ROLES = new Set(['super_admin', 'district_officer', 'taluka_officer']);

// Kinds hidden for higher-level roles
const HIDDEN_FOR_HIGHER = new Set<ReportKind>([
  'wardwise',   // Ward breakdown — only meaningful at GP level
  'pending',    // Individual property pending — GP-level detail
  'penalty',    // Individual property penalty — GP-level detail
  'approved',   // Per-transaction approval log — GP operational
  'rejected',   // Per-transaction rejection log — GP operational
  'receipts',   // Receipt register — GP operational
]);

const getFilteredGroups = (role?: string) => {
  const isHigher = !!(role && HIGHER_ROLES.has(role));
  return REPORT_GROUPS
    .map(group => ({
      ...group,
      items: isHigher
        ? group.items.filter(item => !HIDDEN_FOR_HIGHER.has(item.kind))
        : group.items,
    }))
    .filter(group => group.items.length > 0);
};

// ── Main Screen ───────────────────────────────────────────────────────────
export default function ReportsScreen() {
  const colors   = useColors();
  const insets   = useSafeAreaInsets();
  const topPad   = Platform.OS === 'web' ? 67 : insets.top;
  const { user } = useAuth();

  const router = useRouter();

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [properties,   setProperties]   = useState<Property[]>([]);
  const [employees,    setEmployees]     = useState<{ id: string; name: string }[]>([]);
  const [loading,    setLoading]    = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Detail modal (existing reports)
  const [modal, setModal] = useState<ModalData | null>(null);

  // Hierarchy modal
  const [hierVisible, setHierVisible] = useState(false);
  const [hierState,   setHierState]   = useState<HierarchyState | null>(null);
  const [downloading, setDownloading] = useState<'pdf' | 'csv' | 'detail-csv' | null>(null);

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [txns, props, emps] = await Promise.all([getTransactions(), getProperties(), getEmployees()]);
      setTransactions(txns);
      setProperties(props);
      setEmployees(emps.map(e => ({ id: e.id, name: e.name })));
    } catch (e) {
      console.warn('[reports] load error', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  // ── Hierarchy helpers ────────────────────────────────────────────────────
  const roleInitialLevel = (): DrillLevel => {
    if (!user) return 'gp';
    if (user.role === 'super_admin')     return 'district';
    if (user.role === 'district_officer') return 'taluka';
    return 'gp';
  };

  const openHierarchy = () => {
    if (!user) return;
    const level = roleInitialLevel();
    const crumbs: string[] = [];
    if (level === 'taluka') crumbs.push(user.districtName ?? '');
    if (level === 'gp')     { crumbs.push(user.districtName ?? ''); crumbs.push(user.talukaName ?? ''); }
    setHierState({
      level,
      districtFilter: level !== 'district' ? user.districtName : undefined,
      talukaFilter:   level === 'gp'       ? user.talukaName   : undefined,
      breadcrumbs: crumbs,
    });
    setHierVisible(true);
  };

  const drillDown = (row: JurisdRow) => {
    if (!hierState) return;
    const nextLevel = LEVEL_NEXT[hierState.level];
    if (!nextLevel) return; // GP is leaf

    const newFilter = hierState.level === 'district'
      ? { districtFilter: row.name, talukaFilter: undefined }
      : { districtFilter: hierState.districtFilter, talukaFilter: row.name };

    setHierState({
      level: nextLevel,
      ...newFilter,
      breadcrumbs: [...hierState.breadcrumbs, row.name],
    });
  };

  const navigateToCrumb = (index: number) => {
    if (!hierState || !user) return;
    const initLevel = roleInitialLevel();
    // index 0 = first breadcrumb (initial level label or district name)
    const depthFromInit = index; // 0 = at initial level
    const levels: DrillLevel[] = ['district', 'taluka', 'gp'];
    const initIdx = levels.indexOf(initLevel);
    const targetLevel = levels[initIdx + depthFromInit] ?? initLevel;

    setHierState(prev => {
      if (!prev) return prev;
      const crumbs = prev.breadcrumbs.slice(0, index + 1);
      // Reconstruct filters from breadcrumbs
      const districtFilter = initLevel !== 'district'
        ? user.districtName
        : (crumbs[1] ?? undefined); // crumb[0] is state label
      const talukaFilter = initLevel === 'gp'
        ? user.talukaName
        : (initLevel === 'district' && targetLevel === 'gp' ? crumbs[2] : undefined);
      return { level: targetLevel, districtFilter, talukaFilter, breadcrumbs: crumbs };
    });
  };

  // ── Download handlers ────────────────────────────────────────────────────
  const downloadPdf = async (title: string, rows: JurisdRow[]) => {
    if (!hierState) return;
    setDownloading('pdf');
    try {
      const subtitle = hierState.breadcrumbs.join(' › ');
      const html = buildPdfHtml(title, subtitle, hierState.level, rows);

      if (Platform.OS === 'web') {
        webPrintHtml(html);
        return;
      }

      const { uri } = await Print.printToFileAsync({ html, base64: false });
      const dest = (FileSystem.cacheDirectory ?? '') + `report_${Date.now()}.pdf`;
      // copyAsync is safer than the deprecated moveAsync
      await FileSystem.copyAsync({ from: uri, to: dest });
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(dest, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
      } else {
        Alert.alert('जतन झाले', `PDF येथे जतन झाला:\n${dest}`);
      }
    } catch (e) {
      Alert.alert('त्रुटी', `PDF तयार करताना त्रुटी: ${String(e)}`);
    } finally {
      setDownloading(null);
    }
  };

  const downloadCsv = async (rows: JurisdRow[]) => {
    if (!hierState) return;
    setDownloading('csv');
    try {
      const csv = '\uFEFF' + buildCsv(hierState.level, rows);
      const filename = `report_${Date.now()}.csv`;

      if (Platform.OS === 'web') {
        webDownloadCsv(csv, filename);
        return;
      }

      const path = (FileSystem.cacheDirectory ?? '') + filename;
      await FileSystem.writeAsStringAsync(path, csvToBase64(csv), { encoding: FileSystem.EncodingType.Base64 });
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(path, { mimeType: 'text/csv;charset=utf-8', UTI: 'public.comma-separated-values-text' });
      } else {
        Alert.alert('जतन झाले', `CSV येथे जतन झाली:\n${path}`);
      }
    } catch (e) {
      Alert.alert('त्रुटी', `CSV तयार करताना त्रुटी: ${String(e)}`);
    } finally {
      setDownloading(null);
    }
  };

  // ── Summary stats ────────────────────────────────────────────────────────
  const approved     = transactions.filter(t => t.status === 'approved');
  const todayTotal   = sumTx(approved.filter(t => t.collectionDate === today()), 'totalAmount');
  const monthTotal   = sumTx(approved.filter(t => t.collectionDate.startsWith(thisMonth())), 'totalAmount');
  const pendingTotal = properties.reduce((s, p) => s + p.pendingAmount, 0);

  const showHierarchySection = user &&
    ['super_admin', 'district_officer', 'taluka_officer'].includes(user.role);

  // Show "मागणी व वसुली नोंदवही" for GP-operational roles
  const showDemandRegister = user &&
    ['gramsevak', 'employee', 'sarpanch'].includes(user.role);

  // Current hierarchy rows (computed from state)
  const hierRows = hierState
    ? buildJurisdRows(transactions, properties, hierState.level, hierState.districtFilter, hierState.talukaFilter)
    : [];

  const hierTitle = hierState ? LEVEL_MR[hierState.level] : '';

  const hierTotal = hierRows.reduce((s, r) => ({
    demand: s.demand + r.demand,
    collected: s.collected + r.collected,
    pending: s.pending + r.pending,
    propCount: s.propCount + r.propCount,
  }), { demand: 0, collected: 0, pending: 0, propCount: 0 });

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 8 }]}>
        <Text style={styles.headerTitle}>रिपोर्ट</Text>
        <Text style={styles.headerSub}>आर्थिक वर्ष २०२५-२६</Text>
      </View>

      {loading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color="#6D4C41" />
          <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>डेटा लोड होत आहे…</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 80 }}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(true); }} colors={['#6D4C41']} />}
        >
          {/* Summary Cards */}
          <View style={styles.summaryRow}>
            <SummaryCard label="आजची वसुली"  value={formatCurrency(todayTotal)}   icon="cash"           color="#2E7D32" colors={colors} />
            <SummaryCard label="मासिक वसुली" value={formatCurrency(monthTotal)}   icon="calendar-month" color="#1565C0" colors={colors} />
            <SummaryCard label="एकूण थकबाकी" value={formatCurrency(pendingTotal)} icon="alert-circle"   color="#C62828" colors={colors} />
          </View>

          {/* Hierarchical Report Entry (district/taluka/super_admin only) */}
          {showHierarchySection && (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>श्रेणीबद्ध रिपोर्ट</Text>
              <TouchableOpacity
                style={[styles.hierCard, { backgroundColor: '#4E342E' }]}
                onPress={openHierarchy}
                activeOpacity={0.85}
              >
                <View style={styles.hierCardLeft}>
                  <MaterialCommunityIcons name="sitemap" size={28} color="#FFCCBC" />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.hierCardTitle}>
                      {user?.role === 'super_admin'      ? 'जिल्हा → तालुका → ग्रामपंचायत रिपोर्ट' :
                       user?.role === 'district_officer' ? 'तालुका → ग्रामपंचायत रिपोर्ट' :
                       'ग्रामपंचायत निहाय रिपोर्ट'}
                    </Text>
                    <Text style={styles.hierCardSub}>
                      {user?.role === 'super_admin'      ? 'सर्व जिल्ह्यांचा एकत्रित तुलनात्मक आढावा' :
                       user?.role === 'district_officer' ? `${user.districtName} जिल्ह्यातील तालुकानिहाय आढावा` :
                       `${user?.talukaName} तालुक्यातील GP निहाय आढावा`}
                    </Text>
                  </View>
                </View>
                <View style={styles.hierCardRight}>
                  <View style={styles.downloadBadge}>
                    <MaterialCommunityIcons name="file-pdf-box" size={14} color="#fff" />
                    <Text style={styles.downloadBadgeText}>PDF</Text>
                  </View>
                  <View style={[styles.downloadBadge, { backgroundColor: '#2E7D32' }]}>
                    <MaterialCommunityIcons name="microsoft-excel" size={14} color="#fff" />
                    <Text style={styles.downloadBadgeText}>Excel</Text>
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={22} color="#FFCCBC" style={{ marginTop: 4 }} />
                </View>
              </TouchableOpacity>
            </View>
          )}

          {/* मागणी व वसुली नोंदवही — GP-level roles only */}
          {showDemandRegister && (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>मालमत्ता नोंदवही</Text>
              <TouchableOpacity
                style={[styles.hierCard, { backgroundColor: '#1B5E20' }]}
                onPress={() => router.push('/demand-collection-report')}
                activeOpacity={0.85}
              >
                <View style={styles.hierCardLeft}>
                  <MaterialCommunityIcons name="book-open-page-variant" size={28} color="#A5D6A7" />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.hierCardTitle}>मागणी व वसुली नोंदवही</Text>
                    <Text style={styles.hierCardSub}>
                      सर्व मालमत्तांची करमागणी व वसुली — property-wise तपशील
                    </Text>
                  </View>
                </View>
                <View style={styles.hierCardRight}>
                  <View style={[styles.downloadBadge, { backgroundColor: '#2E7D32' }]}>
                    <MaterialCommunityIcons name="microsoft-excel" size={14} color="#fff" />
                    <Text style={styles.downloadBadgeText}>Excel</Text>
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={22} color="#A5D6A7" style={{ marginTop: 4 }} />
                </View>
              </TouchableOpacity>
            </View>
          )}

          {/* Existing Report Groups — filtered by role */}
          {getFilteredGroups(user?.role).map(group => {
            if (group.items.length === 0) return null;
            return (
              <View key={group.title} style={styles.section}>
                <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>{group.title}</Text>
                {group.items.map(item => (
                  <TouchableOpacity
                    key={item.kind}
                    style={[styles.reportItem, { backgroundColor: colors.card, borderColor: colors.border }]}
                    onPress={() => setModal(buildModal(item.kind, transactions, properties, employees))}
                    activeOpacity={0.75}
                  >
                    <View style={[styles.reportIcon, { backgroundColor: colors.accent }]}>
                      <MaterialCommunityIcons name={item.icon as any} size={22} color={colors.primary} />
                    </View>
                    <View style={styles.reportText}>
                      <Text style={[styles.reportLabel, { color: colors.foreground }]}>{item.label}</Text>
                      <Text style={[styles.reportDesc,  { color: colors.mutedForeground }]}>{item.desc}</Text>
                    </View>
                    <MaterialCommunityIcons name="chevron-right" size={20} color={colors.mutedForeground} />
                  </TouchableOpacity>
                ))}
              </View>
            );
          })}
        </ScrollView>
      )}

      {/* ── Hierarchy Modal ───────────────────────────────────────────────── */}
      <Modal visible={hierVisible} animationType="slide" transparent={false} onRequestClose={() => setHierVisible(false)}>
        <View style={[styles.hierModalContainer, { backgroundColor: colors.background }]}>
          {/* Modal Header */}
          <View style={[styles.hierModalHeader, { backgroundColor: '#4E342E', paddingTop: topPad + 8 }]}>
            <TouchableOpacity onPress={() => setHierVisible(false)} style={styles.hierBackBtn}>
              <MaterialCommunityIcons name="arrow-left" size={22} color="#fff" />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={styles.hierModalTitle}>{hierTitle}</Text>
              <Text style={styles.hierModalSub}>आर्थिक वर्ष २०२५-२६</Text>
            </View>
          </View>

          {/* Breadcrumb */}
          {hierState && hierState.breadcrumbs.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[styles.breadcrumbBar, { borderBottomColor: colors.border }]} contentContainerStyle={{ alignItems: 'center', padding: 10, gap: 4 }}>
              {hierState.breadcrumbs.map((crumb, i) => (
                <React.Fragment key={i}>
                  {i > 0 && <MaterialCommunityIcons name="chevron-right" size={14} color={colors.mutedForeground} />}
                  <TouchableOpacity onPress={() => navigateToCrumb(i)}>
                    <Text style={[styles.crumb, i === hierState.breadcrumbs.length - 1
                      ? { color: colors.foreground, fontWeight: '700' }
                      : { color: colors.primary }]}
                    >{crumb}</Text>
                  </TouchableOpacity>
                </React.Fragment>
              ))}
            </ScrollView>
          )}

          {/* Table Header */}
          <View style={[styles.tableHeader, { backgroundColor: colors.accent, borderBottomColor: colors.border }]}>
            <Text style={[styles.thName, { color: colors.foreground }]}>{LEVEL_COL_MR[hierState?.level ?? 'gp']}</Text>
            <Text style={[styles.thNum,  { color: colors.foreground }]}>मागणी</Text>
            <Text style={[styles.thNum,  { color: colors.foreground }]}>वसुली</Text>
            <Text style={[styles.thNum,  { color: colors.foreground }]}>थकबाकी</Text>
            <Text style={[styles.thPct,  { color: colors.foreground }]}>%</Text>
          </View>

          {/* Table Rows */}
          <FlatList
            data={hierRows}
            keyExtractor={r => r.name}
            contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}
            ListEmptyComponent={
              <View style={styles.emptyBox}>
                <MaterialCommunityIcons name="database-off-outline" size={40} color={colors.mutedForeground} />
                <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>कोणताही डेटा नाही</Text>
              </View>
            }
            renderItem={({ item }) => {
              const p = pct(item.collected, item.demand);
              const canDrill = LEVEL_NEXT[hierState?.level ?? 'gp'] !== null;
              return (
                <TouchableOpacity
                  style={[styles.tableRow, { borderBottomColor: colors.border }]}
                  onPress={() => canDrill && drillDown(item)}
                  activeOpacity={canDrill ? 0.7 : 1}
                >
                  <View style={styles.tdNameCol}>
                    <Text style={[styles.tdName, { color: colors.foreground }]} numberOfLines={2}>{item.name}</Text>
                    <Text style={[styles.tdSub, { color: colors.mutedForeground }]}>{item.propCount} मालमत्ता · {item.txCount} व्यवहार</Text>
                  </View>
                  <Text style={[styles.tdNum, { color: colors.foreground }]}>{shortCurrency(item.demand)}</Text>
                  <Text style={[styles.tdNum, { color: '#2E7D32' }]}>{shortCurrency(item.collected)}</Text>
                  <Text style={[styles.tdNum, { color: '#C62828' }]}>{shortCurrency(item.pending)}</Text>
                  <View style={styles.tdPctCol}>
                    <Text style={[styles.tdPct, { color: pctColor(p) }]}>{p}%</Text>
                    {canDrill && <MaterialCommunityIcons name="chevron-right" size={14} color={colors.mutedForeground} />}
                  </View>
                </TouchableOpacity>
              );
            }}
            ListFooterComponent={hierRows.length > 0 ? (
              <View style={[styles.tableFooter, { backgroundColor: colors.accent, borderTopColor: colors.border }]}>
                <Text style={[styles.tdName, styles.footerLabel, { color: colors.foreground }]}>एकूण</Text>
                <Text style={[styles.tdNum, { color: colors.foreground, fontWeight: '800' }]}>{shortCurrency(hierTotal.demand)}</Text>
                <Text style={[styles.tdNum, { color: '#2E7D32', fontWeight: '800' }]}>{shortCurrency(hierTotal.collected)}</Text>
                <Text style={[styles.tdNum, { color: '#C62828', fontWeight: '800' }]}>{shortCurrency(hierTotal.pending)}</Text>
                <Text style={[styles.tdPct, { color: pctColor(pct(hierTotal.collected, hierTotal.demand)), fontWeight: '800' }]}>
                  {pct(hierTotal.collected, hierTotal.demand)}%
                </Text>
              </View>
            ) : null}
          />

          {/* Download Buttons */}
          {hierRows.length > 0 && (
            <View style={[styles.downloadBar, { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom: insets.bottom + 8 }]}>
              <TouchableOpacity
                style={[styles.downloadBtn, { backgroundColor: '#C62828' }]}
                onPress={() => downloadPdf(hierTitle, hierRows)}
                disabled={!!downloading}
              >
                {downloading === 'pdf'
                  ? <ActivityIndicator size="small" color="#fff" />
                  : <MaterialCommunityIcons name="file-pdf-box" size={20} color="#fff" />}
                <Text style={styles.downloadBtnText}>PDF डाउनलोड</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.downloadBtn, { backgroundColor: '#2E7D32' }]}
                onPress={() => downloadCsv(hierRows)}
                disabled={!!downloading}
              >
                {downloading === 'csv'
                  ? <ActivityIndicator size="small" color="#fff" />
                  : <MaterialCommunityIcons name="microsoft-excel" size={20} color="#fff" />}
                <Text style={styles.downloadBtnText}>Excel डाउनलोड</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </Modal>

      {/* ── Detail Modal (existing reports) ──────────────────────────────── */}
      <Modal visible={!!modal} animationType="slide" transparent onRequestClose={() => setModal(null)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, { backgroundColor: colors.background }]}>

            {/* ── Colored header bar ── */}
            <View style={[styles.modalHeader, { backgroundColor: colors.primary }]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitleText} numberOfLines={2}>{modal?.title}</Text>
              </View>
              <TouchableOpacity onPress={() => setModal(null)} style={styles.modalCloseBtn}>
                <MaterialCommunityIcons name="close-circle" size={26} color="rgba(255,255,255,0.8)" />
              </TouchableOpacity>
            </View>

            {(() => {
              const rows = modal?.rows ?? [];
              // Split at first divider row
              const divIdx = rows.findIndex(r => r.label.startsWith('─'));
              const summaryRows = divIdx > 0 ? rows.slice(0, divIdx) : [];
              const detailRows  = divIdx > 0 ? rows.slice(divIdx + 1) : rows;

              return (
                <FlatList
                  data={detailRows}
                  keyExtractor={(_, i) => String(i)}
                  contentContainerStyle={{ paddingBottom: 8 }}
                  ListHeaderComponent={
                    summaryRows.length > 0 ? (
                      <View style={[styles.summaryGrid, { backgroundColor: colors.background }]}>
                        {summaryRows.map((r, i) => (
                          <View
                            key={i}
                            style={[
                              styles.metricCard,
                              { backgroundColor: colors.card, borderColor: colors.border },
                              summaryRows.length % 2 !== 0 && i === summaryRows.length - 1
                                ? { width: '100%' } : {},
                            ]}
                          >
                            <Text style={[styles.metricValue, { color: colors.primary }]}>{r.value}</Text>
                            <Text style={[styles.metricLabel, { color: colors.mutedForeground }]}>{r.label}</Text>
                          </View>
                        ))}
                      </View>
                    ) : null
                  }
                  ListEmptyComponent={
                    <View style={styles.emptyBox}>
                      <MaterialCommunityIcons name="file-search-outline" size={40} color={colors.mutedForeground} />
                      <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>कोणताही डेटा नाही</Text>
                    </View>
                  }
                  renderItem={({ item, index }) => (
                    <View style={[
                      styles.detailRow,
                      { backgroundColor: index % 2 === 0 ? colors.card : colors.background, borderBottomColor: colors.border },
                    ]}>
                      {/* Serial number */}
                      <View style={styles.detailSerial}>
                        <Text style={[styles.detailSerialTxt, { color: colors.mutedForeground }]}>{index + 1}</Text>
                      </View>
                      {/* Label + sub */}
                      <View style={styles.detailLeft}>
                        <Text style={[styles.detailLabel, { color: colors.foreground }]} numberOfLines={2}>{item.label}</Text>
                        {!!item.sub && (
                          <Text style={[styles.detailSub, { color: colors.mutedForeground }]} numberOfLines={1}>{item.sub}</Text>
                        )}
                      </View>
                      {/* Value + tag */}
                      <View style={styles.detailRight}>
                        {!!item.value && (
                          <Text style={[styles.detailValue, {
                            color: item.tagColor === '#C62828' ? '#C62828'
                                 : item.tagColor === '#2E7D32' ? '#2E7D32'
                                 : colors.primary,
                          }]}>{item.value}</Text>
                        )}
                        {!!item.tag && (
                          <View style={[styles.tag, { backgroundColor: item.tagColor ?? colors.primary }]}>
                            <Text style={styles.tagText}>{item.tag}</Text>
                          </View>
                        )}
                      </View>
                    </View>
                  )}
                />
              );
            })()}

            {/* ── Download bar ── */}
            <View style={[styles.modalDownloadBar, { borderTopColor: colors.border, paddingBottom: insets.bottom + 8, backgroundColor: colors.card }]}>
              <TouchableOpacity
                style={[styles.modalDownloadBtn, { backgroundColor: '#2E7D32' }]}
                onPress={() => modal && downloadDetailCsv(modal, setDownloading)}
                disabled={downloading === 'detail-csv'}
              >
                {downloading === 'detail-csv'
                  ? <ActivityIndicator size="small" color="#fff" />
                  : <MaterialCommunityIcons name="microsoft-excel" size={18} color="#fff" />}
                <Text style={styles.downloadBtnText}>Excel डाउनलोड</Text>
              </TouchableOpacity>
            </View>

          </View>
        </View>
      </Modal>
    </View>
  );
}

// ── Compact currency (₹1.2L, ₹45K) ──────────────────────────────────────
function shortCurrency(n: number) {
  if (n >= 100000) return `₹${(n / 100000).toFixed(1)}L`;
  if (n >= 1000)   return `₹${(n / 1000).toFixed(0)}K`;
  return `₹${n}`;
}

// ── Sub-component: Summary Card ───────────────────────────────────────────
function SummaryCard({ label, value, icon, color, colors }: {
  label: string; value: string; icon: string; color: string;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <View style={[styles.summaryCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <MaterialCommunityIcons name={icon as any} size={20} color={color} />
      <Text style={[styles.summaryValue, { color: colors.foreground }]}>{value}</Text>
      <Text style={[styles.summaryLabel, { color: colors.mutedForeground }]}>{label}</Text>
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { backgroundColor: '#6D4C41', paddingHorizontal: 16, paddingBottom: 14, gap: 4 },
  headerTitle: { color: '#fff', fontSize: 22, fontWeight: '800' },
  headerSub:   { color: 'rgba(255,255,255,0.8)', fontSize: 13 },

  loadingBox:  { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  loadingText: { fontSize: 14 },

  summaryRow:   { flexDirection: 'row', gap: 8, marginBottom: 16 },
  summaryCard:  { flex: 1, borderRadius: 12, borderWidth: 1, padding: 10, alignItems: 'center', gap: 4 },
  summaryValue: { fontSize: 13, fontWeight: '800' },
  summaryLabel: { fontSize: 10, textAlign: 'center' },

  section:      { marginBottom: 16 },
  sectionTitle: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8 },

  // Hierarchy entry card
  hierCard:      { borderRadius: 14, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  hierCardLeft:  { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  hierCardTitle: { color: '#fff', fontSize: 15, fontWeight: '800', marginBottom: 2 },
  hierCardSub:   { color: 'rgba(255,255,255,0.75)', fontSize: 12 },
  hierCardRight: { alignItems: 'flex-end', gap: 6 },
  downloadBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#C62828', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  downloadBadgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },

  // Existing report items
  reportItem:  { flexDirection: 'row', alignItems: 'center', borderRadius: 12, borderWidth: 1, padding: 14, marginBottom: 8, gap: 12 },
  reportIcon:  { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  reportText:  { flex: 1 },
  reportLabel: { fontSize: 14, fontWeight: '700' },
  reportDesc:  { fontSize: 12, marginTop: 2 },

  // Hierarchy Modal
  hierModalContainer: { flex: 1 },
  hierModalHeader:    { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 14, gap: 12 },
  hierBackBtn:        { padding: 4 },
  hierModalTitle:     { color: '#fff', fontSize: 18, fontWeight: '800' },
  hierModalSub:       { color: 'rgba(255,255,255,0.75)', fontSize: 12 },

  breadcrumbBar:  { borderBottomWidth: 1, maxHeight: 44 },

  // Table
  tableHeader: { flexDirection: 'row', paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 1 },
  thName:  { flex: 2.5, fontSize: 11, fontWeight: '700' },
  thNum:   { width: 54, fontSize: 10, fontWeight: '700', textAlign: 'right' },
  thPct:   { width: 40, fontSize: 10, fontWeight: '700', textAlign: 'right' },

  tableRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  tdNameCol: { flex: 2.5 },
  tdName:  { fontSize: 13, fontWeight: '600' },
  tdSub:   { fontSize: 10, marginTop: 1 },
  tdNum:   { width: 54, fontSize: 12, fontWeight: '700', textAlign: 'right' },
  tdPctCol:{ width: 40, alignItems: 'flex-end', flexDirection: 'row', justifyContent: 'flex-end', gap: 2 },
  tdPct:   { fontSize: 12, fontWeight: '700' },

  tableFooter: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, borderTopWidth: 1 },
  footerLabel: { flex: 2.5, fontWeight: '800' },

  emptyBox:  { alignItems: 'center', justifyContent: 'center', padding: 48, gap: 12 },
  emptyText: { fontSize: 14 },

  // Download bar
  downloadBar: { flexDirection: 'row', gap: 12, padding: 12, borderTopWidth: 1 },
  downloadBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 10, paddingVertical: 12 },
  downloadBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },

  // Breadcrumb
  crumb: { fontSize: 13 },

  modalDownloadBar: { padding: 12, borderTopWidth: 1 },
  modalDownloadBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 10, paddingVertical: 12 },

  // Detail modal — redesigned
  modalOverlay:    { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalSheet:      { borderTopLeftRadius: 22, borderTopRightRadius: 22, maxHeight: '88%', overflow: 'hidden' },
  modalHeader:     { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingVertical: 16 },
  modalTitleText:  { color: '#fff', fontSize: 17, fontWeight: '800' },
  modalCloseBtn:   { padding: 4, marginLeft: 8 },

  // Summary metric cards
  summaryGrid:     { flexDirection: 'row', flexWrap: 'wrap', padding: 10, paddingBottom: 4 },
  metricCard:      { width: '48%', margin: '1%', borderRadius: 12, borderWidth: 1, padding: 14, alignItems: 'center' },
  metricValue:     { fontSize: 18, fontWeight: '800', marginBottom: 4 },
  metricLabel:     { fontSize: 11, fontWeight: '600', textAlign: 'center' },

  // Detail rows — proper table
  detailRow:       { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  detailSerial:    { width: 28, alignItems: 'center' },
  detailSerialTxt: { fontSize: 11, fontWeight: '600' },
  detailLeft:      { flex: 1, paddingRight: 8 },
  detailLabel:     { fontSize: 13, fontWeight: '600' },
  detailSub:       { fontSize: 11, marginTop: 2 },
  detailRight:     { alignItems: 'flex-end', minWidth: 80 },
  detailValue:     { fontSize: 14, fontWeight: '800' },

  tag:             { borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2, marginTop: 3 },
  tagText:         { color: '#fff', fontSize: 10, fontWeight: '700' },

  modalDownloadBar: { padding: 12, borderTopWidth: 1 },
  modalDownloadBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 10, paddingVertical: 13 },
});
