/**
 * user-management.tsx — Hierarchical user creation
 *
 * Role → Target Role → Limit
 * super_admin      → district_officer  → max 2 per district
 * district_officer → taluka_officer    → max 2 per taluka
 * taluka_officer   → gramsevak         → max 1 per GP
 */
import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  Modal, TextInput, Alert, ActivityIndicator, Platform,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/contexts/AuthContext';
import {
  createSubUser, getSubUsers, updateSubUserStatus, updateSubUserPassword,
  generateId,
} from '@/lib/storage';
import type { SubUserRecord, User, UserRole } from '@/types';

// ── Config per creator role ───────────────────────────────────────────────
const ROLE_CONFIG: Record<string, {
  targetRole: UserRole;
  title: string;
  headerColor: string;
  limitLabel: string;
  maxPerUnit: number;
  unitField: 'districtName' | 'talukaName' | 'gramPanchayatName';
  unitLabel: string;
  unitPlaceholder: string;
}> = {
  super_admin: {
    targetRole: 'district_officer',
    title: 'जिल्हा अधिकारी व्यवस्थापन',
    headerColor: '#6A1B9A',
    limitLabel: 'एका जिल्ह्यासाठी',
    maxPerUnit: 2,
    unitField: 'districtName',
    unitLabel: 'जिल्हा नाव *',
    unitPlaceholder: 'उदा. जळगाव',
  },
  district_officer: {
    targetRole: 'taluka_officer',
    title: 'तालुका अधिकारी व्यवस्थापन',
    headerColor: '#1565C0',
    limitLabel: 'एका तालुक्यासाठी',
    maxPerUnit: 2,
    unitField: 'talukaName',
    unitLabel: 'तालुका नाव *',
    unitPlaceholder: 'उदा. जामनेर',
  },
  taluka_officer: {
    targetRole: 'gramsevak',
    title: 'ग्रामसेवक व्यवस्थापन',
    headerColor: '#2E7D32',
    limitLabel: 'एका ग्रामपंचायतसाठी',
    maxPerUnit: 1,
    unitField: 'gramPanchayatName',
    unitLabel: 'ग्रामपंचायत नाव *',
    unitPlaceholder: 'उदा. बहादरपूर ग्रामपंचायत',
  },
};

// ── Empty form ─────────────────────────────────────────────────────────────
const emptyForm = () => ({
  name: '', userId: '', password: '', mobile: '', email: '',
  designation: '', unitValue: '',
});

// ── Role badge colors ──────────────────────────────────────────────────────
const ROLE_COLORS: Record<string, { bg: string; fg: string; label: string }> = {
  district_officer: { bg: '#E3F2FD', fg: '#1565C0', label: 'जिल्हा अधिकारी' },
  taluka_officer:   { bg: '#EDE7F6', fg: '#6A1B9A', label: 'तालुका अधिकारी' },
  gramsevak:        { bg: '#E8F5E9', fg: '#2E7D32', label: 'ग्रामसेवक' },
};

// ── User Card ──────────────────────────────────────────────────────────────
function SubUserCard({
  rec, headerColor, colors,
  onToggle, onChangePw,
}: {
  rec: SubUserRecord;
  headerColor: string;
  colors: any;
  onToggle: (r: SubUserRecord) => void;
  onChangePw: (r: SubUserRecord) => void;
}) {
  const active = rec.user.status === 'active';
  const rc = ROLE_COLORS[rec.user.role] ?? { bg: '#F5F5F5', fg: '#555', label: rec.user.role };
  return (
    <View style={[uCard.wrap, { backgroundColor: colors.card, borderColor: active ? colors.border : '#FFCDD2' }]}>
      {/* Top row */}
      <View style={uCard.top}>
        <View style={[uCard.avatar, { backgroundColor: active ? `${headerColor}18` : colors.muted }]}>
          <MaterialCommunityIcons
            name="account-tie-outline"
            size={26} color={active ? headerColor : colors.mutedForeground}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[uCard.name, { color: colors.foreground }]}>{rec.user.name}</Text>
          <Text style={[uCard.desig, { color: colors.mutedForeground }]}>{rec.user.designation || rc.label}</Text>
          <View style={uCard.pills}>
            <View style={[uCard.pill, { backgroundColor: active ? '#E8F5E9' : '#FFEBEE' }]}>
              <Text style={[uCard.pillTxt, { color: active ? '#2E7D32' : '#C62828' }]}>
                {active ? '● सक्रिय' : '● निष्क्रिय'}
              </Text>
            </View>
            <View style={[uCard.pill, { backgroundColor: rc.bg }]}>
              <Text style={[uCard.pillTxt, { color: rc.fg }]}>{rc.label}</Text>
            </View>
          </View>
        </View>
      </View>

      {/* Info row */}
      <View style={[uCard.infoRow, { borderTopColor: colors.border }]}>
        <MaterialCommunityIcons name="identifier" size={13} color={colors.mutedForeground} />
        <Text style={[uCard.infoTxt, { color: colors.mutedForeground }]}>ID: {rec.loginId}</Text>
        {rec.user.mobile ? (
          <>
            <MaterialCommunityIcons name="phone-outline" size={13} color={colors.mutedForeground} style={{ marginLeft: 12 }} />
            <Text style={[uCard.infoTxt, { color: colors.mutedForeground }]}>{rec.user.mobile}</Text>
          </>
        ) : null}
      </View>

      {/* Jurisdiction row */}
      <View style={[uCard.infoRow, { borderTopColor: colors.border }]}>
        <MaterialCommunityIcons name="map-marker-outline" size={13} color={colors.mutedForeground} />
        <Text style={[uCard.infoTxt, { color: colors.mutedForeground }]} numberOfLines={1}>
          {[rec.user.districtName, rec.user.talukaName, rec.user.gramPanchayatName]
            .filter(Boolean).join(' · ')}
        </Text>
        <Text style={[uCard.infoTxt, { color: colors.mutedForeground, marginLeft: 'auto' }]}>
          {rec.user.joiningDate}
        </Text>
      </View>

      {/* Actions */}
      <View style={[uCard.actions, { borderTopColor: colors.border }]}>
        <TouchableOpacity
          style={[uCard.btn, { backgroundColor: active ? '#FFEBEE' : '#E8F5E9' }]}
          onPress={() => onToggle(rec)} activeOpacity={0.8}
        >
          <MaterialCommunityIcons
            name={active ? 'account-cancel-outline' : 'account-check-outline'}
            size={17} color={active ? '#C62828' : '#2E7D32'}
          />
          <Text style={[uCard.btnTxt, { color: active ? '#C62828' : '#2E7D32' }]}>
            {active ? 'बंद करा' : 'सुरू करा'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[uCard.btn, { backgroundColor: '#E3F2FD' }]}
          onPress={() => onChangePw(rec)} activeOpacity={0.8}
        >
          <MaterialCommunityIcons name="key-outline" size={17} color="#1565C0" />
          <Text style={[uCard.btnTxt, { color: '#1565C0' }]}>पासवर्ड बदला</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const uCard = StyleSheet.create({
  wrap: { borderRadius: 14, borderWidth: 1, marginBottom: 12, overflow: 'hidden' },
  top: { flexDirection: 'row', padding: 14, gap: 12, alignItems: 'flex-start' },
  avatar: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 16, fontWeight: '800' },
  desig: { fontSize: 12, marginTop: 2 },
  pills: { flexDirection: 'row', gap: 6, marginTop: 5, flexWrap: 'wrap' },
  pill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  pillTxt: { fontSize: 10, fontWeight: '700' },
  infoRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 7, borderTopWidth: StyleSheet.hairlineWidth, gap: 4 },
  infoTxt: { fontSize: 11 },
  actions: { flexDirection: 'row', gap: 10, padding: 12, borderTopWidth: StyleSheet.hairlineWidth },
  btn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 10 },
  btnTxt: { fontSize: 13, fontWeight: '700' },
});

// ── Main Screen ────────────────────────────────────────────────────────────
export default function UserManagementScreen() {
  const colors  = useColors();
  const insets  = useSafeAreaInsets();
  const { user } = useAuth();
  const role = user?.role ?? 'gramsevak';
  const cfg = ROLE_CONFIG[role];

  const [users,   setUsers]   = useState<SubUserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter,  setFilter]  = useState<'all' | 'active' | 'inactive'>('all');

  // Add modal
  const [addModal,  setAddModal]  = useState(false);
  const [form,      setForm]      = useState(emptyForm());
  const [saving,    setSaving]    = useState(false);
  const [showPw,    setShowPw]    = useState(false);

  // Change-password modal
  const [pwModal,   setPwModal]   = useState(false);
  const [pwTarget,  setPwTarget]  = useState<SubUserRecord | null>(null);
  const [newPw,     setNewPw]     = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showNewPw, setShowNewPw] = useState(false);

  if (!cfg) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <MaterialCommunityIcons name="account-off-outline" size={48} color={colors.mutedForeground} />
        <Text style={{ color: colors.mutedForeground, marginTop: 8 }}>
          आपल्या भूमिकेला युजर व्यवस्थापन उपलब्ध नाही.
        </Text>
        <TouchableOpacity onPress={() => router.back()} style={{ marginTop: 16 }}>
          <Text style={{ color: colors.primary, fontWeight: '700' }}>← मागे जा</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ── Load ────────────────────────────────────────────────────────────────
  const load = useCallback(async () => {
    setLoading(true);
    const filter_: Record<string, string | undefined> = {};
    if (role === 'district_officer') filter_.districtName = user?.districtName;
    if (role === 'taluka_officer')   { filter_.districtName = user?.districtName; filter_.talukaName = user?.talukaName; }
    const list = await getSubUsers(cfg.targetRole, filter_);
    setUsers(list);
    setLoading(false);
  }, [role, user, cfg]);

  useEffect(() => { load(); }, [load]);

  const filtered = users.filter(r =>
    filter === 'all' ? true : r.user.status === filter
  );

  // ── Toggle status ──────────────────────────────────────────────────────
  const handleToggle = (rec: SubUserRecord) => {
    const newStatus = rec.user.status === 'active' ? 'inactive' : 'active';
    Alert.alert(
      `युजर ${newStatus === 'active' ? 'सुरू' : 'बंद'} करा`,
      `${rec.user.name} यांचे खाते ${newStatus === 'active' ? 'सुरू' : 'बंद'} करायचे का?`,
      [
        { text: 'रद्द करा', style: 'cancel' },
        {
          text: 'होय',
          style: newStatus === 'inactive' ? 'destructive' : 'default',
          onPress: async () => {
            await updateSubUserStatus(rec.loginId, newStatus);
            await load();
          },
        },
      ],
    );
  };

  // ── Change password ────────────────────────────────────────────────────
  const openPwModal = (rec: SubUserRecord) => {
    setPwTarget(rec);
    setNewPw('');
    setConfirmPw('');
    setShowNewPw(false);
    setPwModal(true);
  };

  const handleSavePw = async () => {
    if (!newPw || newPw.length < 4) { Alert.alert('त्रुटी', 'पासवर्ड किमान ४ अंकी असावा.'); return; }
    if (newPw !== confirmPw)         { Alert.alert('त्रुटी', 'पासवर्ड जुळत नाहीत.'); return; }
    await updateSubUserPassword(pwTarget!.loginId, newPw);
    setPwModal(false);
    Alert.alert('यशस्वी', `${pwTarget!.user.name} यांचा पासवर्ड बदलला.`);
  };

  // ── Add new user ───────────────────────────────────────────────────────
  const handleAdd = async () => {
    if (!form.name.trim())   { Alert.alert('त्रुटी', 'नाव आवश्यक.'); return; }
    if (!form.userId.trim()) { Alert.alert('त्रुटी', 'युजर ID आवश्यक.'); return; }
    if (!form.password.trim() || form.password.length < 4) {
      Alert.alert('त्रुटी', 'पासवर्ड किमान ४ अंकी असावा.'); return;
    }
    if (!form.unitValue.trim()) {
      Alert.alert('त्रुटी', `${cfg.unitLabel.replace(' *', '')} आवश्यक आहे.`); return;
    }

    // ── Limit check ──────────────────────────────────────────────────────
    const sameUnit = users.filter(r => {
      const val = cfg.unitField === 'gramPanchayatName'
        ? r.user.gramPanchayatName
        : cfg.unitField === 'talukaName'
          ? r.user.talukaName
          : r.user.districtName;
      return val?.toLowerCase() === form.unitValue.trim().toLowerCase();
    });
    if (sameUnit.length >= cfg.maxPerUnit) {
      Alert.alert(
        'मर्यादा ओलांडली',
        `"${form.unitValue.trim()}" साठी जास्तीत जास्त ${cfg.maxPerUnit} युजर${cfg.maxPerUnit === 1 ? '' : 'च'} बनवता येतात.\n\nआधीचे युजर: ${sameUnit.map(r => r.loginId).join(', ')}`,
      );
      return;
    }

    setSaving(true);
    try {
      // Build the new User object
      const newUser: User = {
        id: form.userId.trim().toLowerCase(),
        name: form.name.trim(),
        role: cfg.targetRole,
        email: form.email.trim(),
        mobile: form.mobile.trim(),
        designation: form.designation.trim() || (ROLE_COLORS[cfg.targetRole]?.label ?? ''),
        joiningDate: new Date().toISOString().split('T')[0],
        status: 'active',
        gramPanchayatId:   cfg.targetRole === 'gramsevak' ? generateId() : '',
        gramPanchayatName: cfg.targetRole === 'gramsevak' ? form.unitValue.trim() : (user?.gramPanchayatName ?? ''),
        districtName: cfg.targetRole === 'district_officer'
          ? form.unitValue.trim()
          : (user?.districtName ?? ''),
        talukaName: cfg.targetRole === 'taluka_officer'
          ? form.unitValue.trim()
          : cfg.targetRole === 'gramsevak'
            ? (user?.talukaName ?? '')
            : '',
        createdBy: user?.id ?? '',
      };

      const result = await createSubUser(form.userId.trim().toLowerCase(), form.password.trim(), newUser);
      if (!result.success) {
        Alert.alert('त्रुटी', result.message ?? 'युजर तयार करता आला नाही.');
        return;
      }

      setAddModal(false);
      setForm(emptyForm());
      await load();
      Alert.alert(
        '✅ युजर तयार झाला',
        `नाव: ${newUser.name}\nलॉगिन ID: ${newUser.id}\nपासवर्ड: ${form.password.trim()}\n\nहे credentials त्यांना द्या.`,
      );
    } finally {
      setSaving(false);
    }
  };

  const topPad = Platform.OS === 'web' ? 67 : insets.top;
  const activeCount   = users.filter(r => r.user.status === 'active').length;
  const inactiveCount = users.filter(r => r.user.status === 'inactive').length;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: cfg.headerColor, paddingTop: topPad + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#fff" />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.hTitle}>{cfg.title}</Text>
          <Text style={styles.hSub}>{cfg.limitLabel} — जास्तीत जास्त {cfg.maxPerUnit} युजर</Text>
        </View>
      </View>

      {/* Summary bar */}
      <View style={[styles.summaryBar, { backgroundColor: cfg.headerColor }]}>
        <SummaryItem n={activeCount}   label="सक्रिय" />
        <View style={styles.summarySep} />
        <SummaryItem n={inactiveCount} label="निष्क्रिय" />
        <View style={styles.summarySep} />
        <SummaryItem n={users.length}  label="एकूण" />
      </View>

      {/* Filter + Add row */}
      <View style={[styles.filterRow, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        {(['all', 'active', 'inactive'] as const).map(f => (
          <TouchableOpacity
            key={f}
            style={[styles.chip, filter === f && { backgroundColor: cfg.headerColor }]}
            onPress={() => setFilter(f)}
          >
            <Text style={[styles.chipTxt, { color: filter === f ? '#fff' : colors.mutedForeground }]}>
              {f === 'all' ? 'सर्व' : f === 'active' ? 'सक्रिय' : 'निष्क्रिय'}
            </Text>
          </TouchableOpacity>
        ))}
        <View style={{ flex: 1 }} />
        <TouchableOpacity
          style={[styles.addBtn, { backgroundColor: cfg.headerColor }]}
          onPress={() => { setForm(emptyForm()); setShowPw(false); setAddModal(true); }}
        >
          <MaterialCommunityIcons name="account-plus-outline" size={18} color="#fff" />
          <Text style={styles.addBtnTxt}>नवीन युजर</Text>
        </TouchableOpacity>
      </View>

      {/* List */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={cfg.headerColor} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 80 }}
          showsVerticalScrollIndicator={false}
        >
          {filtered.length === 0 ? (
            <View style={[styles.emptyBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <MaterialCommunityIcons name="account-group-outline" size={40} color={colors.mutedForeground} />
              <Text style={[styles.emptyTxt, { color: colors.mutedForeground }]}>
                {filter === 'all'
                  ? 'अजून कोणताही युजर नाही. "नवीन युजर" बटण दाबून पहिला युजर तयार करा.'
                  : 'या फिल्टरसाठी कोणीही नाही.'}
              </Text>
            </View>
          ) : (
            filtered.map(r => (
              <SubUserCard
                key={r.loginId} rec={r} headerColor={cfg.headerColor} colors={colors}
                onToggle={handleToggle} onChangePw={openPwModal}
              />
            ))
          )}
        </ScrollView>
      )}

      {/* ── Add User Modal ─────────────────────────────────────────────── */}
      <Modal visible={addModal} transparent animationType="slide" onRequestClose={() => setAddModal(false)}>
        <View style={styles.overlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.card }]}>
            {/* Modal header */}
            <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
              <View style={[styles.modalTitleDot, { backgroundColor: cfg.headerColor }]} />
              <Text style={[styles.modalTitle, { color: colors.foreground }]}>
                नवीन {ROLE_COLORS[cfg.targetRole]?.label ?? 'युजर'} तयार करा
              </Text>
              <TouchableOpacity onPress={() => setAddModal(false)}>
                <MaterialCommunityIcons name="close" size={22} color={colors.mutedForeground} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: 16 }}>

              {/* Jurisdiction (dynamic label) */}
              <FormLabel label={cfg.unitLabel} color={colors.mutedForeground} />
              <TextInput
                style={[styles.inp, { backgroundColor: colors.input, borderColor: cfg.headerColor + '66', color: colors.foreground }]}
                placeholder={cfg.unitPlaceholder}
                placeholderTextColor={colors.mutedForeground}
                value={form.unitValue}
                onChangeText={v => setForm(f => ({ ...f, unitValue: v }))}
              />
              {/* Inherited district/taluka info */}
              {(role === 'district_officer' || role === 'taluka_officer') && (
                <View style={[styles.inheritBadge, { backgroundColor: colors.muted, borderColor: colors.border }]}>
                  <MaterialCommunityIcons name="link-variant" size={13} color={colors.mutedForeground} />
                  <Text style={[styles.inheritTxt, { color: colors.mutedForeground }]}>
                    {role === 'district_officer'
                      ? `जिल्हा: ${user?.districtName} (आपोआप सेट)`
                      : `${user?.districtName} · ${user?.talukaName} (आपोआप सेट)`}
                  </Text>
                </View>
              )}

              {/* Full name */}
              <FormLabel label="पूर्ण नाव *" color={colors.mutedForeground} />
              <TextInput
                style={[styles.inp, { backgroundColor: colors.input, borderColor: colors.border, color: colors.foreground }]}
                placeholder="उदा. राजेश पाटील"
                placeholderTextColor={colors.mutedForeground}
                value={form.name}
                onChangeText={v => setForm(f => ({ ...f, name: v }))}
              />

              {/* User ID */}
              <FormLabel label="युजर ID (लॉगिन साठी) *" color={colors.mutedForeground} />
              <TextInput
                style={[styles.inp, { backgroundColor: colors.input, borderColor: colors.border, color: colors.foreground }]}
                placeholder="उदा. dist_jalgaon1 (English, lowercase)"
                placeholderTextColor={colors.mutedForeground}
                autoCapitalize="none"
                value={form.userId}
                onChangeText={v => setForm(f => ({ ...f, userId: v.toLowerCase() }))}
              />

              {/* Password */}
              <FormLabel label="पासवर्ड *" color={colors.mutedForeground} />
              <View style={styles.pwRow}>
                <TextInput
                  style={[styles.pwInp, { backgroundColor: colors.input, borderColor: colors.border, color: colors.foreground }]}
                  placeholder="किमान ४ अंकी"
                  placeholderTextColor={colors.mutedForeground}
                  secureTextEntry={!showPw}
                  value={form.password}
                  onChangeText={v => setForm(f => ({ ...f, password: v }))}
                />
                <TouchableOpacity onPress={() => setShowPw(p => !p)} style={styles.eyeBtn}>
                  <MaterialCommunityIcons name={showPw ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.mutedForeground} />
                </TouchableOpacity>
              </View>

              {/* Mobile */}
              <FormLabel label="मोबाइल" color={colors.mutedForeground} />
              <TextInput
                style={[styles.inp, { backgroundColor: colors.input, borderColor: colors.border, color: colors.foreground }]}
                placeholder="१०-अंकी नंबर"
                placeholderTextColor={colors.mutedForeground}
                keyboardType="phone-pad" maxLength={10}
                value={form.mobile}
                onChangeText={v => setForm(f => ({ ...f, mobile: v }))}
              />

              {/* Designation */}
              <FormLabel label="पदनाम" color={colors.mutedForeground} />
              <TextInput
                style={[styles.inp, { backgroundColor: colors.input, borderColor: colors.border, color: colors.foreground }]}
                placeholder={ROLE_COLORS[cfg.targetRole]?.label ?? 'पद'}
                placeholderTextColor={colors.mutedForeground}
                value={form.designation}
                onChangeText={v => setForm(f => ({ ...f, designation: v }))}
              />

              {/* Limit note */}
              <View style={[styles.limitNote, { backgroundColor: `${cfg.headerColor}10`, borderColor: `${cfg.headerColor}40` }]}>
                <MaterialCommunityIcons name="information-outline" size={14} color={cfg.headerColor} />
                <Text style={[styles.limitNoteTxt, { color: cfg.headerColor }]}>
                  {cfg.limitLabel} जास्तीत जास्त {cfg.maxPerUnit} युजर बनवता येतात.
                </Text>
              </View>

              {/* Save btn */}
              <TouchableOpacity
                style={[styles.saveBtn, { backgroundColor: cfg.headerColor, opacity: saving ? 0.7 : 1 }]}
                onPress={handleAdd} disabled={saving} activeOpacity={0.8}
              >
                {saving
                  ? <ActivityIndicator size="small" color="#fff" />
                  : <MaterialCommunityIcons name="account-plus-outline" size={20} color="#fff" />}
                <Text style={styles.saveBtnTxt}>{saving ? 'तयार होत आहे…' : 'युजर तयार करा'}</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ── Change Password Modal ──────────────────────────────────────── */}
      <Modal visible={pwModal} transparent animationType="slide" onRequestClose={() => setPwModal(false)}>
        <View style={styles.overlay}>
          <View style={[styles.pwCard, { backgroundColor: colors.card }]}>
            <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.modalTitle, { color: colors.foreground }]}>
                पासवर्ड बदला — {pwTarget?.user.name}
              </Text>
              <TouchableOpacity onPress={() => setPwModal(false)}>
                <MaterialCommunityIcons name="close" size={22} color={colors.mutedForeground} />
              </TouchableOpacity>
            </View>
            <View style={{ padding: 16, gap: 12 }}>
              {/* New password */}
              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>नवीन पासवर्ड *</Text>
              <View style={styles.pwRow}>
                <TextInput
                  style={[styles.pwInp, { backgroundColor: colors.input, borderColor: colors.border, color: colors.foreground }]}
                  placeholder="किमान ४ अंकी"
                  placeholderTextColor={colors.mutedForeground}
                  secureTextEntry={!showNewPw}
                  value={newPw} onChangeText={setNewPw}
                />
                <TouchableOpacity onPress={() => setShowNewPw(p => !p)} style={styles.eyeBtn}>
                  <MaterialCommunityIcons name={showNewPw ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.mutedForeground} />
                </TouchableOpacity>
              </View>
              {/* Confirm */}
              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>पासवर्ड पुन्हा टाका *</Text>
              <TextInput
                style={[styles.inp, { backgroundColor: colors.input, borderColor: colors.border, color: colors.foreground }]}
                placeholder="पुन्हा तोच पासवर्ड"
                placeholderTextColor={colors.mutedForeground}
                secureTextEntry
                value={confirmPw} onChangeText={setConfirmPw}
              />
              {newPw && confirmPw && newPw !== confirmPw && (
                <Text style={{ color: '#C62828', fontSize: 12 }}>⚠ पासवर्ड जुळत नाहीत</Text>
              )}
              <TouchableOpacity
                style={[styles.saveBtn, { backgroundColor: '#1565C0' }]}
                onPress={handleSavePw} activeOpacity={0.8}
              >
                <MaterialCommunityIcons name="key-outline" size={20} color="#fff" />
                <Text style={styles.saveBtnTxt}>पासवर्ड जतन करा</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ── Helpers ────────────────────────────────────────────────────────────────
function SummaryItem({ n, label }: { n: number; label: string }) {
  return (
    <View style={styles.summaryItem}>
      <Text style={styles.summaryN}>{n}</Text>
      <Text style={styles.summaryLbl}>{label}</Text>
    </View>
  );
}
function FormLabel({ label, color }: { label: string; color: string }) {
  return <Text style={[styles.inputLabel, { color }]}>{label}</Text>;
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 14 },
  hTitle: { color: '#fff', fontSize: 18, fontWeight: '800' },
  hSub:   { color: 'rgba(255,255,255,0.8)', fontSize: 11, marginTop: 1 },

  summaryBar: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 24 },
  summaryItem: { flex: 1, alignItems: 'center' },
  summaryN:   { color: '#fff', fontSize: 22, fontWeight: '900' },
  summaryLbl: { color: 'rgba(255,255,255,0.75)', fontSize: 11, marginTop: 1 },
  summarySep: { width: 1, height: 30, backgroundColor: 'rgba(255,255,255,0.3)' },

  filterRow: { flexDirection: 'row', alignItems: 'center', padding: 10, borderBottomWidth: 1, gap: 6 },
  chip:    { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20 },
  chipTxt: { fontSize: 12, fontWeight: '700' },
  addBtn:  { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  addBtnTxt: { color: '#fff', fontSize: 13, fontWeight: '700' },

  emptyBox: { borderRadius: 14, borderWidth: 1, padding: 32, alignItems: 'center', gap: 10, marginTop: 8 },
  emptyTxt: { fontSize: 13, textAlign: 'center', lineHeight: 20 },

  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '90%', padding: 0 },
  pwCard:    { borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', padding: 16, borderBottomWidth: StyleSheet.hairlineWidth, gap: 10 },
  modalTitleDot: { width: 10, height: 10, borderRadius: 5 },
  modalTitle: { flex: 1, fontSize: 16, fontWeight: '800' },

  inheritBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 8, borderWidth: 1, padding: 8, marginBottom: 4 },
  inheritTxt:   { fontSize: 11, flex: 1 },

  inputLabel: { fontSize: 12, fontWeight: '600', marginBottom: 5, marginTop: 8, paddingHorizontal: 16 },
  inp: { marginHorizontal: 16, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, marginBottom: 2 },
  pwRow: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 16, marginBottom: 2 },
  pwInp: { flex: 1, borderWidth: 1, borderTopLeftRadius: 10, borderBottomLeftRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
  eyeBtn: { borderWidth: 1, borderLeftWidth: 0, borderTopRightRadius: 10, borderBottomRightRadius: 10, paddingHorizontal: 12, paddingVertical: 10 },

  limitNote: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginHorizontal: 16, borderRadius: 8, borderWidth: 1, padding: 10, marginVertical: 6 },
  limitNoteTxt: { flex: 1, fontSize: 12, lineHeight: 17 },

  saveBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginHorizontal: 16, marginTop: 8, paddingVertical: 14, borderRadius: 14 },
  saveBtnTxt: { color: '#fff', fontSize: 15, fontWeight: '700' },
});
