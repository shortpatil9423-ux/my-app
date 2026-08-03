import React, { useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  Alert, Platform, Modal, TextInput, ActivityIndicator,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/contexts/AuthContext';
import { updateCurrentUserProfile } from '@/lib/storage';
import M from '@/constants/marathi';

const ROLE_LABELS: Record<string, string> = {
  super_admin: M.superAdmin,
  district_officer: M.districtOfficer,
  taluka_officer: M.talukaOfficer,
  gramsevak: M.gramsevak,
  employee: M.employee,
  sarpanch: M.sarpanch,
  citizen: M.citizen,
};

export default function ProfileScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user, setUser, logout } = useAuth();
  const [pwModal, setPwModal] = useState(false);
  const [oldPw, setOldPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  // Profile edit modal (gramsevak only)
  const [editModal, setEditModal]   = useState(false);
  const [editName, setEditName]     = useState(user?.name ?? '');
  const [editMobile, setEditMobile] = useState(user?.mobile ?? '');
  const [editEmail, setEditEmail]   = useState(user?.email ?? '');
  const [editDesig, setEditDesig]   = useState(user?.designation ?? '');
  const [saving, setSaving]         = useState(false);

  const openEdit = () => {
    setEditName(user?.name ?? '');
    setEditMobile(user?.mobile ?? '');
    setEditEmail(user?.email ?? '');
    setEditDesig(user?.designation ?? '');
    setEditModal(true);
  };

  const handleSaveProfile = async () => {
    if (!editName.trim()) { Alert.alert('त्रुटी', 'नाव रिकामे असू शकत नाही.'); return; }
    setSaving(true);
    try {
      const updated = await updateCurrentUserProfile({
        name: editName.trim(),
        mobile: editMobile.trim(),
        email: editEmail.trim(),
        designation: editDesig.trim(),
      });
      setUser(updated);
      setEditModal(false);
      Alert.alert('यशस्वी', 'प्रोफाइल अपडेट झाली!');
    } catch (e) {
      Alert.alert('त्रुटी', 'प्रोफाइल अपडेट करता आली नाही.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('बाहेर पडा', 'खात्री आहे का?', [
      { text: M.cancel, style: 'cancel' },
      { text: M.logout, style: 'destructive', onPress: async () => { await logout(); router.replace('/login'); } },
    ]);
  };

  const isGramsevak = user?.role === 'gramsevak';
  const isSuperAdmin = user?.role === 'super_admin';

  const menuItems = [
    { icon: 'bell-outline', label: M.notifications, onPress: () => {} },
    { icon: 'chart-bar', label: M.reports, onPress: () => router.push('/(tabs)/reports') },
    { icon: 'comment-text-outline', label: M.complaints, onPress: () => router.push('/(tabs)/complaints') },
    ...(isGramsevak ? [
      { icon: 'account-group-outline', label: 'कर्मचारी व्यवस्थापन', onPress: () => router.push('/employee-management') },
      { icon: 'bank-outline', label: 'ग्रामपंचायत बँक तपशील', onPress: () => router.push('/gp-bank-details') },
    ] : []),
    ...(isSuperAdmin ? [
      { icon: 'bank-check', label: 'बँक तपशील बदल विनंत्या', onPress: () => router.push('/gp-bank-approval') },
    ] : []),
    { icon: 'lock-outline', label: M.changePassword, onPress: () => setPwModal(true) },
    { icon: 'help-circle-outline', label: 'मदत आणि सहाय्य', onPress: () => {} },
    { icon: 'information-outline', label: 'अॅपविषयी', onPress: () => Alert.alert('अॅपविषयी', `${M.appSubtitle}\n${M.appVersion}\n\nग्रामपंचायत`) },
  ];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: '#F57C00', paddingTop: topPad + 8 }]}>
        <View style={styles.avatarRow}>
          <View style={styles.avatar}>
            <MaterialCommunityIcons name="account" size={40} color="#F57C00" />
          </View>
          <View style={styles.headerInfo}>
            <Text style={styles.headerName}>{user?.name}</Text>
            <View style={styles.rolePill}>
              <Text style={styles.rolePillText}>{ROLE_LABELS[user?.role ?? 'citizen']}</Text>
            </View>
          </View>
          {/* Edit button — gramsevak only */}
          {isGramsevak && (
            <TouchableOpacity
              style={styles.editBtn}
              onPress={openEdit}
              activeOpacity={0.75}
            >
              <MaterialCommunityIcons name="pencil-outline" size={18} color="#fff" />
              <Text style={styles.editBtnTxt}>संपादित</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 80 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Info card */}
        <View style={styles.infoSection}>
          {[
            { icon: 'home-city-outline', label: M.gramPanchayat, value: user?.gramPanchayatName },
            { icon: 'map-marker-outline', label: `${M.district} · ${M.taluka}`, value: `${user?.districtName} · ${user?.talukaName}` },
            { icon: 'briefcase-outline', label: M.designation, value: user?.designation },
            { icon: 'phone-outline', label: 'मोबाइल', value: user?.mobile },
            { icon: 'email-outline', label: 'ईमेल', value: user?.email },
            { icon: 'calendar-outline', label: M.joiningDate, value: user?.joiningDate },
          ].map(item => (
            <View key={item.label} style={[styles.infoRow, { borderBottomColor: colors.border }]}>
              <View style={[styles.infoIcon, { backgroundColor: colors.accent }]}>
                <MaterialCommunityIcons name={item.icon as any} size={18} color={colors.primary} />
              </View>
              <View style={styles.infoText}>
                <Text style={[styles.infoLabel, { color: colors.mutedForeground }]}>{item.label}</Text>
                <Text style={[styles.infoValue, { color: colors.foreground }]}>{item.value ?? M.na}</Text>
              </View>
            </View>
          ))}
        </View>

        {/* Menu */}
        <View style={[styles.menuCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {menuItems.map((item, idx) => (
            <TouchableOpacity
              key={item.label}
              style={[styles.menuItem, idx < menuItems.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border }]}
              onPress={item.onPress}
              activeOpacity={0.7}
            >
              <View style={[styles.menuIcon, { backgroundColor: colors.muted }]}>
                <MaterialCommunityIcons name={item.icon as any} size={20} color={colors.primary} />
              </View>
              <Text style={[styles.menuLabel, { color: colors.foreground }]}>{item.label}</Text>
              <MaterialCommunityIcons name="chevron-right" size={20} color={colors.mutedForeground} />
            </TouchableOpacity>
          ))}
        </View>

        {/* Logout */}
        <TouchableOpacity
          style={[styles.logoutBtn, { borderColor: colors.danger }]}
          onPress={handleLogout}
          activeOpacity={0.75}
        >
          <MaterialCommunityIcons name="logout" size={20} color={colors.danger} />
          <Text style={[styles.logoutText, { color: colors.danger }]}>{M.logout}</Text>
        </TouchableOpacity>

        <Text style={[styles.versionText, { color: colors.mutedForeground }]}>
          {M.appVersion} · ग्रामपंचायत
        </Text>
      </ScrollView>

      {/* ── Profile Edit Modal (gramsevak only) ── */}
      <Modal visible={editModal} transparent animationType="slide" onRequestClose={() => setEditModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.card }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <Text style={[styles.modalTitle, { color: colors.foreground }]}>प्रोफाइल संपादित करा</Text>
              <TouchableOpacity onPress={() => setEditModal(false)}>
                <MaterialCommunityIcons name="close" size={22} color={colors.mutedForeground} />
              </TouchableOpacity>
            </View>

            <Text style={[editS.label, { color: colors.mutedForeground }]}>पूर्ण नाव *</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.input, borderColor: colors.border, color: colors.foreground }]}
              value={editName} onChangeText={setEditName}
              placeholder="नाव" placeholderTextColor={colors.mutedForeground}
            />
            <Text style={[editS.label, { color: colors.mutedForeground }]}>मोबाइल</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.input, borderColor: colors.border, color: colors.foreground }]}
              value={editMobile} onChangeText={setEditMobile}
              placeholder="मोबाइल" placeholderTextColor={colors.mutedForeground}
              keyboardType="phone-pad" maxLength={10}
            />
            <Text style={[editS.label, { color: colors.mutedForeground }]}>ईमेल</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.input, borderColor: colors.border, color: colors.foreground }]}
              value={editEmail} onChangeText={setEditEmail}
              placeholder="ईमेल" placeholderTextColor={colors.mutedForeground}
              keyboardType="email-address" autoCapitalize="none"
            />
            <Text style={[editS.label, { color: colors.mutedForeground }]}>पद</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.input, borderColor: colors.border, color: colors.foreground }]}
              value={editDesig} onChangeText={setEditDesig}
              placeholder="पद" placeholderTextColor={colors.mutedForeground}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity style={[styles.modalCancelBtn, { borderColor: colors.border }]} onPress={() => setEditModal(false)}>
                <Text style={{ color: colors.foreground, fontWeight: '600' }}>रद्द करा</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalSaveBtn, { backgroundColor: colors.primary }]}
                onPress={handleSaveProfile} disabled={saving}
              >
                {saving
                  ? <ActivityIndicator size="small" color="#fff" />
                  : <Text style={{ color: '#fff', fontWeight: '700' }}>जतन करा</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Change Password Modal */}
      <Modal visible={pwModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.card }]}>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>{M.changePassword}</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.input, borderColor: colors.border, color: colors.foreground }]}
              placeholder="सध्याचा पासवर्ड"
              placeholderTextColor={colors.mutedForeground}
              secureTextEntry value={oldPw} onChangeText={setOldPw}
            />
            <TextInput
              style={[styles.input, { backgroundColor: colors.input, borderColor: colors.border, color: colors.foreground }]}
              placeholder="नवीन पासवर्ड"
              placeholderTextColor={colors.mutedForeground}
              secureTextEntry value={newPw} onChangeText={setNewPw}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={[styles.modalCancelBtn, { borderColor: colors.border }]} onPress={() => setPwModal(false)}>
                <Text style={[{ color: colors.foreground, fontWeight: '600' }]}>{M.cancel}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalSaveBtn, { backgroundColor: colors.primary }]}
                onPress={() => { setPwModal(false); Alert.alert(M.success, M.profileUpdated); }}
              >
                <Text style={{ color: '#fff', fontWeight: '700' }}>{M.save}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const editS = StyleSheet.create({
  label: { fontSize: 11, fontWeight: '700', marginTop: 10, marginBottom: 5, textTransform: 'uppercase', letterSpacing: 0.4 },
});

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 20 },
  avatarRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 72, height: 72, borderRadius: 36, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  headerInfo: { flex: 1, gap: 6 },
  editBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.25)', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 20 },
  editBtnTxt: { color: '#fff', fontSize: 12, fontWeight: '700' },
  headerName: { color: '#fff', fontSize: 22, fontWeight: '800' },
  rolePill: { backgroundColor: 'rgba(255,255,255,0.25)', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20, alignSelf: 'flex-start' },
  rolePillText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  infoSection: { margin: 16, backgroundColor: '#fff', borderRadius: 14, overflow: 'hidden' },
  infoRow: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12, borderBottomWidth: 1 },
  infoIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  infoText: { flex: 1 },
  infoLabel: { fontSize: 11 },
  infoValue: { fontSize: 14, fontWeight: '600', marginTop: 1 },
  menuCard: { marginHorizontal: 16, borderRadius: 14, borderWidth: 1, overflow: 'hidden', marginBottom: 16 },
  menuItem: { flexDirection: 'row', alignItems: 'center', padding: 16, gap: 12 },
  menuIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  menuLabel: { flex: 1, fontSize: 15, fontWeight: '500' },
  logoutBtn: { marginHorizontal: 16, borderRadius: 14, borderWidth: 1.5, paddingVertical: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 16 },
  logoutText: { fontSize: 16, fontWeight: '700' },
  versionText: { textAlign: 'center', fontSize: 12, paddingBottom: 8 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, gap: 12 },
  modalTitle: { fontSize: 18, fontWeight: '800', marginBottom: 4 },
  input: { borderRadius: 10, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 14, fontSize: 15 },
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 4 },
  modalCancelBtn: { flex: 1, borderWidth: 1, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  modalSaveBtn: { flex: 1, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
});
