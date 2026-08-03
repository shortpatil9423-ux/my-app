/**
 * Super Admin — ग्रामपंचायत बँक तपशील बदल विनंत्या
 * Lists pending GP bank change requests; super_admin can approve or reject.
 */
import React, { useState, useCallback } from 'react';
import {
  View, Text, FlatList, StyleSheet, TouchableOpacity,
  Alert, ActivityIndicator, Platform,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/contexts/AuthContext';
import { getPendingBankChangeRequests, approveGPBankDetailsChange, rejectGPBankDetailsChange } from '@/lib/gpBankStorage';
import type { GPBankDetails } from '@/types';

type PendingItem = { gpId: string; details: GPBankDetails };

// In demo, we know the GP IDs; in production, you'd fetch all GP IDs
const DEMO_GP_IDS = ['gp_demo'];

export default function GPBankApprovalScreen() {
  const colors  = useColors();
  const insets  = useSafeAreaInsets();
  const { user } = useAuth();
  const topPad  = Platform.OS === 'web' ? 67 : insets.top;

  const [items, setItems]       = useState<PendingItem[]>([]);
  const [loading, setLoading]   = useState(true);
  const [actioning, setActioning] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const results = await getPendingBankChangeRequests(DEMO_GP_IDS);
    setItems(results);
    setLoading(false);
  }, []);

  React.useEffect(() => { load(); }, [load]);

  const handleApprove = (item: PendingItem) => {
    const pc = item.details.pendingChange!;
    Alert.alert(
      'बदल मंजूर करा',
      `${item.details.gpId} साठी:\nखाते: ${pc.accountNumber}\nबँक: ${pc.bankName}\nIFSC: ${pc.ifscCode}\n\nहे बदल मंजूर करायचे का?`,
      [
        { text: 'नाही', style: 'cancel' },
        {
          text: 'मंजूर',
          onPress: async () => {
            setActioning(item.gpId);
            const res = await approveGPBankDetailsChange(item.gpId, user?.id ?? '');
            setActioning(null);
            if (!res.success) { Alert.alert('त्रुटी', res.message); return; }
            Alert.alert('मंजूर', 'बँक तपशील बदल मंजूर झाला!');
            load();
          },
        },
      ],
    );
  };

  const handleReject = (item: PendingItem) => {
    Alert.alert(
      'बदल नाकारा',
      `${item.details.gpId} च्या बँक तपशील बदल विनंती नाकारायची का?`,
      [
        { text: 'नाही', style: 'cancel' },
        {
          text: 'नाकारा',
          style: 'destructive',
          onPress: async () => {
            setActioning(item.gpId);
            const res = await rejectGPBankDetailsChange(item.gpId);
            setActioning(null);
            if (!res.success) { Alert.alert('त्रुटी', res.message); return; }
            Alert.alert('नाकारले', 'बँक तपशील बदल विनंती नाकारली.');
            load();
          },
        },
      ],
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { backgroundColor: colors.primary, paddingTop: topPad + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>बँक तपशील बदल विनंत्या</Text>
        {items.length > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeTxt}>{items.length}</Text>
          </View>
        )}
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color={colors.primary} /></View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={item => item.gpId}
          contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 80 }}
          onRefresh={load}
          refreshing={false}
          ListEmptyComponent={
            <View style={[styles.emptyBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <MaterialCommunityIcons name="bank-check" size={48} color={colors.success} />
              <Text style={[styles.emptyTitle, { color: colors.foreground }]}>कोणतीही विनंती नाही</Text>
              <Text style={[styles.emptyDesc, { color: colors.mutedForeground }]}>सर्व बँक तपशील विनंत्या निकाली काढल्या आहेत.</Text>
            </View>
          }
          renderItem={({ item }) => {
            const pc = item.details.pendingChange!;
            const isActioning = actioning === item.gpId;
            return (
              <View style={[styles.card, { backgroundColor: colors.card, borderColor: '#FF9800' }]}>
                {/* GP name */}
                <View style={styles.cardHeader}>
                  <MaterialCommunityIcons name="home-city-outline" size={18} color={colors.primary} />
                  <Text style={[styles.gpName, { color: colors.primary }]}>{item.gpId}</Text>
                  <View style={[styles.pendingPill, { backgroundColor: '#FFF3E0' }]}>
                    <Text style={{ color: '#E65100', fontSize: 11, fontWeight: '700' }}>प्रलंबित</Text>
                  </View>
                </View>

                {/* Requested by */}
                <Text style={[styles.meta, { color: colors.mutedForeground }]}>
                  विनंती: {pc.requestedByName} — {pc.requestedAt}
                </Text>

                {/* Old vs New comparison */}
                <View style={styles.compareRow}>
                  <View style={[styles.compareBox, { backgroundColor: '#FFEBEE', flex: 1 }]}>
                    <Text style={[styles.compareLabel, { color: '#B71C1C' }]}>सध्याचे</Text>
                    <Text style={[styles.compareVal, { color: '#C62828' }]}>{item.details.accountNumber || '—'}</Text>
                    <Text style={[styles.compareVal, { color: '#C62828' }]}>{item.details.bankName || '—'}</Text>
                    <Text style={[styles.compareVal, { color: '#C62828' }]}>{item.details.ifscCode || '—'}</Text>
                  </View>
                  <MaterialCommunityIcons name="arrow-right" size={22} color={colors.mutedForeground} style={{ alignSelf: 'center' }} />
                  <View style={[styles.compareBox, { backgroundColor: '#E8F5E9', flex: 1 }]}>
                    <Text style={[styles.compareLabel, { color: '#1B5E20' }]}>नवीन</Text>
                    <Text style={[styles.compareVal, { color: '#2E7D32' }]}>{pc.accountNumber}</Text>
                    <Text style={[styles.compareVal, { color: '#2E7D32' }]}>{pc.bankName}</Text>
                    <Text style={[styles.compareVal, { color: '#2E7D32' }]}>{pc.ifscCode}</Text>
                  </View>
                </View>

                {/* Actions */}
                {isActioning ? (
                  <View style={styles.actionsRow}><ActivityIndicator color={colors.primary} /></View>
                ) : (
                  <View style={styles.actionsRow}>
                    <TouchableOpacity
                      style={[styles.rejectBtn, { borderColor: colors.danger }]}
                      onPress={() => handleReject(item)} activeOpacity={0.8}
                    >
                      <MaterialCommunityIcons name="close" size={18} color={colors.danger} />
                      <Text style={[styles.rejectBtnTxt, { color: colors.danger }]}>नाकारा</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.approveBtn, { backgroundColor: colors.success }]}
                      onPress={() => handleApprove(item)} activeOpacity={0.8}
                    >
                      <MaterialCommunityIcons name="check" size={18} color="#fff" />
                      <Text style={styles.approveBtnTxt}>मंजूर करा</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 16, gap: 12 },
  headerTitle: { flex: 1, color: '#fff', fontSize: 20, fontWeight: '800' },
  backBtn: { padding: 4 },
  badge: { backgroundColor: '#fff', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 3 },
  badgeTxt: { color: '#E65100', fontWeight: '800', fontSize: 13 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyBox: { borderRadius: 12, borderWidth: 1, padding: 48, alignItems: 'center', gap: 10, marginTop: 40 },
  emptyTitle: { fontSize: 18, fontWeight: '700' },
  emptyDesc: { fontSize: 13, textAlign: 'center' },
  card: { borderRadius: 14, borderWidth: 1.5, padding: 16, marginBottom: 14, gap: 10 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  gpName: { flex: 1, fontSize: 15, fontWeight: '700' },
  pendingPill: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20 },
  meta: { fontSize: 12 },
  compareRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  compareBox: { borderRadius: 10, padding: 10, gap: 3 },
  compareLabel: { fontSize: 11, fontWeight: '700', marginBottom: 2 },
  compareVal: { fontSize: 13, fontWeight: '600' },
  actionsRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  rejectBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1.5, borderRadius: 12, paddingVertical: 13 },
  rejectBtnTxt: { fontSize: 15, fontWeight: '700' },
  approveBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 12, paddingVertical: 13 },
  approveBtnTxt: { color: '#fff', fontSize: 15, fontWeight: '700' },
});
