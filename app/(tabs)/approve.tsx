import React, { useState, useCallback } from 'react';
import {
  View, Text, FlatList, StyleSheet, Alert, Modal,
  TextInput, TouchableOpacity, ActivityIndicator, Platform,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';
import { getPendingTransactions, updateTransactionStatus, formatCurrency } from '@/lib/storage';
import { TransactionItem } from '@/components/TransactionItem';
import M from '@/constants/marathi';
import type { Transaction } from '@/types';

export default function ApproveScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [pending, setPending] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [rejectModal, setRejectModal] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);

  const load = useCallback(async () => {
    const txns = await getPendingTransactions();
    setPending(txns);
    setLoading(false);
  }, []);

  React.useEffect(() => { load(); }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const handleApprove = async (tx: Transaction) => {
    Alert.alert(
      'वसुली मंजूर करा',
      `${tx.ownerName} - ${formatCurrency(tx.totalAmount)}\nमंजूर करायचे का?`,
      [
        { text: M.cancel, style: 'cancel' },
        {
          text: M.confirmed,
          style: 'default',
          onPress: async () => {
            await updateTransactionStatus(tx.id, 'approved', { approvedBy: 'राजेश पाटील' });
            Alert.alert(M.success, M.collectionApproved);
            load();
          },
        },
      ]
    );
  };

  const handleRejectPress = (tx: Transaction) => {
    setSelectedTx(tx);
    setRejectReason('');
    setRejectModal(true);
  };

  const confirmReject = async () => {
    if (!rejectReason.trim()) {
      Alert.alert(M.error, M.enterRejectReason);
      return;
    }
    if (!selectedTx) return;
    await updateTransactionStatus(selectedTx.id, 'rejected', { rejectReason: rejectReason.trim() });
    setRejectModal(false);
    Alert.alert(M.success, M.collectionRejected);
    load();
  };

  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { backgroundColor: '#F57C00', paddingTop: topPad + 8 }]}>
        <Text style={styles.headerTitle}>{M.pendingTransactions}</Text>
        <View style={[styles.countBadge, { backgroundColor: pending.length > 0 ? '#fff' : 'rgba(255,255,255,0.3)' }]}>
          <Text style={[styles.countText, { color: pending.length > 0 ? '#F57C00' : '#fff' }]}>
            {pending.length} प्रलंबित
          </Text>
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={pending}
          keyExtractor={item => item.id}
          contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 80 }}
          onRefresh={onRefresh}
          refreshing={refreshing}
          renderItem={({ item }) => (
            <TransactionItem
              transaction={item}
              onApprove={() => handleApprove(item)}
              onReject={() => handleRejectPress(item)}
              showActions
            />
          )}
          ListEmptyComponent={
            <View style={[styles.emptyBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <MaterialCommunityIcons name="check-all" size={48} color={colors.success} />
              <Text style={[styles.emptyTitle, { color: colors.foreground }]}>{M.noPendingApprovals}</Text>
              <Text style={[styles.emptyDesc, { color: colors.mutedForeground }]}>सर्व व्यवहार मंजूर झाले आहेत.</Text>
            </View>
          }
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Reject Modal */}
      <Modal visible={rejectModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.card }]}>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>{M.rejectCollection}</Text>
            <Text style={[styles.modalDesc, { color: colors.mutedForeground }]}>
              {selectedTx?.ownerName} – {formatCurrency(selectedTx?.totalAmount ?? 0)}
            </Text>
            <Text style={[styles.fieldLabel, { color: colors.foreground }]}>{M.rejectReason} *</Text>
            <TextInput
              style={[styles.textArea, { backgroundColor: colors.input, borderColor: colors.border, color: colors.foreground }]}
              value={rejectReason}
              onChangeText={setRejectReason}
              placeholder={M.enterRejectReason}
              placeholderTextColor={colors.mutedForeground}
              multiline
              numberOfLines={3}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.cancelBtn, { borderColor: colors.border }]}
                onPress={() => setRejectModal(false)}
              >
                <Text style={[styles.cancelBtnText, { color: colors.foreground }]}>{M.cancel}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.rejectConfirmBtn, { backgroundColor: colors.danger }]}
                onPress={confirmReject}
              >
                <Text style={styles.rejectConfirmBtnText}>{M.rejected}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 16, paddingBottom: 16, gap: 8 },
  headerTitle: { color: '#fff', fontSize: 22, fontWeight: '800' },
  countBadge: { alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 20 },
  countText: { fontSize: 13, fontWeight: '700' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyBox: { borderRadius: 12, borderWidth: 1, padding: 48, alignItems: 'center', gap: 10, marginTop: 40 },
  emptyTitle: { fontSize: 18, fontWeight: '700' },
  emptyDesc: { fontSize: 13, textAlign: 'center' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, gap: 12 },
  modalTitle: { fontSize: 18, fontWeight: '800' },
  modalDesc: { fontSize: 14 },
  fieldLabel: { fontSize: 13, fontWeight: '600' },
  textArea: { borderRadius: 10, borderWidth: 1, padding: 12, fontSize: 15, minHeight: 80, textAlignVertical: 'top' },
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 4 },
  cancelBtn: { flex: 1, borderWidth: 1, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  cancelBtnText: { fontSize: 15, fontWeight: '600' },
  rejectConfirmBtn: { flex: 1, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  rejectConfirmBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
});
