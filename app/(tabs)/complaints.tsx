import React, { useState, useCallback } from 'react';
import {
  View, Text, FlatList, StyleSheet, TouchableOpacity,
  Platform, Modal, TextInput, Alert, ActivityIndicator,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/contexts/AuthContext';
import { getComplaints, saveComplaint, generateId } from '@/lib/storage';
import M from '@/constants/marathi';
import type { Complaint } from '@/types';

const CATEGORIES = [
  'कर चुकीचा आहे',
  'मालमत्ता माहिती चुकीची',
  'पावती मिळाली नाही',
  'UPI समस्या',
  'इतर',
];

const STATUS_COLORS: Record<string, { bg: string; text: string; label: string }> = {
  pending:  { bg: '#FFF3E0', text: '#E65100', label: 'प्रलंबित' },
  assigned: { bg: '#E3F2FD', text: '#1565C0', label: 'नियुक्त' },
  resolved: { bg: '#E8F5E9', text: '#2E7D32', label: 'निराकरण' },
  rejected: { bg: '#FFEBEE', text: '#C62828', label: 'नाकारलेले' },
};

export default function ComplaintsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const isCitizen = user?.role === 'citizen';

  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  const load = useCallback(async () => {
    const all = await getComplaints();
    // Citizen sees only their own complaints; gramsevak sees all
    const filtered = isCitizen
      ? all.filter(c => c.citizenId === user?.id)
      : all;
    setComplaints(filtered);
    setLoading(false);
  }, [isCitizen, user?.id]);

  React.useEffect(() => { load(); }, [load]);

  const handleSubmit = async () => {
    if (!subject.trim() || !description.trim()) {
      Alert.alert(M.error, M.fillAllFields);
      return;
    }
    setSubmitting(true);
    const newComplaint: Complaint = {
      id: generateId(),
      complaintNumber: `CMP-PAH-${String(complaints.length + 3).padStart(3, '0')}`,
      citizenId: user?.id ?? 'cit1',
      citizenName: user?.name ?? '',
      propertyNumber: 'PAH-001-2024',
      subject: selectedCategory ? `${selectedCategory}: ${subject}` : subject,
      description,
      status: 'pending',
      date: new Date().toISOString().split('T')[0],
    };
    await saveComplaint(newComplaint);
    await load();
    setShowModal(false);
    setSubject('');
    setDescription('');
    setSelectedCategory('');
    setSubmitting(false);
    Alert.alert(M.success, M.complaintSubmitted);
  };

  const renderItem = ({ item }: { item: Complaint }) => {
    const sc = STATUS_COLORS[item.status] ?? STATUS_COLORS.pending;
    return (
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.cardHeader}>
          <View style={styles.cardLeft}>
            <Text style={[styles.cmpNum, { color: colors.mutedForeground }]}>{item.complaintNumber}</Text>
            <Text style={[styles.subject, { color: colors.foreground }]} numberOfLines={2}>{item.subject}</Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: sc.bg }]}>
            <Text style={[styles.statusText, { color: sc.text }]}>{sc.label}</Text>
          </View>
        </View>
        <Text style={[styles.desc, { color: colors.mutedForeground }]} numberOfLines={2}>{item.description}</Text>
        <View style={styles.cardFooter}>
          <MaterialCommunityIcons name="calendar-outline" size={13} color={colors.mutedForeground} />
          <Text style={[styles.date, { color: colors.mutedForeground }]}>{item.date}</Text>
          {item.resolution && (
            <>
              <Text style={[styles.sep, { color: colors.mutedForeground }]}>·</Text>
              <Text style={[styles.resolution, { color: colors.success }]} numberOfLines={1}>✓ {item.resolution}</Text>
            </>
          )}
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.primary, paddingTop: topPad + 8 }]}>
        <View style={styles.headerRow}>
          <Text style={styles.headerTitle}>{M.complaints}</Text>
          {isCitizen && (
            <TouchableOpacity
              style={styles.addBtn}
              onPress={() => setShowModal(true)}
            >
              <MaterialCommunityIcons name="plus" size={20} color={colors.primary} />
            </TouchableOpacity>
          )}
        </View>
        <Text style={styles.headerSub}>
          {isCitizen ? 'आपल्या तक्रारी पहा व दाखल करा' : 'सर्व नागरिक तक्रारी'}
        </Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={complaints}
          keyExtractor={item => item.id}
          contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 80 }}
          renderItem={renderItem}
          ListEmptyComponent={
            <View style={[styles.emptyBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <MaterialCommunityIcons name="comment-text-outline" size={40} color={colors.mutedForeground} />
              <Text style={[styles.emptyTitle, { color: colors.foreground }]}>{M.noComplaints}</Text>
              {isCitizen && (
                <Text style={[styles.emptyDesc, { color: colors.mutedForeground }]}>
                  खालील + बटण दाबून नवीन तक्रार दाखल करा
                </Text>
              )}
            </View>
          }
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Citizen FAB */}
      {isCitizen && (
        <TouchableOpacity
          style={[styles.fab, { backgroundColor: colors.primary, bottom: insets.bottom + 80 }]}
          onPress={() => setShowModal(true)}
          activeOpacity={0.85}
        >
          <MaterialCommunityIcons name="plus" size={28} color="#fff" />
        </TouchableOpacity>
      )}

      {/* New complaint modal */}
      <Modal visible={showModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { backgroundColor: colors.card }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.foreground }]}>{M.newComplaint}</Text>
              <TouchableOpacity onPress={() => setShowModal(false)}>
                <MaterialCommunityIcons name="close" size={22} color={colors.mutedForeground} />
              </TouchableOpacity>
            </View>

            {/* Category chips */}
            <Text style={[styles.label, { color: colors.mutedForeground }]}>प्रकार निवडा</Text>
            <View style={styles.chips}>
              {CATEGORIES.map(cat => (
                <TouchableOpacity
                  key={cat}
                  style={[
                    styles.chip,
                    { borderColor: colors.border, backgroundColor: selectedCategory === cat ? colors.primary : colors.muted },
                  ]}
                  onPress={() => setSelectedCategory(selectedCategory === cat ? '' : cat)}
                >
                  <Text style={[styles.chipText, { color: selectedCategory === cat ? '#fff' : colors.foreground }]}>
                    {cat}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={[styles.label, { color: colors.mutedForeground }]}>{M.complaintSubject} *</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.input, borderColor: colors.border, color: colors.foreground }]}
              value={subject}
              onChangeText={setSubject}
              placeholder="तक्रारीचा विषय"
              placeholderTextColor={colors.mutedForeground}
              maxLength={80}
            />

            <Text style={[styles.label, { color: colors.mutedForeground }]}>{M.complaintDescription} *</Text>
            <TextInput
              style={[styles.input, styles.textarea, { backgroundColor: colors.input, borderColor: colors.border, color: colors.foreground }]}
              value={description}
              onChangeText={setDescription}
              placeholder="तक्रारीचे सविस्तर वर्णन लिहा..."
              placeholderTextColor={colors.mutedForeground}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              maxLength={500}
            />

            <TouchableOpacity
              style={[styles.submitBtn, { backgroundColor: colors.primary }]}
              onPress={handleSubmit}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <>
                  <MaterialCommunityIcons name="send-outline" size={18} color="#fff" />
                  <Text style={styles.submitBtnText}>{M.submitComplaint}</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { paddingHorizontal: 16, paddingBottom: 16, gap: 4 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerTitle: { color: '#fff', fontSize: 22, fontWeight: '800' },
  headerSub: { color: 'rgba(255,255,255,0.85)', fontSize: 13 },
  addBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },

  card: { borderRadius: 12, borderWidth: 1, padding: 14, marginBottom: 10, gap: 8 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  cardLeft: { flex: 1, gap: 4 },
  cmpNum: { fontSize: 11, fontWeight: '600' },
  subject: { fontSize: 14, fontWeight: '700', lineHeight: 20 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  statusText: { fontSize: 11, fontWeight: '700' },
  desc: { fontSize: 13, lineHeight: 19 },
  cardFooter: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  date: { fontSize: 12 },
  sep: { fontSize: 12 },
  resolution: { fontSize: 12, flex: 1 },

  emptyBox: { borderRadius: 12, borderWidth: 1, padding: 40, alignItems: 'center', gap: 10, marginTop: 20 },
  emptyTitle: { fontSize: 16, fontWeight: '700' },
  emptyDesc: { fontSize: 13, textAlign: 'center' },

  fab: { position: 'absolute', right: 20, width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', elevation: 4 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalBox: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 12, maxHeight: '90%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalTitle: { fontSize: 18, fontWeight: '800' },
  label: { fontSize: 12, fontWeight: '600', marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1 },
  chipText: { fontSize: 12, fontWeight: '600' },
  input: { borderRadius: 10, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
  textarea: { minHeight: 90 },
  submitBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 14, marginTop: 4 },
  submitBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
