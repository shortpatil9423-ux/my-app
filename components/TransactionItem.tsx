import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { formatCurrency, formatDate } from '@/lib/storage';
import M from '@/constants/marathi';
import type { Transaction } from '@/types';

interface TransactionItemProps {
  transaction: Transaction;
  onPress?: () => void;
  onApprove?: () => void;
  onReject?: () => void;
  showActions?: boolean;
}

const STATUS_CONFIG = {
  pending: { label: M.statusPending, color: '#F57C00', bg: '#FFF3E0', icon: 'clock-outline' },
  approved: { label: M.statusApproved, color: '#2E7D32', bg: '#E8F5E9', icon: 'check-circle-outline' },
  rejected: { label: M.statusRejected, color: '#C62828', bg: '#FFEBEE', icon: 'close-circle-outline' },
  cancelled: { label: M.statusCancelled, color: '#757575', bg: '#F5F5F5', icon: 'cancel' },
};

export function TransactionItem({ transaction, onPress, onApprove, onReject, showActions }: TransactionItemProps) {
  const colors = useColors();
  const sc = STATUS_CONFIG[transaction.status];

  return (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
      onPress={onPress}
      activeOpacity={0.78}
    >
      <View style={styles.topRow}>
        <View style={styles.topLeft}>
          <Text style={[styles.receiptNum, { color: colors.primary }]}>{transaction.receiptNumber}</Text>
          <Text style={[styles.ownerName, { color: colors.foreground }]}>{transaction.ownerName}</Text>
          <Text style={[styles.propNum, { color: colors.mutedForeground }]}>{transaction.propertyNumber}</Text>
        </View>
        <View style={styles.topRight}>
          <Text style={[styles.amount, { color: colors.foreground }]}>
            {formatCurrency(transaction.totalAmount)}
          </Text>
          <View style={[styles.statusBadge, { backgroundColor: sc.bg }]}>
            <MaterialCommunityIcons name={sc.icon as any} size={12} color={sc.color} />
            <Text style={[styles.statusText, { color: sc.color }]}>{sc.label}</Text>
          </View>
        </View>
      </View>

      <View style={[styles.divider, { backgroundColor: colors.border }]} />

      <View style={styles.bottomRow}>
        <View style={styles.metaItem}>
          <MaterialCommunityIcons name="calendar-outline" size={13} color={colors.mutedForeground} />
          <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
            {formatDate(transaction.collectionDate)} · {transaction.collectionTime}
          </Text>
        </View>
        {transaction.utrNumber ? (
          <View style={styles.metaItem}>
            <MaterialCommunityIcons name="qrcode" size={13} color={colors.mutedForeground} />
            <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
              UTR: {transaction.utrNumber.slice(-8)}
            </Text>
          </View>
        ) : (
          <View style={styles.metaItem}>
            <MaterialCommunityIcons name="cash" size={13} color={colors.mutedForeground} />
            <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
              {M.cash}: {formatCurrency(transaction.cashAmount)}
            </Text>
          </View>
        )}
      </View>

      {transaction.employeeName ? (
        <Text style={[styles.collectorName, { color: colors.mutedForeground }]}>
          {M.employee}: {transaction.employeeName}
        </Text>
      ) : null}

      {showActions && transaction.status === 'pending' && (
        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.rejectBtn, { borderColor: colors.danger }]}
            onPress={onReject}
          >
            <MaterialCommunityIcons name="close" size={16} color={colors.danger} />
            <Text style={[styles.rejectBtnText, { color: colors.danger }]}>{M.rejectCollection}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.approveBtn, { backgroundColor: colors.secondary }]}
            onPress={onApprove}
          >
            <MaterialCommunityIcons name="check" size={16} color="#fff" />
            <Text style={styles.approveBtnText}>{M.approveCollection}</Text>
          </TouchableOpacity>
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 12, borderWidth: 1, marginBottom: 10, overflow: 'hidden' },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', padding: 14 },
  topLeft: { flex: 1, gap: 2 },
  topRight: { alignItems: 'flex-end', gap: 6 },
  receiptNum: { fontSize: 11, fontWeight: '600' },
  ownerName: { fontSize: 15, fontWeight: '700' },
  propNum: { fontSize: 12 },
  amount: { fontSize: 18, fontWeight: '800' },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  statusText: { fontSize: 11, fontWeight: '600' },
  divider: { height: 1, marginHorizontal: 14 },
  bottomRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 8, gap: 8 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 11 },
  collectorName: { fontSize: 11, paddingHorizontal: 14, paddingBottom: 8 },
  actions: { flexDirection: 'row', gap: 10, padding: 10, paddingTop: 4 },
  rejectBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 10, borderRadius: 10, borderWidth: 1.5 },
  rejectBtnText: { fontSize: 13, fontWeight: '600' },
  approveBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 10, borderRadius: 10 },
  approveBtnText: { fontSize: 13, fontWeight: '600', color: '#fff' },
});
