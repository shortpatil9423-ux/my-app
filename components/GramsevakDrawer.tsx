/**
 * GramsevakDrawer — left-side slide-in drawer for Gramsevak role.
 * Shows all quick actions + nav items in one menu.
 * Opens as a Modal so it overlays the tab bar too.
 */
import React, { useEffect, useRef } from 'react';
import {
  View, Text, Modal, TouchableOpacity, TouchableWithoutFeedback,
  Animated, ScrollView, StyleSheet, Platform,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/contexts/AuthContext';

const DRAWER_WIDTH = 300;

interface DrawerItem {
  icon: string;
  label: string;
  color: string;
  onPress: () => void;
  badge?: number;
}

interface Props {
  visible: boolean;
  onClose: () => void;
  pendingApprovals?: number;
  pendingComplaints?: number;
}

export function GramsevakDrawer({ visible, onClose, pendingApprovals = 0, pendingComplaints = 0 }: Props) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const slideAnim = useRef(new Animated.Value(-DRAWER_WIDTH)).current;
  const fadeAnim  = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(slideAnim, { toValue: 0, useNativeDriver: true, bounciness: 0, speed: 20 }),
        Animated.timing(fadeAnim,  { toValue: 1, duration: 200, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(slideAnim, { toValue: -DRAWER_WIDTH, duration: 200, useNativeDriver: true }),
        Animated.timing(fadeAnim,  { toValue: 0, duration: 200, useNativeDriver: true }),
      ]).start();
    }
  }, [visible]);

  const go = (path: any) => { onClose(); setTimeout(() => router.push(path), 220); };

  const groups: { title: string; items: DrawerItem[] }[] = [
    {
      title: 'कर व्यवस्थापन',
      items: [
        { icon: 'cash-plus',             label: 'कर वसुली',         color: '#F57C00', onPress: () => go('/(tabs)/search') },
        { icon: 'check-decagram-outline', label: 'मंजुरी / नाकार', color: '#E65100', badge: pendingApprovals, onPress: () => go('/(tabs)/approve') },
        { icon: 'history',               label: 'वसुली इतिहास',    color: '#1565C0', onPress: () => go('/(tabs)/history') },
        { icon: 'magnify',               label: 'मालमत्ता शोधा',   color: '#6A1B9A', onPress: () => go('/(tabs)/search') },
      ],
    },
    {
      title: 'मालमत्ता व्यवस्थापन',
      items: [
        { icon: 'home-plus-outline',  label: 'नवीन मालमत्ता नोंद',  color: '#2E7D32', onPress: () => go('/add-property') },
        { icon: 'home-edit-outline',  label: 'कर आकारणी दुरुस्ती',  color: '#E65100', onPress: () => go('/(tabs)/search') },
      ],
    },
    {
      title: 'अहवाल व डेटा',
      items: [
        { icon: 'chart-bar',             label: 'रिपोर्ट पहा',      color: '#2E7D32', onPress: () => go('/(tabs)/reports') },
        { icon: 'microsoft-excel',       label: 'Excel आयात',       color: '#217346', onPress: () => go('/excel-import') },
      ],
    },
    {
      title: 'कर्मचारी व तक्रारी',
      items: [
        { icon: 'account-group-outline', label: 'कर्मचारी व्यवस्थापन', color: '#6A1B9A', onPress: () => go('/employee-management') },
        { icon: 'comment-text-multiple-outline', label: 'नागरिक तक्रारी', color: '#D32F2F', badge: pendingComplaints, onPress: () => go('/(tabs)/complaints') },
      ],
    },
    {
      title: 'खाते',
      items: [
        { icon: 'account-edit-outline',  label: 'प्रोफाइल संपादित करा', color: '#1565C0', onPress: () => go('/(tabs)/profile') },
      ],
    },
  ];

  const handleLogout = () => {
    onClose();
    setTimeout(async () => {
      await logout();
      router.replace('/login');
    }, 250);
  };

  const topPad = Platform.OS === 'web' ? 0 : insets.top;

  return (
    <Modal visible={visible} transparent statusBarTranslucent animationType="none" onRequestClose={onClose}>
      {/* Dim overlay */}
      <TouchableWithoutFeedback onPress={onClose}>
        <Animated.View style={[styles.overlay, { opacity: fadeAnim }]} />
      </TouchableWithoutFeedback>

      {/* Drawer panel */}
      <Animated.View
        style={[
          styles.drawer,
          { backgroundColor: colors.card, paddingTop: topPad, transform: [{ translateX: slideAnim }] },
        ]}
      >
        {/* User info header */}
        <View style={[styles.drawerHeader, { backgroundColor: '#F57C00' }]}>
          <View style={styles.avatarCircle}>
            <MaterialCommunityIcons name="account" size={28} color="#F57C00" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.drawerName}>{user?.name}</Text>
            <Text style={styles.drawerRole}>ग्रामसेवक</Text>
            <Text style={styles.drawerGP}>{user?.gramPanchayatName}</Text>
          </View>
          <TouchableOpacity onPress={onClose} hitSlop={{ top: 12, right: 12, bottom: 12, left: 12 }}>
            <MaterialCommunityIcons name="close" size={22} color="#fff" />
          </TouchableOpacity>
        </View>

        {/* Menu groups */}
        <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
          {groups.map(group => (
            <View key={group.title}>
              <Text style={[styles.groupTitle, { color: colors.mutedForeground, backgroundColor: colors.muted }]}>
                {group.title}
              </Text>
              {group.items.map(item => (
                <TouchableOpacity
                  key={item.label}
                  style={[styles.drawerItem, { borderBottomColor: colors.border }]}
                  onPress={item.onPress}
                  activeOpacity={0.7}
                >
                  <View style={[styles.itemIconBg, { backgroundColor: item.color + '18' }]}>
                    <MaterialCommunityIcons name={item.icon as any} size={20} color={item.color} />
                  </View>
                  <Text style={[styles.itemLabel, { color: colors.foreground }]}>{item.label}</Text>
                  {(item.badge ?? 0) > 0 && (
                    <View style={[styles.badge, { backgroundColor: item.color }]}>
                      <Text style={styles.badgeText}>{item.badge}</Text>
                    </View>
                  )}
                  <MaterialCommunityIcons name="chevron-right" size={18} color={colors.mutedForeground} />
                </TouchableOpacity>
              ))}
            </View>
          ))}

          {/* Logout */}
          <TouchableOpacity style={[styles.logoutRow, { borderTopColor: colors.border }]} onPress={handleLogout} activeOpacity={0.7}>
            <View style={[styles.itemIconBg, { backgroundColor: '#FFEBEE' }]}>
              <MaterialCommunityIcons name="logout" size={20} color="#D32F2F" />
            </View>
            <Text style={[styles.itemLabel, { color: '#D32F2F' }]}>बाहेर पडा</Text>
          </TouchableOpacity>

          <View style={{ height: insets.bottom + 20 }} />
        </ScrollView>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.5)' },
  drawer: {
    position: 'absolute', top: 0, bottom: 0, left: 0,
    width: DRAWER_WIDTH,
    elevation: 20,
    shadowColor: '#000', shadowOffset: { width: 4, height: 0 }, shadowOpacity: 0.2, shadowRadius: 12,
  },
  drawerHeader: { padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatarCircle: { width: 52, height: 52, borderRadius: 26, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  drawerName: { color: '#fff', fontSize: 16, fontWeight: '800' },
  drawerRole: { color: 'rgba(255,255,255,0.85)', fontSize: 12, fontWeight: '600' },
  drawerGP: { color: 'rgba(255,255,255,0.75)', fontSize: 11, marginTop: 1 },
  groupTitle: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, paddingHorizontal: 16, paddingVertical: 8, textTransform: 'uppercase' },
  drawerItem: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  itemIconBg: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  itemLabel: { flex: 1, fontSize: 14, fontWeight: '600' },
  badge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 12, minWidth: 22, alignItems: 'center' },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  logoutRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 16, gap: 12, marginTop: 4, borderTopWidth: 1 },
});
