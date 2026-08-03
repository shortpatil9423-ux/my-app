/**
 * Employee Management Screen — Gramsevak only (spec §11)
 *
 * Features:
 *  1. List all employees for this GP
 *  2. Add new employee (userId, password, name, mobile, designation)
 *  3. Enable / Disable (toggle status)
 *  4. Change employee password
 */

import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  Modal, TextInput, Alert, ActivityIndicator, Platform,
  Switch,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/contexts/AuthContext';
import {
  getEmployees, saveEmployee, updateEmployee, updateEmployeePassword,
  generateId, type EmployeeRecord,
} from '@/lib/storage';

// ── Empty form ─────────────────────────────────────────────────────────────
const emptyForm = (): Partial<EmployeeRecord> => ({
  userId: '', password: '', name: '', mobile: '',
  email: '', designation: 'कर वसुली कर्मचारी', status: 'active',
});

// ── Employee Card ──────────────────────────────────────────────────────────
function EmployeeCard({
  emp, colors,
  onToggleStatus, onChangePassword,
}: {
  emp: EmployeeRecord;
  colors: any;
  onToggleStatus: (emp: EmployeeRecord) => void;
  onChangePassword: (emp: EmployeeRecord) => void;
}) {
  const active = emp.status === 'active';
  return (
    <View style={[
      card.container,
      { backgroundColor: colors.card, borderColor: active ? colors.border : '#FFCDD2', opacity: active ? 1 : 0.85 },
    ]}>
      {/* Top row */}
      <View style={card.topRow}>
        <View style={[card.avatar, { backgroundColor: active ? '#E3F2FD' : colors.muted }]}>
          <MaterialCommunityIcons name="account" size={24} color={active ? '#1565C0' : colors.mutedForeground} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[card.name, { color: colors.foreground }]}>{emp.name}</Text>
          <Text style={[card.sub, { color: colors.mutedForeground }]}>{emp.designation}</Text>
          <View style={card.pillRow}>
            <View style={[card.pill, { backgroundColor: active ? '#E8F5E9' : '#FFEBEE' }]}>
              <Text style={[card.pillTxt, { color: active ? '#2E7D32' : '#C62828' }]}>
                {active ? '● सक्रिय' : '● निष्क्रिय'}
              </Text>
            </View>
            <Text style={[card.userIdTxt, { color: colors.mutedForeground }]}>ID: {emp.userId}</Text>
          </View>
        </View>
      </View>

      {/* Info rows */}
      <View style={[card.infoRow, { borderTopColor: colors.border }]}>
        <MaterialCommunityIcons name="phone-outline" size={14} color={colors.mutedForeground} />
        <Text style={[card.infoTxt, { color: colors.mutedForeground }]}>{emp.mobile}</Text>
        <MaterialCommunityIcons name="calendar-outline" size={14} color={colors.mutedForeground} style={{ marginLeft: 12 }} />
        <Text style={[card.infoTxt, { color: colors.mutedForeground }]}>{emp.joiningDate}</Text>
      </View>

      {/* Action buttons */}
      <View style={[card.actionRow, { borderTopColor: colors.border }]}>
        {/* Toggle status */}
        <TouchableOpacity
          style={[card.actionBtn, { backgroundColor: active ? '#FFEBEE' : '#E8F5E9' }]}
          onPress={() => onToggleStatus(emp)}
          activeOpacity={0.8}
        >
          <MaterialCommunityIcons
            name={active ? 'account-cancel-outline' : 'account-check-outline'}
            size={18} color={active ? '#C62828' : '#2E7D32'}
          />
          <Text style={[card.actionTxt, { color: active ? '#C62828' : '#2E7D32' }]}>
            {active ? 'बंद करा' : 'सुरू करा'}
          </Text>
        </TouchableOpacity>

        {/* Change password */}
        <TouchableOpacity
          style={[card.actionBtn, { backgroundColor: '#E3F2FD' }]}
          onPress={() => onChangePassword(emp)}
          activeOpacity={0.8}
        >
          <MaterialCommunityIcons name="key-outline" size={18} color="#1565C0" />
          <Text style={[card.actionTxt, { color: '#1565C0' }]}>पासवर्ड बदला</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const card = StyleSheet.create({
  container: { borderRadius: 14, borderWidth: 1, marginBottom: 12, overflow: 'hidden' },
  topRow: { flexDirection: 'row', padding: 14, gap: 12, alignItems: 'flex-start' },
  avatar: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 16, fontWeight: '800' },
  sub: { fontSize: 12, marginTop: 2 },
  pillRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  pill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  pillTxt: { fontSize: 11, fontWeight: '700' },
  userIdTxt: { fontSize: 11 },
  infoRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth, gap: 4 },
  infoTxt: { fontSize: 12 },
  actionRow: { flexDirection: 'row', gap: 10, padding: 12, borderTopWidth: StyleSheet.hairlineWidth },
  actionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 10 },
  actionTxt: { fontSize: 13, fontWeight: '700' },
});

// ── Main screen ────────────────────────────────────────────────────────────
export default function EmployeeManagementScreen() {
  const colors  = useColors();
  const insets  = useSafeAreaInsets();
  const { user } = useAuth();

  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [loading, setLoading]     = useState(true);

  // Add-new modal
  const [addModal, setAddModal]   = useState(false);
  const [form, setForm]           = useState(emptyForm());
  const [saving, setSaving]       = useState(false);
  const [showPw, setShowPw]       = useState(false);

  // Change-password modal
  const [pwModal, setPwModal]     = useState(false);
  const [pwTarget, setPwTarget]   = useState<EmployeeRecord | null>(null);
  const [newPw, setNewPw]         = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showNewPw, setShowNewPw] = useState(false);

  // Filter
  const [filter, setFilter] = useState<'all' | 'active' | 'inactive'>('all');

  const load = useCallback(async () => {
    setLoading(true);
    const list = await getEmployees();
    setEmployees(list);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = employees.filter(e =>
    filter === 'all' ? true : e.status === filter
  );

  // ── Toggle status ──────────────────────────────────────────────────────
  const handleToggleStatus = (emp: EmployeeRecord) => {
    const newStatus = emp.status === 'active' ? 'inactive' : 'active';
    const actionLabel = newStatus === 'active' ? 'सुरू करायचे' : 'बंद करायचे';
    Alert.alert(
      `कर्मचारी ${newStatus === 'active' ? 'सुरू' : 'बंद'} करा`,
      `${emp.name} यांचे खाते ${actionLabel} का?`,
      [
        { text: 'रद्द करा', style: 'cancel' },
        {
          text: 'होय',
          style: newStatus === 'inactive' ? 'destructive' : 'default',
          onPress: async () => {
            await updateEmployee(emp.id, { status: newStatus });
            await load();
          },
        },
      ]
    );
  };

  // ── Change password ────────────────────────────────────────────────────
  const openPwModal = (emp: EmployeeRecord) => {
    setPwTarget(emp);
    setNewPw('');
    setConfirmPw('');
    setShowNewPw(false);
    setPwModal(true);
  };

  const handleSavePassword = async () => {
    if (!newPw || newPw.length < 4) {
      Alert.alert('त्रुटी', 'नवीन पासवर्ड किमान ४ अंकी असावा.'); return;
    }
    if (newPw !== confirmPw) {
      Alert.alert('त्रुटी', 'पासवर्ड जुळत नाहीत.'); return;
    }
    await updateEmployeePassword(pwTarget!.id, newPw);
    setPwModal(false);
    Alert.alert('यशस्वी', `${pwTarget!.name} यांचा पासवर्ड बदलला.`);
  };

  // ── Add new employee ───────────────────────────────────────────────────
  const handleAddEmployee = async () => {
    if (!form.userId?.trim())   { Alert.alert('त्रुटी', 'युजर आयडी आवश्यक आहे.'); return; }
    if (!form.password?.trim()) { Alert.alert('त्रुटी', 'पासवर्ड आवश्यक आहे.'); return; }
    if (form.password.length < 4) { Alert.alert('त्रुटी', 'पासवर्ड किमान ४ अंकी असावा.'); return; }
    if (!form.name?.trim())     { Alert.alert('त्रुटी', 'नाव आवश्यक आहे.'); return; }
    if (!form.mobile?.trim())   { Alert.alert('त्रुटी', 'मोबाइल आवश्यक आहे.'); return; }

    setSaving(true);
    const newEmp: EmployeeRecord = {
      id: generateId(),
      userId:           form.userId!.trim().toLowerCase(),
      password:         form.password!.trim(),
      name:             form.name!.trim(),
      mobile:           form.mobile!.trim(),
      email:            form.email?.trim() || '',
      designation:      form.designation || 'कर वसुली कर्मचारी',
      gramPanchayatId:  user?.gramPanchayatId ?? 'gp1',
      gramPanchayatName: user?.gramPanchayatName ?? '',
      districtName:     user?.districtName ?? '',
      talukaName:       user?.talukaName ?? '',
      joiningDate:      new Date().toISOString().split('T')[0],
      status:           'active',
      createdBy:        user?.id ?? 'gs1',
    };

    const result = await saveEmployee(newEmp);
    setSaving(false);

    if (!result.success) {
      Alert.alert('त्रुटी', result.message ?? 'कर्मचारी जोडता आला नाही.');
      return;
    }

    setAddModal(false);
    setForm(emptyForm());
    await load();
    Alert.alert('यशस्वी', `${newEmp.name} यांचे खाते तयार झाले!\n\nलॉगिन ID: ${newEmp.userId}\nपासवर्ड: ${newEmp.password}`);
  };

  const F = (key: keyof EmployeeRecord) => (val: string) =>
    setForm(f => ({ ...f, [key]: val }));

  const topPad = Platform.OS === 'web' ? 0 : 0;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Summary bar */}
      <View style={[styles.summaryBar, { backgroundColor: '#F57C00' }]}>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryNum}>{employees.filter(e => e.status === 'active').length}</Text>
          <Text style={styles.summaryLbl}>सक्रिय</Text>
        </View>
        <View style={[styles.summarySep, { backgroundColor: 'rgba(255,255,255,0.4)' }]} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryNum}>{employees.filter(e => e.status === 'inactive').length}</Text>
          <Text style={styles.summaryLbl}>निष्क्रिय</Text>
        </View>
        <View style={[styles.summarySep, { backgroundColor: 'rgba(255,255,255,0.4)' }]} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryNum}>{employees.length}</Text>
          <Text style={styles.summaryLbl}>एकूण</Text>
        </View>
      </View>

      {/* Filter chips */}
      <View style={[styles.filterRow, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        {(['all', 'active', 'inactive'] as const).map(f => (
          <TouchableOpacity
            key={f}
            style={[styles.chip, filter === f && { backgroundColor: colors.primary }]}
            onPress={() => setFilter(f)}
          >
            <Text style={[styles.chipTxt, { color: filter === f ? '#fff' : colors.mutedForeground }]}>
              {f === 'all' ? 'सर्व' : f === 'active' ? 'सक्रिय' : 'निष्क्रिय'}
            </Text>
          </TouchableOpacity>
        ))}
        <View style={{ flex: 1 }} />
        <TouchableOpacity
          style={[styles.addBtn, { backgroundColor: colors.primary }]}
          onPress={() => { setForm(emptyForm()); setAddModal(true); }}
        >
          <MaterialCommunityIcons name="plus" size={18} color="#fff" />
          <Text style={styles.addBtnTxt}>नवीन</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 80 }}
          showsVerticalScrollIndicator={false}
        >
          {filtered.length === 0 ? (
            <View style={[styles.emptyBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <MaterialCommunityIcons name="account-group-outline" size={40} color={colors.mutedForeground} />
              <Text style={[styles.emptyTxt, { color: colors.mutedForeground }]}>कोणतेही कर्मचारी सापडले नाहीत</Text>
            </View>
          ) : (
            filtered.map(emp => (
              <EmployeeCard
                key={emp.id} emp={emp} colors={colors}
                onToggleStatus={handleToggleStatus}
                onChangePassword={openPwModal}
              />
            ))
          )}
        </ScrollView>
      )}

      {/* ── Add Employee Modal ── */}
      <Modal visible={addModal} transparent animationType="slide" onRequestClose={() => setAddModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.card }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.foreground }]}>नवीन कर्मचारी जोडा</Text>
              <TouchableOpacity onPress={() => setAddModal(false)}>
                <MaterialCommunityIcons name="close" size={22} color={colors.mutedForeground} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {/* Name */}
              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>पूर्ण नाव *</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.input, borderColor: colors.border, color: colors.foreground }]}
                placeholder="उदा. सुनील शिंदे"
                placeholderTextColor={colors.mutedForeground}
                value={form.name} onChangeText={F('name')}
              />

              {/* User ID */}
              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>युजर आयडी (लॉगिन साठी) *</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.input, borderColor: colors.border, color: colors.foreground }]}
                placeholder="उदा. emp_sunil (English मध्ये)"
                placeholderTextColor={colors.mutedForeground}
                autoCapitalize="none"
                value={form.userId} onChangeText={F('userId')}
              />

              {/* Password */}
              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>पासवर्ड *</Text>
              <View style={styles.pwRow}>
                <TextInput
                  style={[styles.input, { flex: 1, backgroundColor: colors.input, borderColor: colors.border, color: colors.foreground }]}
                  placeholder="किमान ४ अंक"
                  placeholderTextColor={colors.mutedForeground}
                  secureTextEntry={!showPw}
                  value={form.password} onChangeText={F('password')}
                />
                <TouchableOpacity onPress={() => setShowPw(p => !p)} style={styles.eyeBtn}>
                  <MaterialCommunityIcons name={showPw ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.mutedForeground} />
                </TouchableOpacity>
              </View>

              {/* Mobile */}
              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>मोबाइल नंबर *</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.input, borderColor: colors.border, color: colors.foreground }]}
                placeholder="10 अंकी मोबाइल"
                placeholderTextColor={colors.mutedForeground}
                keyboardType="phone-pad" maxLength={10}
                value={form.mobile} onChangeText={F('mobile')}
              />

              {/* Email */}
              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>ईमेल (ऐच्छिक)</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.input, borderColor: colors.border, color: colors.foreground }]}
                placeholder="emp@pahalgaon.gov"
                placeholderTextColor={colors.mutedForeground}
                keyboardType="email-address" autoCapitalize="none"
                value={form.email} onChangeText={F('email')}
              />

              {/* Designation */}
              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>पद</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.input, borderColor: colors.border, color: colors.foreground }]}
                placeholder="कर वसुली कर्मचारी"
                placeholderTextColor={colors.mutedForeground}
                value={form.designation} onChangeText={F('designation')}
              />

              <View style={{ height: 8 }} />
              <TouchableOpacity
                style={[styles.saveBtn, { backgroundColor: colors.primary }]}
                onPress={handleAddEmployee} disabled={saving}
              >
                {saving ? <ActivityIndicator size="small" color="#fff" /> : (
                  <>
                    <MaterialCommunityIcons name="account-plus-outline" size={20} color="#fff" />
                    <Text style={styles.saveBtnTxt}>कर्मचारी जोडा</Text>
                  </>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ── Change Password Modal ── */}
      <Modal visible={pwModal} transparent animationType="slide" onRequestClose={() => setPwModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.card }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.foreground }]}>पासवर्ड बदला</Text>
              <TouchableOpacity onPress={() => setPwModal(false)}>
                <MaterialCommunityIcons name="close" size={22} color={colors.mutedForeground} />
              </TouchableOpacity>
            </View>

            {pwTarget && (
              <View style={[styles.targetBanner, { backgroundColor: colors.muted }]}>
                <MaterialCommunityIcons name="account" size={18} color={colors.mutedForeground} />
                <Text style={[styles.targetName, { color: colors.foreground }]}>{pwTarget.name}</Text>
                <Text style={[styles.targetId, { color: colors.mutedForeground }]}>({pwTarget.userId})</Text>
              </View>
            )}

            <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>नवीन पासवर्ड *</Text>
            <View style={styles.pwRow}>
              <TextInput
                style={[styles.input, { flex: 1, backgroundColor: colors.input, borderColor: colors.border, color: colors.foreground }]}
                placeholder="किमान ४ अंक"
                placeholderTextColor={colors.mutedForeground}
                secureTextEntry={!showNewPw}
                value={newPw} onChangeText={setNewPw}
              />
              <TouchableOpacity onPress={() => setShowNewPw(p => !p)} style={styles.eyeBtn}>
                <MaterialCommunityIcons name={showNewPw ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.mutedForeground} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>पुन्हा पासवर्ड टाका *</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.input, borderColor: colors.border, color: colors.foreground }]}
              placeholder="पासवर्ड पुन्हा टाका"
              placeholderTextColor={colors.mutedForeground}
              secureTextEntry
              value={confirmPw} onChangeText={setConfirmPw}
            />

            <View style={styles.pwActions}>
              <TouchableOpacity style={[styles.cancelBtn, { borderColor: colors.border }]} onPress={() => setPwModal(false)}>
                <Text style={[{ color: colors.foreground, fontWeight: '600' }]}>रद्द करा</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.saveBtn, { flex: 1, backgroundColor: '#1565C0' }]} onPress={handleSavePassword}>
                <MaterialCommunityIcons name="key-outline" size={18} color="#fff" />
                <Text style={styles.saveBtnTxt}>बदला</Text>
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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  summaryBar: { flexDirection: 'row', paddingVertical: 14, paddingHorizontal: 20 },
  summaryItem: { flex: 1, alignItems: 'center', gap: 2 },
  summaryNum: { color: '#fff', fontSize: 22, fontWeight: '800' },
  summaryLbl: { color: 'rgba(255,255,255,0.85)', fontSize: 11, fontWeight: '600' },
  summarySep: { width: 1, marginVertical: 4 },
  filterRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, gap: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: 'transparent' },
  chipTxt: { fontSize: 13, fontWeight: '600' },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 },
  addBtnTxt: { color: '#fff', fontSize: 13, fontWeight: '700' },
  emptyBox: { borderRadius: 14, borderWidth: 1, padding: 40, alignItems: 'center', gap: 10 },
  emptyTxt: { fontSize: 14 },
  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  modalCard: { borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, maxHeight: '90%', gap: 4 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  modalTitle: { fontSize: 18, fontWeight: '800' },
  inputLabel: { fontSize: 12, fontWeight: '700', marginBottom: 6, marginTop: 8, textTransform: 'uppercase', letterSpacing: 0.4 },
  input: { borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 14, fontSize: 15, marginBottom: 4 },
  pwRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  eyeBtn: { padding: 14, borderRadius: 12, borderWidth: 1, borderColor: '#E0E0E0' },
  saveBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 14, paddingVertical: 15, marginTop: 4 },
  saveBtnTxt: { color: '#fff', fontSize: 16, fontWeight: '700' },
  targetBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 10, marginBottom: 8 },
  targetName: { fontWeight: '700', fontSize: 15 },
  targetId: { fontSize: 13 },
  pwActions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  cancelBtn: { flex: 0.8, borderWidth: 1, borderRadius: 14, paddingVertical: 15, alignItems: 'center', justifyContent: 'center' },
});
