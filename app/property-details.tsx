import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  ActivityIndicator, Platform,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/contexts/AuthContext';
import { getPropertyById, formatCurrency } from '@/lib/storage';
import M from '@/constants/marathi';
import type { Property } from '@/types';

const TAX_ROWS = [
  { label: M.houseTax, prev: 'prevHouseTax', curr: 'currHouseTax' },
  { label: M.lightingTax, prev: 'prevLightTax', curr: 'currLightTax' },
  { label: M.healthTax, prev: 'prevHealthTax', curr: 'currHealthTax' },
  { label: M.generalWaterTax, prev: 'prevWaterTax', curr: 'currWaterTax' },
  { label: M.specialWaterTax, prev: 'prevSpecialWaterTax', curr: 'currSpecialWaterTax' },
];

export default function PropertyDetailsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [property, setProperty] = useState<Property | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (id) {
      getPropertyById(id).then(p => { setProperty(p); setLoading(false); });
    }
  }, [id]);

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!property) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <MaterialCommunityIcons name="home-alert-outline" size={48} color={colors.mutedForeground} />
        <Text style={[styles.errorText, { color: colors.mutedForeground }]}>मालमत्ता सापडली नाही</Text>
      </View>
    );
  }

  const hasPending = property.pendingAmount > 0;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Property header */}
        <View style={[styles.propHeader, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.propHeaderTop}>
            <View style={[styles.propIcon, { backgroundColor: hasPending ? colors.warningBg : colors.successBg }]}>
              <MaterialCommunityIcons name="home-city-outline" size={28} color={hasPending ? colors.warning : colors.success} />
            </View>
            <View style={styles.propInfo}>
              <Text style={[styles.propOwner, { color: colors.foreground }]}>{property.ownerName}</Text>
              <Text style={[styles.propNumber, { color: colors.mutedForeground }]}>{property.propertyNumber}</Text>
            </View>
          </View>

          <View style={[styles.propDetails, { borderTopColor: colors.border }]}>
            {[
              { icon: 'phone-outline', value: property.ownerMobile },
              { icon: 'map-marker-outline', value: `${property.ward} · ${property.address}` },
              { icon: 'home-outline', value: property.houseType },
            ].map(item => (
              <View key={item.icon} style={styles.propDetailRow}>
                <MaterialCommunityIcons name={item.icon as any} size={14} color={colors.mutedForeground} />
                <Text style={[styles.propDetailText, { color: colors.mutedForeground }]} numberOfLines={1}>{item.value}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Summary cards */}
        <View style={styles.summaryRow}>
          <View style={[styles.summaryCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.summaryLabel, { color: colors.mutedForeground }]}>एकूण मागणी</Text>
            <Text style={[styles.summaryValue, { color: colors.foreground }]}>{formatCurrency(property.totalDemand)}</Text>
          </View>
          <View style={[styles.summaryCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.summaryLabel, { color: colors.mutedForeground }]}>एकूण भरणा</Text>
            <Text style={[styles.summaryValue, { color: colors.success }]}>{formatCurrency(property.totalPaid)}</Text>
          </View>
          <View style={[styles.summaryCard, { backgroundColor: hasPending ? colors.dangerBg : colors.successBg, borderColor: colors.border }]}>
            <Text style={[styles.summaryLabel, { color: colors.mutedForeground }]}>{M.pendingAmount}</Text>
            <Text style={[styles.summaryValue, { color: hasPending ? colors.danger : colors.success }]}>
              {formatCurrency(property.pendingAmount)}
            </Text>
          </View>
        </View>

        {/* Tax table */}
        <View style={[styles.tableCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.tableTitle, { color: colors.foreground }]}>कर तपशील</Text>

          {/* Header */}
          <View style={[styles.tableHeader, { backgroundColor: colors.muted }]}>
            <Text style={[styles.th, styles.thFirst, { color: colors.mutedForeground }]}>कर प्रकार</Text>
            <Text style={[styles.th, { color: colors.mutedForeground }]}>मागील</Text>
            <Text style={[styles.th, { color: colors.mutedForeground }]}>सध्याची</Text>
            <Text style={[styles.th, { color: colors.mutedForeground }]}>शिल्लक</Text>
          </View>

          {TAX_ROWS.map((row, idx) => {
            const prev = (property as any)[row.prev] as number;
            const curr = (property as any)[row.curr] as number;
            const bal = Math.max(0, prev + curr - 0);
            if (prev === 0 && curr === 0) return null;
            return (
              <View
                key={row.label}
                style={[styles.tableRow, idx % 2 === 1 && { backgroundColor: colors.muted }, { borderTopColor: colors.border }]}
              >
                <Text style={[styles.td, styles.tdFirst, { color: colors.foreground }]}>{row.label}</Text>
                <Text style={[styles.td, { color: colors.mutedForeground }]}>{formatCurrency(prev)}</Text>
                <Text style={[styles.td, { color: colors.foreground }]}>{formatCurrency(curr)}</Text>
                <Text style={[styles.td, { color: curr > 0 ? colors.danger : colors.success }]}>
                  {formatCurrency(curr)}
                </Text>
              </View>
            );
          })}

          {property.penalty > 0 && (
            <View style={[styles.tableRow, { borderTopColor: colors.border, backgroundColor: colors.warningBg }]}>
              <Text style={[styles.td, styles.tdFirst, { color: colors.warning }]}>{M.penalty}</Text>
              <Text style={[styles.td, { color: colors.mutedForeground }]}>—</Text>
              <Text style={[styles.td, { color: colors.warning }]}>{formatCurrency(property.penalty)}</Text>
              <Text style={[styles.td, { color: colors.warning }]}>{formatCurrency(property.penalty)}</Text>
            </View>
          )}

          <View style={[styles.totalRow, { borderTopColor: colors.primary, backgroundColor: '#FFF3E0' }]}>
            <Text style={[styles.totalLabel, { color: colors.primary }]}>एकूण थकबाकी</Text>
            <Text style={[styles.totalValue, { color: colors.primary }]}>{formatCurrency(property.pendingAmount)}</Text>
          </View>
        </View>

        {property.lastPaymentDate && (
          <View style={[styles.lastPayment, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <MaterialCommunityIcons name="calendar-check" size={16} color={colors.success} />
            <Text style={[styles.lastPaymentText, { color: colors.mutedForeground }]}>
              शेवटचा भरणा: {property.lastPaymentDate}
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Bottom action bar */}
      {(hasPending || user?.role === 'gramsevak') && (
        <View style={[styles.bottomBar, { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom: insets.bottom + 8 }]}>
          {/* Gramsevak: edit tax assessment button */}
          {user?.role === 'gramsevak' && (
            <TouchableOpacity
              style={[styles.editBtn, { borderColor: '#E65100' }]}
              onPress={() => router.push({ pathname: '/edit-property', params: { id: property.id } })}
              activeOpacity={0.8}
            >
              <MaterialCommunityIcons name="home-edit-outline" size={18} color="#E65100" />
              <Text style={[styles.editBtnText, { color: '#E65100' }]}>कर दुरुस्ती</Text>
            </TouchableOpacity>
          )}

          {hasPending && (
            <>
              <View style={styles.bottomSummary}>
                <Text style={[styles.bottomLabel, { color: colors.mutedForeground }]}>{M.pendingAmount}</Text>
                <Text style={[styles.bottomAmount, { color: colors.danger }]}>{formatCurrency(property.pendingAmount)}</Text>
              </View>
              <TouchableOpacity
                style={[styles.collectBtn, { backgroundColor: colors.primary }]}
                onPress={() => router.push({ pathname: '/tax-collection', params: { id: property.id } })}
                activeOpacity={0.8}
              >
                <MaterialCommunityIcons name="cash-plus" size={20} color="#fff" />
                <Text style={styles.collectBtnText}>{M.collectTax}</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  errorText: { fontSize: 16 },
  propHeader: { margin: 16, borderRadius: 14, borderWidth: 1, overflow: 'hidden' },
  propHeaderTop: { flexDirection: 'row', alignItems: 'center', padding: 16, gap: 12 },
  propIcon: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  propInfo: { flex: 1 },
  propOwner: { fontSize: 18, fontWeight: '800' },
  propNumber: { fontSize: 13, marginTop: 2 },
  propDetails: { borderTopWidth: 1, padding: 12, gap: 6 },
  propDetailRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  propDetailText: { fontSize: 13, flex: 1 },
  summaryRow: { flexDirection: 'row', paddingHorizontal: 16, gap: 8, marginBottom: 8 },
  summaryCard: { flex: 1, borderRadius: 12, borderWidth: 1, padding: 12, alignItems: 'center', gap: 4 },
  summaryLabel: { fontSize: 10, fontWeight: '600', textAlign: 'center' },
  summaryValue: { fontSize: 14, fontWeight: '800' },
  tableCard: { marginHorizontal: 16, borderRadius: 14, borderWidth: 1, overflow: 'hidden', marginBottom: 12 },
  tableTitle: { fontSize: 14, fontWeight: '700', padding: 14, paddingBottom: 10 },
  tableHeader: { flexDirection: 'row', paddingVertical: 8 },
  th: { flex: 1, fontSize: 10, fontWeight: '700', textAlign: 'center' },
  thFirst: { flex: 1.5, paddingLeft: 12, textAlign: 'left' },
  tableRow: { flexDirection: 'row', borderTopWidth: 1, paddingVertical: 10 },
  td: { flex: 1, fontSize: 12, textAlign: 'center' },
  tdFirst: { flex: 1.5, paddingLeft: 12, textAlign: 'left', fontWeight: '600' },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 12, borderTopWidth: 2 },
  totalLabel: { fontSize: 14, fontWeight: '800' },
  totalValue: { fontSize: 16, fontWeight: '800' },
  lastPayment: { marginHorizontal: 16, borderRadius: 12, borderWidth: 1, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  lastPaymentText: { fontSize: 13 },
  bottomBar: { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 12, borderTopWidth: 1, gap: 12 },
  bottomSummary: { flex: 1 },
  bottomLabel: { fontSize: 11 },
  bottomAmount: { fontSize: 20, fontWeight: '800' },
  collectBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 20, paddingVertical: 14, borderRadius: 14 },
  collectBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  editBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 14, borderRadius: 14, borderWidth: 1.5 },
  editBtnText: { fontSize: 14, fontWeight: '700' },
});
