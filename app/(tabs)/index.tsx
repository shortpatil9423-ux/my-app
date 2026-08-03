import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  RefreshControl, Platform, ActivityIndicator,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/contexts/AuthContext';
import { getDashboardStats, getTransactions, formatCurrency } from '@/lib/storage';
import {
  getGPsForTaluka, JALGAON_TALUKAS, getDistrictStats,
  type GPSummary, type TalukaSummary,
} from '@/lib/gpSummary';
import { DashboardCard, QuickAction } from '@/components/DashboardCard';
import { TransactionItem } from '@/components/TransactionItem';
import { GramsevakDrawer } from '@/components/GramsevakDrawer';
import M from '@/constants/marathi';
import type { DashboardStats, Transaction } from '@/types';

const ROLE_LABELS: Record<string, string> = {
  super_admin: M.superAdmin,
  district_officer: M.districtOfficer,
  taluka_officer: M.talukaOfficer,
  gramsevak: M.gramsevak,
  employee: M.employee,
  sarpanch: M.sarpanch,
  citizen: M.citizen,
};

// ── GP row for taluka dashboard ────────────────────────────────────────────
function GPRow({ gp, colors }: { gp: GPSummary; colors: any }) {
  const pct = gp.recoveryPercent;
  const barColor = pct >= 70 ? colors.success : pct >= 45 ? colors.warning : colors.danger;
  return (
    <View style={[gpStyles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={gpStyles.topRow}>
        <View style={gpStyles.nameCol}>
          <Text style={[gpStyles.name, { color: colors.foreground }]}>{gp.name}</Text>
          <Text style={[gpStyles.meta, { color: colors.mutedForeground }]}>
            {gp.totalProperties} मालमत्ता · {gp.activeEmployees} कर्मचारी
          </Text>
        </View>
        <View style={gpStyles.rightCol}>
          <Text style={[gpStyles.pct, { color: barColor }]}>{pct}%</Text>
          {gp.pendingApprovals > 0 && (
            <View style={[gpStyles.badge, { backgroundColor: colors.warningBg }]}>
              <Text style={[gpStyles.badgeText, { color: colors.warning }]}>{gp.pendingApprovals} प्रलंबित</Text>
            </View>
          )}
        </View>
      </View>
      {/* Progress bar */}
      <View style={[gpStyles.barBg, { backgroundColor: colors.muted }]}>
        <View style={[gpStyles.barFill, { width: `${pct}%`, backgroundColor: barColor }]} />
      </View>
      <View style={gpStyles.amtRow}>
        <Text style={[gpStyles.amtText, { color: colors.success }]}>
          वसूल: {formatCurrency(gp.totalCollected)}
        </Text>
        <Text style={[gpStyles.amtText, { color: colors.danger }]}>
          बाकी: {formatCurrency(gp.pendingAmount)}
        </Text>
      </View>
    </View>
  );
}

// ── Taluka row for district dashboard ─────────────────────────────────────
function TalukaRow({
  taluka, colors, onPress,
}: { taluka: TalukaSummary; colors: any; onPress: () => void }) {
  const pct = taluka.recoveryPercent;
  const barColor = pct >= 70 ? colors.success : pct >= 45 ? colors.warning : colors.danger;
  return (
    <TouchableOpacity
      style={[gpStyles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
      onPress={onPress}
      activeOpacity={0.78}
    >
      <View style={gpStyles.topRow}>
        <View style={gpStyles.nameCol}>
          <Text style={[gpStyles.name, { color: colors.foreground }]}>{taluka.name} तालुका</Text>
          <Text style={[gpStyles.meta, { color: colors.mutedForeground }]}>
            {taluka.totalGPs} GP · {taluka.totalProperties.toLocaleString('en-IN')} मालमत्ता
          </Text>
        </View>
        <View style={gpStyles.rightCol}>
          <Text style={[gpStyles.pct, { color: barColor }]}>{pct}%</Text>
          {taluka.pendingApprovals > 0 && (
            <View style={[gpStyles.badge, { backgroundColor: colors.warningBg }]}>
              <Text style={[gpStyles.badgeText, { color: colors.warning }]}>{taluka.pendingApprovals} प्रलंबित</Text>
            </View>
          )}
        </View>
      </View>
      <View style={[gpStyles.barBg, { backgroundColor: colors.muted }]}>
        <View style={[gpStyles.barFill, { width: `${pct}%`, backgroundColor: barColor }]} />
      </View>
      <View style={gpStyles.amtRow}>
        <Text style={[gpStyles.amtText, { color: colors.success }]}>
          वसूल: {formatCurrency(taluka.totalCollected)}
        </Text>
        <Text style={[gpStyles.amtText, { color: colors.danger }]}>
          बाकी: {formatCurrency(taluka.pendingAmount)}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const gpStyles = StyleSheet.create({
  card: { borderRadius: 12, borderWidth: 1, padding: 14, marginBottom: 10, gap: 8 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  nameCol: { flex: 1, gap: 2 },
  name: { fontSize: 15, fontWeight: '700' },
  meta: { fontSize: 12 },
  rightCol: { alignItems: 'flex-end', gap: 4 },
  pct: { fontSize: 20, fontWeight: '800' },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 20 },
  badgeText: { fontSize: 11, fontWeight: '600' },
  barBg: { height: 6, borderRadius: 3, overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3 },
  amtRow: { flexDirection: 'row', justifyContent: 'space-between' },
  amtText: { fontSize: 12, fontWeight: '600' },
});

// ── Main dashboard ─────────────────────────────────────────────────────────
export default function DashboardScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentTxns, setRecentTxns] = useState<Transaction[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selectedTaluka, setSelectedTaluka] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const load = useCallback(async () => {
    const [s, txns] = await Promise.all([getDashboardStats(), getTransactions()]);
    setStats(s);
    setRecentTxns(txns.slice(0, 5));
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const role = user?.role ?? 'citizen';
  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  const isDistrict = role === 'district_officer';
  const isTaluka = role === 'taluka_officer';
  const isHigher = isDistrict || isTaluka || role === 'super_admin';

  // GP list for taluka officer or drilled-down district view
  const gpList: GPSummary[] = isTaluka
    ? getGPsForTaluka(user?.talukaName ?? 'जामनेर')
    : selectedTaluka
    ? getGPsForTaluka(selectedTaluka)
    : [];

  const districtStats = getDistrictStats();

  if (loading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>{M.loading}</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* ── Header ── */}
      <View style={[styles.header, { backgroundColor: '#F57C00', paddingTop: topPad + 8 }]}>
        <View style={styles.headerContent}>
          {/* Hamburger — gramsevak only */}
          {role === 'gramsevak' && (
            <TouchableOpacity
              onPress={() => setDrawerOpen(true)}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              style={styles.hamburgerBtn}
            >
              <MaterialCommunityIcons name="menu" size={26} color="#fff" />
            </TouchableOpacity>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.headerGreeting}>नमस्कार,</Text>
            <Text style={styles.headerName}>{user?.name}</Text>
            <Text style={styles.headerGP}>{user?.gramPanchayatName}</Text>
          </View>
          <TouchableOpacity onPress={() => router.push('/(tabs)/profile')}>
            <View style={styles.avatarCircle}>
              <MaterialCommunityIcons name="account" size={20} color="#F57C00" />
            </View>
          </TouchableOpacity>
        </View>
        <View style={styles.roleBadge}>
          <MaterialCommunityIcons name="shield-account-outline" size={13} color="rgba(255,255,255,0.9)" />
          <Text style={styles.roleBadgeText}>{ROLE_LABELS[role] ?? role}</Text>
          <Text style={styles.roleSep}>·</Text>
          <Text style={styles.roleBadgeText}>{user?.districtName}{user?.talukaName ? ` · ${user.talukaName}` : ''}</Text>
        </View>
      </View>

      {/* Left-side drawer — gramsevak only */}
      {role === 'gramsevak' && (
        <GramsevakDrawer
          visible={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          pendingApprovals={stats?.pendingVerification ?? 0}
          pendingComplaints={stats?.pendingComplaints ?? 0}
        />
      )}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: insets.bottom + 80 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#F57C00']} tintColor="#F57C00" />}
        showsVerticalScrollIndicator={false}
      >

        {/* ══════════════════════════════════════════
            DISTRICT OFFICER DASHBOARD
        ══════════════════════════════════════════ */}
        {isDistrict && (
          <>
            {/* District-level summary cards */}
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>जिल्हा सारांश — {user?.districtName}</Text>
              <View style={styles.statsGrid}>
                <DashboardCard label="एकूण तालुके" value={String(districtStats.totalTalukas)} icon="city-variant-outline" color="#6A1B9A" bgColor="#F3E5F5" />
                <DashboardCard label="एकूण GP" value={String(districtStats.totalGPs)} icon="home-city-outline" color={colors.info} bgColor={colors.infoBg} />
              </View>
              <View style={styles.statsGrid}>
                <DashboardCard label="एकूण मालमत्ता" value={districtStats.totalProperties.toLocaleString('en-IN')} icon="domain" color={colors.primary} bgColor={colors.accent} />
                <DashboardCard label="वसुली टक्केवारी" value={`${districtStats.recoveryPercent}%`} icon="percent-outline" color={colors.success} bgColor={colors.successBg} />
              </View>
              <View style={styles.statsGrid}>
                <DashboardCard label="एकूण वसूल" value={formatCurrency(districtStats.totalCollected)} icon="currency-inr" color={colors.success} bgColor={colors.successBg} small />
                <DashboardCard label="एकूण थकबाकी" value={formatCurrency(districtStats.pendingAmount)} icon="alert-circle-outline" color={colors.danger} bgColor={colors.dangerBg} small />
                <DashboardCard label="प्रलंबित मंजुरी" value={String(districtStats.pendingApprovals)} icon="clock-alert-outline" color={colors.warning} bgColor={colors.warningBg} small />
              </View>
            </View>

            {/* Quick actions */}
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>जलद कृती</Text>
              <View style={styles.quickGrid}>
                <QuickAction label="रिपोर्ट पहा"      icon="chart-bar"                color={colors.primary} onPress={() => router.push('/(tabs)/reports')} />
                <QuickAction label="वसुली इतिहास"     icon="history"                  color={colors.info}    onPress={() => router.push('/(tabs)/history')} />
                <QuickAction label="युजर व्यवस्थापन"  icon="account-supervisor-outline" color="#1565C0"      onPress={() => router.push('/user-management')} />
              </View>
            </View>

            {/* Taluka-wise list */}
            <View style={styles.section}>
              <View style={styles.sectionRow}>
                <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>
                  {selectedTaluka ? `${selectedTaluka} तालुका — ग्रामपंचायती` : 'तालुकानिहाय वसुली'}
                </Text>
                {selectedTaluka && (
                  <TouchableOpacity onPress={() => setSelectedTaluka(null)}>
                    <Text style={[styles.seeAll, { color: colors.primary }]}>← मागे</Text>
                  </TouchableOpacity>
                )}
              </View>

              {selectedTaluka ? (
                /* Drilled down: show GPs of selected taluka */
                gpList.length > 0 ? (
                  gpList.map(gp => <GPRow key={gp.id} gp={gp} colors={colors} />)
                ) : (
                  <View style={[styles.emptyBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>माहिती उपलब्ध नाही</Text>
                  </View>
                )
              ) : (
                /* District view: show taluka rows */
                JALGAON_TALUKAS.map(tal => (
                  <TalukaRow
                    key={tal.id}
                    taluka={tal}
                    colors={colors}
                    onPress={() => setSelectedTaluka(tal.name)}
                  />
                ))
              )}
            </View>
          </>
        )}

        {/* ══════════════════════════════════════════
            TALUKA OFFICER DASHBOARD
        ══════════════════════════════════════════ */}
        {isTaluka && (
          <>
            {/* Taluka summary cards */}
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>
                तालुका सारांश — {user?.talukaName}
              </Text>
              {(() => {
                const tal = JALGAON_TALUKAS.find(t => t.name === (user?.talukaName ?? 'जामनेर'));
                const collected = tal?.totalCollected ?? 0;
                const demand = tal?.totalDemand ?? 1;
                const pct = tal?.recoveryPercent ?? 0;
                return (
                  <>
                    <View style={styles.statsGrid}>
                      <DashboardCard label="एकूण GP" value={String(tal?.totalGPs ?? 0)} icon="home-city-outline" color={colors.info} bgColor={colors.infoBg} />
                      <DashboardCard label="वसुली %" value={`${pct}%`} icon="percent-outline" color={pct >= 70 ? colors.success : pct >= 45 ? colors.warning : colors.danger} bgColor={pct >= 70 ? colors.successBg : pct >= 45 ? colors.warningBg : colors.dangerBg} />
                    </View>
                    <View style={styles.statsGrid}>
                      <DashboardCard label="एकूण मालमत्ता" value={String(tal?.totalProperties ?? 0)} icon="domain" color={colors.primary} bgColor={colors.accent} small />
                      <DashboardCard label="वसूल रक्कम" value={formatCurrency(collected)} icon="currency-inr" color={colors.success} bgColor={colors.successBg} small />
                      <DashboardCard label="प्रलंबित मंजुरी" value={String(tal?.pendingApprovals ?? 0)} icon="clock-alert-outline" color={colors.warning} bgColor={colors.warningBg} small />
                    </View>
                  </>
                );
              })()}
            </View>

            {/* Quick actions */}
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>जलद कृती</Text>
              <View style={styles.quickGrid}>
                <QuickAction label="रिपोर्ट पहा"      icon="chart-bar"                  color={colors.primary} onPress={() => router.push('/(tabs)/reports')} />
                <QuickAction label="वसुली इतिहास"     icon="history"                    color={colors.info}    onPress={() => router.push('/(tabs)/history')} />
                <QuickAction label="युजर व्यवस्थापन"  icon="account-supervisor-outline"  color="#6A1B9A"       onPress={() => router.push('/user-management')} />
              </View>
            </View>

            {/* GP-wise list */}
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>
                ग्रामपंचायतनिहाय वसुली स्थिती
              </Text>
              {gpList.length > 0 ? (
                gpList.map(gp => <GPRow key={gp.id} gp={gp} colors={colors} />)
              ) : (
                <View style={[styles.emptyBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>माहिती उपलब्ध नाही</Text>
                </View>
              )}
            </View>
          </>
        )}

        {/* ══════════════════════════════════════════
            SUPER ADMIN DASHBOARD
        ══════════════════════════════════════════ */}
        {role === 'super_admin' && (
          <>
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>राज्य सारांश</Text>
              <View style={styles.statsGrid}>
                <DashboardCard label="एकूण जिल्हे" value="36" icon="map-outline" color="#6A1B9A" bgColor="#F3E5F5" />
                <DashboardCard label="एकूण तालुके" value="358" icon="city-variant-outline" color={colors.info} bgColor={colors.infoBg} />
              </View>
              <View style={styles.statsGrid}>
                <DashboardCard label="एकूण GP" value="27,920" icon="home-city-outline" color={colors.primary} bgColor={colors.accent} small />
                <DashboardCard label="वसुली %" value="58%" icon="percent-outline" color={colors.success} bgColor={colors.successBg} small />
                <DashboardCard label="प्रलंबित मंजुरी" value={String(districtStats.pendingApprovals)} icon="clock-alert-outline" color={colors.warning} bgColor={colors.warningBg} small />
              </View>
            </View>
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>जलद कृती</Text>
              <View style={styles.quickGrid}>
                <QuickAction label="रिपोर्ट पहा"      icon="chart-bar"                  color={colors.primary} onPress={() => router.push('/(tabs)/reports')} />
                <QuickAction label="वसुली इतिहास"     icon="history"                    color={colors.info}    onPress={() => router.push('/(tabs)/history')} />
                <QuickAction label="युजर व्यवस्थापन"  icon="account-supervisor-outline"  color="#6A1B9A"       onPress={() => router.push('/user-management')} />
              </View>
            </View>
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>जळगाव जिल्हा — तालुकानिहाय</Text>
              {JALGAON_TALUKAS.map(tal => (
                <TalukaRow key={tal.id} taluka={tal} colors={colors} onPress={() => {}} />
              ))}
            </View>
          </>
        )}

        {/* ══════════════════════════════════════════
            GRAMSEVAK DASHBOARD  (spec §11)
        ══════════════════════════════════════════ */}
        {role === 'gramsevak' && (
          <>
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>आजची स्थिती</Text>
              <View style={styles.statsGrid}>
                <DashboardCard label={M.todaysCollection} value={formatCurrency(stats?.todaysCollection ?? 0)} icon="currency-inr" color={colors.primary} bgColor={colors.accent} />
                <DashboardCard label={M.monthlyCollection} value={formatCurrency(stats?.monthlyCollection ?? 0)} icon="calendar-month-outline" color={colors.info} bgColor={colors.infoBg} />
              </View>
              <View style={styles.statsGrid}>
                <DashboardCard label={M.pendingVerification} value={String(stats?.pendingVerification ?? 0)} icon="clock-alert-outline" color={colors.warning} bgColor={colors.warningBg}
                  onPress={() => router.push('/(tabs)/approve')} />
                <DashboardCard label={M.approvedToday} value={String(stats?.approvedToday ?? 0)} icon="check-circle-outline" color={colors.success} bgColor={colors.successBg} />
              </View>
              <View style={styles.statsGrid}>
                <DashboardCard label={M.cashCollection}    value={formatCurrency(stats?.cashToday ?? 0)}        icon="cash"               color="#4CAF50" bgColor="#E8F5E9"   small />
                <DashboardCard label={M.qrCollection}      value={formatCurrency(stats?.qrToday ?? 0)}          icon="qrcode-scan"        color="#1565C0" bgColor="#E3F2FD"   small />
                <DashboardCard label={M.pendingComplaints} value={String(stats?.pendingComplaints ?? 0)}        icon="comment-alert-outline" color="#E65100" bgColor="#FBE9E7" small />
              </View>
            </View>
            {/* Gramsevak quick actions — spec §11 */}
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>जलद कृती</Text>
              <View style={styles.quickGrid}>
                <QuickAction label={M.collectTax}      icon="cash-plus"              color={colors.primary}  onPress={() => router.push('/(tabs)/search')} />
                <QuickAction label={M.pendingApproval} icon="check-decagram-outline" color={colors.warning}  onPress={() => router.push('/(tabs)/approve')} />
                <QuickAction label={M.viewReports}     icon="chart-bar"              color={colors.info}     onPress={() => router.push('/(tabs)/reports')} />
                <QuickAction label="नवीन मालमत्ता"     icon="home-plus-outline"      color="#2E7D32"         onPress={() => router.push('/add-property')} />
                <QuickAction label="कर दुरुस्ती"       icon="home-edit-outline"      color="#E65100"         onPress={() => router.push('/(tabs)/search')} />
                <QuickAction label="कर्मचारी"          icon="account-group-outline"  color="#6A1B9A"         onPress={() => router.push('/employee-management')} />
              </View>
            </View>
            <View style={styles.section}>
              <View style={styles.sectionRow}>
                <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>{M.recentTransactions}</Text>
                <TouchableOpacity onPress={() => router.push('/(tabs)/history')}>
                  <Text style={[styles.seeAll, { color: colors.primary }]}>सर्व पहा</Text>
                </TouchableOpacity>
              </View>
              {recentTxns.length === 0 ? (
                <View style={[styles.emptyBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <MaterialCommunityIcons name="receipt-text-outline" size={32} color={colors.mutedForeground} />
                  <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>{M.noTransactions}</Text>
                </View>
              ) : (
                recentTxns.map(tx => (
                  <TransactionItem key={tx.id} transaction={tx} onPress={() => router.push({ pathname: '/receipt', params: { id: tx.id } })} />
                ))
              )}
            </View>
          </>
        )}

        {/* ══════════════════════════════════════════
            EMPLOYEE DASHBOARD  (spec §12)
        ══════════════════════════════════════════ */}
        {role === 'employee' && (
          <>
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>आजची स्थिती</Text>
              <View style={styles.statsGrid}>
                <DashboardCard label={M.todaysCollection} value={formatCurrency(stats?.todaysCollection ?? 0)} icon="currency-inr" color={colors.primary} bgColor={colors.accent} />
                <DashboardCard label={M.monthlyCollection} value={formatCurrency(stats?.monthlyCollection ?? 0)} icon="calendar-month-outline" color={colors.info} bgColor={colors.infoBg} />
              </View>
              <View style={styles.statsGrid}>
                <DashboardCard label={M.cashCollection}    value={formatCurrency(stats?.cashToday ?? 0)}  icon="cash"               color="#4CAF50" bgColor="#E8F5E9"   small />
                <DashboardCard label={M.qrCollection}      value={formatCurrency(stats?.qrToday ?? 0)}    icon="qrcode-scan"        color="#1565C0" bgColor="#E3F2FD"   small />
                <DashboardCard label={M.pendingVerification} value={String(stats?.pendingVerification ?? 0)} icon="clock-alert-outline" color={colors.warning} bgColor={colors.warningBg} small />
              </View>
              <View style={styles.statsGrid}>
                <DashboardCard label={M.approvedToday}  value={String(stats?.approvedToday ?? 0)}  icon="check-circle-outline" color={colors.success} bgColor={colors.successBg} small />
                <DashboardCard label={M.rejectedToday}  value={String(stats?.rejectedToday ?? 0)}  icon="close-circle-outline" color={colors.danger}  bgColor={colors.dangerBg}  small />
                <DashboardCard label={M.totalProperties} value={String(stats?.totalProperties ?? 0)} icon="home-city-outline"   color={colors.info}   bgColor={colors.infoBg}    small />
              </View>
            </View>
            {/* Employee quick actions — spec §12 */}
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>जलद कृती</Text>
              <View style={styles.quickGrid}>
                <QuickAction label={M.searchProperty} icon="magnify"       color={colors.primary}  onPress={() => router.push('/(tabs)/search')} />
                <QuickAction label={M.collectTax}     icon="cash-plus"     color={colors.success}  onPress={() => router.push('/(tabs)/search')} />
                <QuickAction label={M.history}        icon="history"        color={colors.info}     onPress={() => router.push('/(tabs)/history')} />
                <QuickAction label={M.viewReports}    icon="chart-bar"      color="#6A1B9A"         onPress={() => router.push('/(tabs)/reports')} />
              </View>
            </View>
            <View style={styles.section}>
              <View style={styles.sectionRow}>
                <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>{M.recentTransactions}</Text>
                <TouchableOpacity onPress={() => router.push('/(tabs)/history')}>
                  <Text style={[styles.seeAll, { color: colors.primary }]}>सर्व पहा</Text>
                </TouchableOpacity>
              </View>
              {recentTxns.length === 0 ? (
                <View style={[styles.emptyBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <MaterialCommunityIcons name="receipt-text-outline" size={32} color={colors.mutedForeground} />
                  <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>{M.noTransactions}</Text>
                </View>
              ) : (
                recentTxns.map(tx => (
                  <TransactionItem key={tx.id} transaction={tx} onPress={() => router.push({ pathname: '/receipt', params: { id: tx.id } })} />
                ))
              )}
            </View>
          </>
        )}

        {/* ══════════════════════════════════════════
            SARPANCH DASHBOARD  (spec §13 — Read Only)
        ══════════════════════════════════════════ */}
        {role === 'sarpanch' && (
          <>
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>ग्रामपंचायत सारांश</Text>
              <View style={styles.statsGrid}>
                <DashboardCard label={M.todaysCollection}   value={formatCurrency(stats?.todaysCollection ?? 0)}   icon="currency-inr"       color={colors.primary} bgColor={colors.accent} />
                <DashboardCard label={M.monthlyCollection}  value={formatCurrency(stats?.monthlyCollection ?? 0)}  icon="calendar-month-outline" color={colors.info}  bgColor={colors.infoBg} />
              </View>
              <View style={styles.statsGrid}>
                <DashboardCard label={M.yearlyCollection}   value={formatCurrency(stats?.yearlyCollection ?? 0)}   icon="chart-timeline-variant" color="#6A1B9A" bgColor="#F3E5F5" />
                <DashboardCard label={M.totalRecovery}      value={`${stats?.recoveryPercent ?? 0}%`}              icon="percent-outline"    color={colors.success} bgColor={colors.successBg} />
              </View>
              <View style={styles.statsGrid}>
                <DashboardCard label={M.totalProperties}    value={String(stats?.totalProperties ?? 0)}            icon="home-city-outline"  color={colors.info}    bgColor={colors.infoBg}    small />
                <DashboardCard label={M.pendingVerification} value={String(stats?.pendingVerification ?? 0)}       icon="clock-alert-outline" color={colors.warning} bgColor={colors.warningBg} small />
                <DashboardCard label={M.pendingComplaints}  value={String(stats?.pendingComplaints ?? 0)}          icon="comment-alert-outline" color="#E65100"      bgColor="#FBE9E7"           small />
              </View>
            </View>

            {/* Top Employee & Top Defaulter — spec §13 */}
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>कामगिरी</Text>
              {/* Top Employee */}
              <View style={[styles.rankCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={[styles.rankIcon, { backgroundColor: '#E8F5E9' }]}>
                  <MaterialCommunityIcons name="trophy-outline" size={22} color="#2E7D32" />
                </View>
                <View style={styles.rankText}>
                  <Text style={[styles.rankLabel, { color: colors.mutedForeground }]}>सर्वोत्तम कर्मचारी</Text>
                  <Text style={[styles.rankName, { color: colors.foreground }]}>सुनील शिंदे</Text>
                  <Text style={[styles.rankMeta, { color: colors.success }]}>एकूण वसुली: ₹6,060</Text>
                </View>
                <View style={[styles.rankBadge, { backgroundColor: '#E8F5E9' }]}>
                  <Text style={[styles.rankBadgeText, { color: '#2E7D32' }]}>#1</Text>
                </View>
              </View>
              {/* Top Defaulter */}
              <View style={[styles.rankCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={[styles.rankIcon, { backgroundColor: '#FFEBEE' }]}>
                  <MaterialCommunityIcons name="alert-circle-outline" size={22} color="#C62828" />
                </View>
                <View style={styles.rankText}>
                  <Text style={[styles.rankLabel, { color: colors.mutedForeground }]}>सर्वाधिक थकबाकी</Text>
                  <Text style={[styles.rankName, { color: colors.foreground }]}>लता मोरे</Text>
                  <Text style={[styles.rankMeta, { color: colors.danger }]}>थकबाकी: ₹7,350</Text>
                </View>
                <View style={[styles.rankBadge, { backgroundColor: '#FFEBEE' }]}>
                  <Text style={[styles.rankBadgeText, { color: '#C62828' }]}>⚠</Text>
                </View>
              </View>
            </View>

            {/* Sarpanch: read-only quick links */}
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>जलद दुवे</Text>
              <View style={styles.quickGrid}>
                <QuickAction label={M.viewReports} icon="chart-bar"   color={colors.primary} onPress={() => router.push('/(tabs)/reports')} />
                <QuickAction label={M.history}     icon="history"      color={colors.info}    onPress={() => router.push('/(tabs)/history')} />
              </View>
            </View>
          </>
        )}

        {/* ══════════════════════════════════════════
            CITIZEN DASHBOARD  (spec §14)
        ══════════════════════════════════════════ */}
        {role === 'citizen' && (
          <>
            {/* My property card */}
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>माझी मालमत्ता</Text>
              <TouchableOpacity
                style={[styles.propertyBanner, { backgroundColor: colors.card, borderColor: colors.border }]}
                onPress={() => router.push('/(tabs)/search')}
                activeOpacity={0.8}
              >
                <View style={[styles.propertyIconBox, { backgroundColor: colors.accent }]}>
                  <MaterialCommunityIcons name="home-city-outline" size={28} color={colors.primary} />
                </View>
                <View style={styles.propertyBannerText}>
                  <Text style={[styles.propertyBannerTitle, { color: colors.foreground }]}>PAH-001-2024</Text>
                  <Text style={[styles.propertyBannerDesc, { color: colors.mutedForeground }]}>रमेश जाधव · वार्ड १</Text>
                  <Text style={[styles.propertyBannerDesc, { color: colors.mutedForeground }]}>मु.पो. पाहलगाव</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={[styles.propertyBannerLabel, { color: colors.mutedForeground }]}>{M.pendingAmount}</Text>
                  <Text style={[styles.propertyBannerAmount, { color: colors.danger }]}>₹२,५२०</Text>
                  <MaterialCommunityIcons name="chevron-right" size={18} color={colors.mutedForeground} style={{ marginTop: 2 }} />
                </View>
              </TouchableOpacity>
            </View>

            {/* Citizen stats — spec §14 Cards */}
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>माझा आढावा</Text>
              <View style={styles.statsGrid}>
                <DashboardCard label="थकबाकी रक्कम" value="₹२,५२०" icon="alert-circle-outline" color={colors.danger}   bgColor={colors.dangerBg} />
                <DashboardCard label="एकूण भरणा"    value="₹२,४००" icon="check-circle-outline"  color={colors.success} bgColor={colors.successBg} />
              </View>
              <View style={styles.statsGrid}>
                <DashboardCard label="पावत्या"      value={String(recentTxns.length)} icon="receipt-text-outline"  color={colors.info}    bgColor={colors.infoBg}    small />
                <DashboardCard label="तक्रारी"      value="1"                          icon="comment-text-outline"  color="#E65100"        bgColor="#FBE9E7"          small />
                <DashboardCard label="सूचना"        value="2"                          icon="bell-outline"          color="#6A1B9A"        bgColor="#F3E5F5"          small />
              </View>
            </View>

            {/* Citizen quick actions — spec §14 Quick Actions */}
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>जलद कृती</Text>
              <View style={styles.quickGrid}>
                <QuickAction label="मालमत्ता पहा"    icon="home-search-outline"     color={colors.primary} onPress={() => router.push('/(tabs)/search')} />
                <QuickAction label="पावत्या पहा"     icon="receipt-text-outline"    color={colors.info}    onPress={() => router.push('/(tabs)/history')} />
                <QuickAction label="तक्रार दाखल करा" icon="comment-plus-outline"    color="#E65100"        onPress={() => router.push('/(tabs)/complaints')} />
                <QuickAction label={M.myProfile}      icon="account-circle-outline"  color="#6A1B9A"        onPress={() => router.push('/(tabs)/profile')} />
              </View>
            </View>

            {/* Recent payments */}
            <View style={styles.section}>
              <View style={styles.sectionRow}>
                <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>अलीकडील पेमेंट</Text>
                <TouchableOpacity onPress={() => router.push('/(tabs)/history')}>
                  <Text style={[styles.seeAll, { color: colors.primary }]}>सर्व पहा</Text>
                </TouchableOpacity>
              </View>
              {recentTxns.length === 0 ? (
                <View style={[styles.emptyBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <MaterialCommunityIcons name="receipt-text-outline" size={32} color={colors.mutedForeground} />
                  <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>{M.noTransactions}</Text>
                </View>
              ) : (
                recentTxns.slice(0, 3).map(tx => (
                  <TransactionItem key={tx.id} transaction={tx} onPress={() => router.push({ pathname: '/receipt', params: { id: tx.id } })} />
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { fontSize: 14 },
  header: { backgroundColor: '#F57C00', paddingHorizontal: 16, paddingBottom: 16 },
  headerContent: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 8, gap: 10 },
  hamburgerBtn: { paddingTop: 4, paddingRight: 4 },
  headerGreeting: { color: 'rgba(255,255,255,0.8)', fontSize: 13 },
  headerName: { color: '#fff', fontSize: 20, fontWeight: '800' },
  headerGP: { color: 'rgba(255,255,255,0.85)', fontSize: 13, marginTop: 2 },
  avatarCircle: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  roleBadge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  roleBadgeText: { color: 'rgba(255,255,255,0.9)', fontSize: 12 },
  roleSep: { color: 'rgba(255,255,255,0.5)', fontSize: 12 },
  scroll: { flex: 1 },
  section: { paddingHorizontal: 16, paddingTop: 16 },
  sectionTitle: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8 },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  seeAll: { fontSize: 13, fontWeight: '600' },
  statsGrid: { flexDirection: 'row', marginBottom: 2 },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  emptyBox: { borderRadius: 12, borderWidth: 1, padding: 32, alignItems: 'center', gap: 8 },
  emptyText: { fontSize: 14 },
  propertyBanner: { borderRadius: 12, borderWidth: 1, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  propertyIconBox: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  propertyBannerText: { flex: 1 },
  propertyBannerTitle: { fontSize: 16, fontWeight: '700' },
  propertyBannerDesc: { fontSize: 12, marginTop: 2 },
  propertyBannerLabel: { fontSize: 11, textAlign: 'right' },
  propertyBannerAmount: { fontSize: 18, fontWeight: '800', textAlign: 'right' },
  // Sarpanch rank cards
  rankCard: { flexDirection: 'row', alignItems: 'center', borderRadius: 12, borderWidth: 1, padding: 14, marginBottom: 10, gap: 12 },
  rankIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  rankText: { flex: 1, gap: 2 },
  rankLabel: { fontSize: 11, fontWeight: '600' },
  rankName: { fontSize: 15, fontWeight: '800' },
  rankMeta: { fontSize: 12, fontWeight: '600' },
  rankBadge: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  rankBadgeText: { fontSize: 16, fontWeight: '800' },
});
