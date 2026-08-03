import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  Alert, ActivityIndicator, Platform,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { getTransactions, formatCurrency, formatDate } from '@/lib/storage';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import M from '@/constants/marathi';
import type { Transaction } from '@/types';

const STATUS_CONFIG = {
  pending: { label: M.statusPending, color: '#F57C00', icon: 'clock-outline' },
  approved: { label: M.statusApproved, color: '#2E7D32', icon: 'check-circle-outline' },
  rejected: { label: M.statusRejected, color: '#C62828', icon: 'close-circle-outline' },
  cancelled: { label: M.statusCancelled, color: '#757575', icon: 'cancel' },
};

export default function ReceiptScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [transaction, setTransaction] = useState<Transaction | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (id) {
      getTransactions().then(txns => {
        const tx = txns.find(t => t.id === id) ?? null;
        setTransaction(tx);
        setLoading(false);
      });
    }
  }, [id]);

  const buildHtml = (tx: Transaction) => {
    // ── row-level computed fields ──────────────────────────────────────────
    const rows = tx.items.map(it => {
      const totalDemand  = it.prevDemand + it.currDemand + it.penalty;
      const totalPaid    = it.prevPaid   + it.currPaid;
      const balance      = totalDemand   - totalPaid;
      const balColor     = balance > 0 ? '#C62828' : '#2E7D32';
      return { ...it, totalDemand, totalPaid, balance, balColor };
    });

    // ── column totals ──────────────────────────────────────────────────────
    const T = {
      prevDemand:  rows.reduce((s, r) => s + r.prevDemand,  0),
      currDemand:  rows.reduce((s, r) => s + r.currDemand,  0),
      penalty:     rows.reduce((s, r) => s + r.penalty,     0),
      totalDemand: rows.reduce((s, r) => s + r.totalDemand, 0),
      prevPaid:    rows.reduce((s, r) => s + r.prevPaid,    0),
      currPaid:    rows.reduce((s, r) => s + r.currPaid,    0),
      totalPaid:   rows.reduce((s, r) => s + r.totalPaid,   0),
      balance:     rows.reduce((s, r) => s + r.balance,     0),
    };

    const fc = formatCurrency; // alias

    return `<!DOCTYPE html><html><head><meta charset="utf-8"/>
<style>
  @page{size:A4 portrait;margin:14mm}
  *{box-sizing:border-box}
  body{font-family:'Noto Sans Devanagari',sans-serif;margin:0;color:#111;font-size:11px}

  /* ── header ── */
  .hdr{background:#E65100;color:#fff;padding:12px 16px;border-radius:6px 6px 0 0;display:flex;justify-content:space-between;align-items:flex-start}
  .hdr-left .gov{font-size:10px;opacity:.85}
  .hdr-left .gp{font-size:17px;font-weight:900;margin:2px 0}
  .hdr-left .dist{font-size:10px;opacity:.85}
  .hdr-right{text-align:right}
  .hdr-right .title{font-size:13px;font-weight:700}
  .hdr-right .recno{font-family:monospace;font-size:11px;margin-top:4px;background:rgba(255,255,255,.15);padding:3px 8px;border-radius:4px;display:inline-block}
  .hdr-right .status{margin-top:6px;font-size:10px;background:rgba(255,255,255,.2);padding:3px 8px;border-radius:10px;display:inline-block}

  /* ── body ── */
  .body{border:1px solid #ddd;border-top:none;border-radius:0 0 6px 6px}

  /* ── info grid ── */
  .info-grid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:0;border-bottom:1px solid #eee}
  .info-cell{padding:8px 12px;border-right:1px solid #eee}
  .info-cell:last-child{border-right:none}
  .info-lbl{font-size:9px;color:#888;text-transform:uppercase;letter-spacing:.6px;margin-bottom:2px}
  .info-val{font-size:12px;font-weight:700}

  /* ── section title ── */
  .sec-title{font-size:9px;font-weight:800;text-transform:uppercase;letter-spacing:.8px;color:#E65100;
             background:#FFF3E0;padding:5px 12px;border-bottom:1px solid #FFB74D}

  /* ── demand table ── */
  table{width:100%;border-collapse:collapse;font-size:10px}
  th{background:#FFF3E0;color:#555;font-weight:700;padding:5px 6px;text-align:right;border:1px solid #eee;font-size:9px}
  th.left,td.left{text-align:left}
  th.group{background:#E65100;color:#fff;text-align:center;font-size:9px;padding:4px 6px;border:1px solid #E65100}
  td{padding:5px 6px;border:1px solid #eee;text-align:right;vertical-align:middle}
  tr:nth-child(even) td{background:#FAFAFA}
  .total-row td{background:#FFF3E0!important;font-weight:800;color:#E65100;font-size:11px;border-top:2px solid #E65100}
  .red{color:#C62828;font-weight:700}
  .green{color:#2E7D32;font-weight:700}
  .zero{color:#888}
  .bold{font-weight:700}

  /* ── payment chips ── */
  .pay-grid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:0;border-bottom:1px solid #eee}
  .pay-cell{padding:8px 12px;border-right:1px solid #eee;text-align:center}
  .pay-cell:last-child{border-right:none}
  .pay-lbl{font-size:9px;color:#888;margin-bottom:2px}
  .pay-val{font-size:13px;font-weight:800}
  .pay-val.cash{color:#2E7D32} .pay-val.qr{color:#1565C0} .pay-val.total{color:#E65100}

  /* ── officials ── */
  .off-grid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:0;border-bottom:1px solid #eee}
  .off-cell{padding:8px 12px;border-right:1px solid #eee}
  .off-cell:last-child{border-right:none}
  .off-lbl{font-size:9px;color:#888;margin-bottom:2px}
  .off-val{font-size:11px;font-weight:600}

  /* ── amount highlight ── */
  .amt-box{text-align:center;padding:12px;background:#FFF3E0;border:2px solid #FFB74D;border-radius:6px;margin:12px}
  .amt-lbl{font-size:10px;color:#E65100;font-weight:700}
  .amt-val{font-size:26px;font-weight:900;color:#E65100;margin:4px 0}
  .amt-sub{font-size:10px;color:#BF360C}
  ${T.balance > 0 ? `.balance-box{text-align:center;padding:8px 12px;background:#FFEBEE;border:1.5px solid #EF9A9A;border-radius:6px;margin:0 12px 12px}
  .bal-lbl{font-size:9px;color:#C62828;font-weight:700}
  .bal-val{font-size:14px;font-weight:800;color:#C62828}` : ''}

  /* ── footer ── */
  .footer{text-align:center;font-size:9px;color:#aaa;padding:10px;border-top:1px solid #eee}

  /* ── utr box ── */
  .utr{background:#EDE7F6;border-radius:4px;padding:5px 12px;margin:6px 12px;font-size:10px;color:#4527A0;font-family:monospace}
</style></head><body>

<!-- ══ HEADER ═══════════════════════════════════════════════════════════ -->
<div class="hdr">
  <div class="hdr-left">
    <div class="gov">ग्रामपंचायत</div>
    <div class="gp">पाहलगाव ग्रामपंचायत</div>
    <div class="dist">जामनेर, जळगाव</div>
  </div>
  <div class="hdr-right">
    <div class="title">कर वसुली पावती</div>
    <div class="recno">${tx.receiptNumber}</div>
    <div class="status">✓ ${tx.status === 'approved' ? 'मंजूर' : tx.status === 'pending' ? 'प्रलंबित' : 'नाकारले'}</div>
  </div>
</div>

<!-- ══ PROPERTY INFO ══════════════════════════════════════════════════ -->
<div class="body">
  <div class="info-grid">
    <div class="info-cell"><div class="info-lbl">मालमत्ताधारक</div><div class="info-val">${tx.ownerName}</div></div>
    <div class="info-cell"><div class="info-lbl">मालमत्ता क्रमांक</div><div class="info-val">${tx.propertyNumber}</div></div>
    <div class="info-cell"><div class="info-lbl">आर्थिक वर्ष</div><div class="info-val">${tx.financialYear}</div></div>
  </div>

  <!-- ══ DETAILED TAX TABLE ══════════════════════════════════════════ -->
  <div class="sec-title">कर मागणी व भरणा सविस्तर तपशील</div>
  <table>
    <thead>
      <tr>
        <th class="left" rowspan="2">करप्रकार</th>
        <th class="group" colspan="3">मागणी (Demand)</th>
        <th class="group" rowspan="2" style="background:#1565C0;border-color:#1565C0">एकूण<br/>मागणी</th>
        <th class="group" colspan="2" style="background:#2E7D32;border-color:#2E7D32">भरणा (Payment)</th>
        <th class="group" rowspan="2" style="background:#2E7D32;border-color:#2E7D32">एकूण<br/>भरणा</th>
        <th class="group" rowspan="2" style="background:#C62828;border-color:#C62828">शिल्लक<br/>बाकी</th>
      </tr>
      <tr>
        <th>मागील बाकी</th>
        <th>चालू मागणी</th>
        <th>दंड</th>
        <th style="background:#E8F5E9;color:#2E7D32">मागील भरणा</th>
        <th style="background:#E8F5E9;color:#2E7D32">चालू भरणा</th>
      </tr>
    </thead>
    <tbody>
      ${rows.map(r => `<tr>
        <td class="left bold">${r.taxTypeMarathi}</td>
        <td>${r.prevDemand > 0 ? fc(r.prevDemand) : '<span class="zero">—</span>'}</td>
        <td>${fc(r.currDemand)}</td>
        <td>${r.penalty > 0 ? `<span class="red">${fc(r.penalty)}</span>` : '<span class="zero">—</span>'}</td>
        <td class="bold" style="color:#1565C0">${fc(r.totalDemand)}</td>
        <td>${r.prevPaid > 0 ? `<span class="green">${fc(r.prevPaid)}</span>` : '<span class="zero">—</span>'}</td>
        <td>${r.currPaid > 0 ? `<span class="green">${fc(r.currPaid)}</span>` : '<span class="zero">—</span>'}</td>
        <td><span class="green">${fc(r.totalPaid)}</span></td>
        <td style="color:${r.balColor};font-weight:700">${fc(r.balance)}</td>
      </tr>`).join('')}
    </tbody>
    <tfoot>
      <tr class="total-row">
        <td class="left">एकूण</td>
        <td>${fc(T.prevDemand)}</td>
        <td>${fc(T.currDemand)}</td>
        <td>${T.penalty > 0 ? fc(T.penalty) : '—'}</td>
        <td>${fc(T.totalDemand)}</td>
        <td>${fc(T.prevPaid)}</td>
        <td>${fc(T.currPaid)}</td>
        <td>${fc(T.totalPaid)}</td>
        <td style="color:${T.balance > 0 ? '#C62828' : '#2E7D32'}">${fc(T.balance)}</td>
      </tr>
    </tfoot>
  </table>

  <!-- ══ PAYMENT MODE ════════════════════════════════════════════════ -->
  <div class="sec-title">भरणा तपशील</div>
  <div class="pay-grid">
    <div class="pay-cell"><div class="pay-lbl">रोख (Cash)</div><div class="pay-val cash">${fc(tx.cashAmount)}</div></div>
    <div class="pay-cell"><div class="pay-lbl">QR / UPI</div><div class="pay-val qr">${fc(tx.qrAmount)}</div></div>
    <div class="pay-cell"><div class="pay-lbl">एकूण भरणा</div><div class="pay-val total">${fc(tx.cashAmount + tx.qrAmount)}</div></div>
  </div>
  ${tx.utrNumber ? `<div class="utr">UTR / Reference: ${tx.utrNumber}</div>` : ''}

  <!-- ══ OFFICIALS ═══════════════════════════════════════════════════ -->
  <div class="sec-title">अधिकारी माहिती</div>
  <div class="off-grid">
    <div class="off-cell"><div class="off-lbl">वसुली कर्मचारी</div><div class="off-val">${tx.employeeName}</div></div>
    <div class="off-cell"><div class="off-lbl">ग्रामसेवक</div><div class="off-val">${tx.gramsevakName}</div></div>
    <div class="off-cell"><div class="off-lbl">तारीख व वेळ</div><div class="off-val">${formatDate(tx.collectionDate)} · ${tx.collectionTime}</div></div>
  </div>
  ${tx.approvedBy ? `<div class="off-grid"><div class="off-cell" style="grid-column:1/4"><div class="off-lbl">मंजूर</div><div class="off-val">${tx.approvedBy}${tx.approvedDate ? ` — ${tx.approvedDate}` : ''}</div></div></div>` : ''}

  <!-- ══ TOTAL AMOUNT HIGHLIGHT ══════════════════════════════════════ -->
  <div class="amt-box">
    <div class="amt-lbl">या पावतीद्वारे भरणा केलेली एकूण रक्कम</div>
    <div class="amt-val">${fc(T.totalPaid)}</div>
    <div class="amt-sub">${T.totalPaid.toLocaleString('en-IN', { style: 'currency', currency: 'INR' })}</div>
  </div>

  ${T.balance > 0 ? `<div class="balance-box">
    <div class="bal-lbl">⚠ भरणा केल्यानंतर शिल्लक बाकी</div>
    <div class="bal-val">${fc(T.balance)}</div>
  </div>` : ''}

  <div class="footer">
    ही संगणकनिर्मित पावती आहे. स्वाक्षरीची आवश्यकता नाही.<br/>
    ग्रामपंचायत डिजिटल कर व्यवस्थापन प्रणाली · ${tx.receiptNumber}
  </div>
</div>
</body></html>`;
  };

  const [pdfBusy, setPdfBusy] = useState(false);

  const generatePdf = async () => {
    if (!transaction) return null;
    const html = buildHtml(transaction);
    const { uri } = await Print.printToFileAsync({ html, base64: false });
    return uri;
  };

  const handleDownload = async () => {
    if (pdfBusy) return;
    setPdfBusy(true);
    try {
      const uri = await generatePdf();
      if (!uri) return;
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'पावती PDF' });
      } else {
        Alert.alert('PDF तयार झाली', `सेव्ह झाली:\n${uri}`, [{ text: 'ठीक आहे' }]);
      }
    } catch (e) {
      Alert.alert('त्रुटी', `PDF तयार करताना समस्या आली: ${String(e)}`);
    } finally {
      setPdfBusy(false);
    }
  };

  const handleShare = async () => {
    if (pdfBusy) return;
    setPdfBusy(true);
    try {
      const uri = await generatePdf();
      if (!uri) return;
      await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'पावती शेअर करा' });
    } catch (e) {
      Alert.alert('त्रुटी', `शेअर करताना समस्या आली: ${String(e)}`);
    } finally {
      setPdfBusy(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!transaction) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <MaterialCommunityIcons name="receipt-text-outline" size={48} color={colors.mutedForeground} />
        <Text style={[styles.errorText, { color: colors.mutedForeground }]}>पावती सापडली नाही</Text>
      </View>
    );
  }

  const sc = STATUS_CONFIG[transaction.status];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Receipt card */}
        <View style={[styles.receiptCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {/* Header */}
          <View style={[styles.receiptHeader, { backgroundColor: '#F57C00' }]}>
            <View style={styles.receiptHeaderTop}>
              <View>
                <Text style={styles.receiptGovLine}>ग्रामपंचायत</Text>
                <Text style={styles.receiptGPName}>पाहलगाव ग्रामपंचायत</Text>
                <Text style={styles.receiptDist}>जामनेर, जळगाव</Text>
              </View>
              <View style={[styles.receiptStatusBadge, { backgroundColor: `${sc.color}22`, borderColor: sc.color }]}>
                <MaterialCommunityIcons name={sc.icon as any} size={18} color={sc.color} />
                <Text style={[styles.receiptStatusText, { color: sc.color }]}>{sc.label}</Text>
              </View>
            </View>

            <View style={styles.receiptTitleRow}>
              <MaterialCommunityIcons name="receipt-text-outline" size={18} color="rgba(255,255,255,0.9)" />
              <Text style={styles.receiptTitle}>कर वसुली पावती</Text>
            </View>
            <Text style={styles.receiptNumber}>{transaction.receiptNumber}</Text>
          </View>

          <View style={styles.receiptBody}>
            {/* Property & owner info */}
            <View style={[styles.section, { borderBottomColor: colors.border }]}>
              <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>मालमत्ता माहिती</Text>
              <View style={styles.infoGrid}>
                <InfoRow label="मालमत्ताधारक" value={transaction.ownerName} colors={colors} />
                <InfoRow label="मालमत्ता क्रमांक" value={transaction.propertyNumber} colors={colors} />
                <InfoRow label="आर्थिक वर्ष" value={transaction.financialYear} colors={colors} />
              </View>
            </View>

            {/* Tax details table */}
            <View style={[styles.section, { borderBottomColor: colors.border }]}>
              <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>कर तपशील</Text>
              <View style={[styles.taxTable, { borderColor: colors.border }]}>
                <View style={[styles.taxTableHeader, { backgroundColor: colors.muted }]}>
                  <Text style={[styles.taxTh, styles.taxThLabel, { color: colors.mutedForeground }]}>कर प्रकार</Text>
                  <Text style={[styles.taxTh, { color: colors.mutedForeground }]}>मागणी</Text>
                  <Text style={[styles.taxTh, { color: colors.mutedForeground }]}>भरणा</Text>
                </View>
                {transaction.items.map((item, idx) => (
                  <View
                    key={item.taxType}
                    style={[styles.taxTableRow, idx % 2 === 1 && { backgroundColor: colors.muted }, { borderTopColor: colors.border }]}
                  >
                    <Text style={[styles.taxTd, styles.taxTdLabel, { color: colors.foreground }]}>{item.taxTypeMarathi}</Text>
                    <Text style={[styles.taxTd, { color: colors.mutedForeground }]}>{formatCurrency(item.currDemand)}</Text>
                    <Text style={[styles.taxTd, { color: colors.success }]}>{formatCurrency(item.currPaid)}</Text>
                  </View>
                ))}
                <View style={[styles.taxTotalRow, { borderTopColor: colors.primary, backgroundColor: '#FFF3E0' }]}>
                  <Text style={[styles.taxTotalLabel, { color: colors.primary }]}>एकूण</Text>
                  <Text style={[styles.taxTotalValue, { color: colors.primary }]}>{formatCurrency(transaction.totalAmount)}</Text>
                </View>
              </View>
            </View>

            {/* Payment details */}
            <View style={[styles.section, { borderBottomColor: colors.border }]}>
              <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>भरणा तपशील</Text>
              <View style={styles.paymentGrid}>
                <View style={[styles.paymentChip, { backgroundColor: '#E8F5E9' }]}>
                  <MaterialCommunityIcons name="cash" size={18} color="#2E7D32" />
                  <View>
                    <Text style={[styles.paymentChipLabel, { color: '#2E7D32' }]}>{M.cash}</Text>
                    <Text style={[styles.paymentChipValue, { color: '#2E7D32' }]}>{formatCurrency(transaction.cashAmount)}</Text>
                  </View>
                </View>
                <View style={[styles.paymentChip, { backgroundColor: '#E3F2FD' }]}>
                  <MaterialCommunityIcons name="qrcode-scan" size={18} color="#1565C0" />
                  <View>
                    <Text style={[styles.paymentChipLabel, { color: '#1565C0' }]}>QR / UPI</Text>
                    <Text style={[styles.paymentChipValue, { color: '#1565C0' }]}>{formatCurrency(transaction.qrAmount)}</Text>
                  </View>
                </View>
              </View>
              {transaction.utrNumber && (
                <View style={[styles.utrBox, { backgroundColor: colors.muted }]}>
                  <MaterialCommunityIcons name="barcode" size={14} color={colors.mutedForeground} />
                  <Text style={[styles.utrText, { color: colors.foreground }]}>
                    UTR: {transaction.utrNumber}
                  </Text>
                </View>
              )}
            </View>

            {/* Officials */}
            <View style={[styles.section, { borderBottomColor: colors.border }]}>
              <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>अधिकारी माहिती</Text>
              <InfoRow label="वसुली कर्मचारी" value={transaction.employeeName} colors={colors} />
              <InfoRow label={M.gramsevak} value={transaction.gramsevakName} colors={colors} />
              <InfoRow label="तारीख व वेळ" value={`${formatDate(transaction.collectionDate)} · ${transaction.collectionTime}`} colors={colors} />
              {transaction.approvedBy && (
                <InfoRow label="मंजूर: " value={`${transaction.approvedBy} (${transaction.approvedDate ?? ''})`} colors={colors} />
              )}
            </View>

            {/* Remarks */}
            {transaction.remarks ? (
              <View style={[styles.section, { borderBottomColor: 'transparent' }]}>
                <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>{M.remarks}</Text>
                <Text style={[styles.remarksText, { color: colors.foreground }]}>{transaction.remarks}</Text>
              </View>
            ) : null}

            {/* Amount highlight */}
            <View style={[styles.amountHighlight, { backgroundColor: '#FFF3E0', borderColor: '#FFB74D' }]}>
              <Text style={styles.amountHighlightLabel}>एकूण भरणा रक्कम</Text>
              <Text style={styles.amountHighlightValue}>{formatCurrency(transaction.totalAmount)}</Text>
              <Text style={styles.amountHighlightEng}>
                {transaction.totalAmount.toLocaleString('en-IN', { style: 'currency', currency: 'INR' })}
              </Text>
            </View>

            {/* Footer */}
            <View style={styles.receiptFooter}>
              <Text style={[styles.footerLine, { color: colors.mutedForeground }]}>
                ही संगणकनिर्मित पावती आहे. स्वाक्षरीची आवश्यकता नाही.
              </Text>
              <Text style={[styles.footerLine, { color: colors.mutedForeground }]}>
                {M.appTitle} · {M.appVersion}
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Action buttons */}
      <View style={[styles.bottomBar, { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom: insets.bottom + 8 }]}>
        <TouchableOpacity
          style={[styles.actionBtn, { backgroundColor: colors.muted, borderColor: colors.border, opacity: pdfBusy ? 0.6 : 1 }]}
          onPress={handleShare}
          disabled={pdfBusy}
        >
          {pdfBusy
            ? <ActivityIndicator size="small" color={colors.foreground} />
            : <MaterialCommunityIcons name="share-variant" size={20} color={colors.foreground} />}
          <Text style={[styles.actionBtnText, { color: colors.foreground }]}>शेअर</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionBtn, { backgroundColor: '#C62828', opacity: pdfBusy ? 0.6 : 1 }]}
          onPress={handleDownload}
          disabled={pdfBusy}
        >
          {pdfBusy
            ? <ActivityIndicator size="small" color="#fff" />
            : <MaterialCommunityIcons name="file-pdf-box" size={20} color="#fff" />}
          <Text style={[styles.actionBtnText, { color: '#fff' }]}>{pdfBusy ? 'PDF तयार होत आहे…' : M.downloadReceipt}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function InfoRow({ label, value, colors }: { label: string; value?: string; colors: any }) {
  return (
    <View style={infoStyles.row}>
      <Text style={[infoStyles.label, { color: colors.mutedForeground }]}>{label}</Text>
      <Text style={[infoStyles.value, { color: colors.foreground }]}>{value ?? '—'}</Text>
    </View>
  );
}

const infoStyles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  label: { fontSize: 12, flex: 1 },
  value: { fontSize: 13, fontWeight: '600', flex: 1, textAlign: 'right' },
});

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  errorText: { fontSize: 16 },
  receiptCard: { margin: 16, borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  receiptHeader: { padding: 16, gap: 8 },
  receiptHeaderTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  receiptGovLine: { color: 'rgba(255,255,255,0.85)', fontSize: 11 },
  receiptGPName: { color: '#fff', fontSize: 18, fontWeight: '800' },
  receiptDist: { color: 'rgba(255,255,255,0.85)', fontSize: 12 },
  receiptStatusBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, borderWidth: 1.5 },
  receiptStatusText: { fontSize: 12, fontWeight: '700' },
  receiptTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  receiptTitle: { color: 'rgba(255,255,255,0.9)', fontSize: 14, fontWeight: '600' },
  receiptNumber: { color: '#fff', fontSize: 12, fontFamily: Platform.OS === 'ios' ? 'Courier New' : 'monospace' },
  receiptBody: { padding: 0 },
  section: { padding: 16, borderBottomWidth: 1, gap: 8 },
  sectionTitle: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 4 },
  infoGrid: { gap: 2 },
  taxTable: { borderRadius: 8, borderWidth: 1, overflow: 'hidden' },
  taxTableHeader: { flexDirection: 'row', paddingVertical: 8 },
  taxTh: { flex: 1, fontSize: 10, fontWeight: '700', textAlign: 'center' },
  taxThLabel: { flex: 1.6, paddingLeft: 10, textAlign: 'left' },
  taxTableRow: { flexDirection: 'row', borderTopWidth: 1, paddingVertical: 8 },
  taxTd: { flex: 1, fontSize: 12, textAlign: 'center' },
  taxTdLabel: { flex: 1.6, paddingLeft: 10, textAlign: 'left', fontWeight: '600' },
  taxTotalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 10, borderTopWidth: 2 },
  taxTotalLabel: { fontSize: 13, fontWeight: '800' },
  taxTotalValue: { fontSize: 15, fontWeight: '800' },
  paymentGrid: { flexDirection: 'row', gap: 10 },
  paymentChip: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 10 },
  paymentChipLabel: { fontSize: 10, fontWeight: '600' },
  paymentChipValue: { fontSize: 14, fontWeight: '800' },
  utrBox: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 10, borderRadius: 8, marginTop: 4 },
  utrText: { fontSize: 13, fontWeight: '600', flex: 1 },
  remarksText: { fontSize: 13 },
  amountHighlight: { margin: 16, borderRadius: 12, borderWidth: 1.5, padding: 16, alignItems: 'center', gap: 4 },
  amountHighlightLabel: { fontSize: 12, color: '#E65100', fontWeight: '600' },
  amountHighlightValue: { fontSize: 28, fontWeight: '900', color: '#E65100' },
  amountHighlightEng: { fontSize: 13, color: '#BF360C' },
  receiptFooter: { padding: 16, paddingTop: 0, gap: 4, alignItems: 'center' },
  footerLine: { fontSize: 11, textAlign: 'center' },
  bottomBar: { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', padding: 12, borderTopWidth: 1, gap: 10 },
  actionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 14, borderWidth: 1 },
  actionBtnText: { fontSize: 15, fontWeight: '700' },
});
