import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { formatCurrency } from '@/lib/storage';
import M from '@/constants/marathi';
import type { Property } from '@/types';

interface PropertyCardProps {
  property: Property;
  onPress?: () => void;
  onCollect?: () => void;
  showCollect?: boolean;
}

export function PropertyCard({ property, onPress, onCollect, showCollect }: PropertyCardProps) {
  const colors = useColors();
  const hasPending = property.pendingAmount > 0;

  return (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
      onPress={onPress}
      activeOpacity={0.75}
    >
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={[styles.iconBox, { backgroundColor: hasPending ? colors.warningBg : colors.successBg }]}>
            <MaterialCommunityIcons
              name="home-city-outline"
              size={22}
              color={hasPending ? colors.warning : colors.success}
            />
          </View>
          <View style={styles.info}>
            <Text style={[styles.ownerName, { color: colors.foreground }]} numberOfLines={1}>
              {property.ownerName}
            </Text>
            <Text style={[styles.propNumber, { color: colors.mutedForeground }]}>
              {property.propertyNumber}
            </Text>
          </View>
        </View>
        <View style={styles.headerRight}>
          <Text style={[styles.pendingLabel, { color: colors.mutedForeground }]}>
            {hasPending ? M.pendingAmount : M.confirmed}
          </Text>
          <Text style={[styles.pendingAmount, { color: hasPending ? colors.danger : colors.success }]}>
            {formatCurrency(hasPending ? property.pendingAmount : property.totalPaid)}
          </Text>
        </View>
      </View>

      <View style={[styles.divider, { backgroundColor: colors.border }]} />

      <View style={styles.footer}>
        <View style={styles.footerItem}>
          <MaterialCommunityIcons name="map-marker-outline" size={14} color={colors.mutedForeground} />
          <Text style={[styles.footerText, { color: colors.mutedForeground }]} numberOfLines={1}>
            {property.ward} · {property.address.split(',')[0]}
          </Text>
        </View>
        <View style={styles.footerRight}>
          {property.ownerMobile ? (
            <Text style={[styles.mobile, { color: colors.mutedForeground }]}>{property.ownerMobile}</Text>
          ) : null}
          {showCollect && onCollect && hasPending && (
            <TouchableOpacity
              style={[styles.collectBtn, { backgroundColor: colors.primary }]}
              onPress={onCollect}
            >
              <Text style={styles.collectBtnText}>{M.collectTax}</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 10,
    overflow: 'hidden',
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', flex: 1, gap: 10 },
  iconBox: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1 },
  ownerName: { fontSize: 15, fontWeight: '700' },
  propNumber: { fontSize: 12, marginTop: 2 },
  headerRight: { alignItems: 'flex-end', marginLeft: 8 },
  pendingLabel: { fontSize: 11 },
  pendingAmount: { fontSize: 16, fontWeight: '700' },
  divider: { height: 1, marginHorizontal: 14 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 10, paddingHorizontal: 14 },
  footerItem: { flexDirection: 'row', alignItems: 'center', gap: 4, flex: 1 },
  footerText: { fontSize: 12 },
  footerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mobile: { fontSize: 12 },
  collectBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  collectBtnText: { color: '#fff', fontSize: 12, fontWeight: '600' },
});
