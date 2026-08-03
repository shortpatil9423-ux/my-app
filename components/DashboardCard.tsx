import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';

interface DashboardCardProps {
  label: string;
  value: string;
  icon: string;
  color?: string;
  bgColor?: string;
  onPress?: () => void;
  small?: boolean;
}

export function DashboardCard({ label, value, icon, color, bgColor, onPress, small }: DashboardCardProps) {
  const colors = useColors();
  const iconColor = color ?? colors.primary;
  const iconBg = bgColor ?? colors.accent;

  const content = (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }, small && styles.smallCard]}>
      <View style={[styles.iconBox, { backgroundColor: iconBg }]}>
        <MaterialCommunityIcons name={icon as any} size={small ? 20 : 24} color={iconColor} />
      </View>
      <Text style={[styles.value, { color: colors.foreground }, small && styles.smallValue]} numberOfLines={1}>
        {value}
      </Text>
      <Text style={[styles.label, { color: colors.mutedForeground }, small && styles.smallLabel]} numberOfLines={2}>
        {label}
      </Text>
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={0.75} style={styles.wrapper}>
        {content}
      </TouchableOpacity>
    );
  }
  return <View style={styles.wrapper}>{content}</View>;
}

interface QuickActionProps {
  label: string;
  icon: string;
  color?: string;
  onPress: () => void;
}

export function QuickAction({ label, icon, color, onPress }: QuickActionProps) {
  const colors = useColors();
  const iconColor = color ?? colors.primary;
  return (
    <TouchableOpacity style={[styles.quickAction, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={onPress} activeOpacity={0.75}>
      <View style={[styles.quickActionIcon, { backgroundColor: colors.accent }]}>
        <MaterialCommunityIcons name={icon as any} size={26} color={iconColor} />
      </View>
      <Text style={[styles.quickActionLabel, { color: colors.foreground }]} numberOfLines={2}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1 },
  card: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    margin: 4,
    alignItems: 'center',
    minHeight: 110,
    justifyContent: 'center',
    gap: 6,
  },
  smallCard: { minHeight: 90, padding: 10 },
  iconBox: {
    width: 44, height: 44, borderRadius: 22,
    alignItems: 'center', justifyContent: 'center',
  },
  value: { fontSize: 20, fontWeight: '700', textAlign: 'center' },
  smallValue: { fontSize: 16 },
  label: { fontSize: 12, textAlign: 'center' },
  smallLabel: { fontSize: 11 },
  quickAction: {
    flex: 1, borderRadius: 12, borderWidth: 1,
    padding: 14, margin: 4, alignItems: 'center', gap: 8,
    minHeight: 90,
  },
  quickActionIcon: {
    width: 50, height: 50, borderRadius: 25,
    alignItems: 'center', justifyContent: 'center',
  },
  quickActionLabel: { fontSize: 12, fontWeight: '600', textAlign: 'center' },
});
