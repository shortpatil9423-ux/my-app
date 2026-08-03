import React from 'react';
import { Platform, StyleSheet } from 'react-native';
import { useColors } from '@/hooks/useColors';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import M from '@/constants/marathi';

function TabIcon({ name, color, size }: { name: string; color: string; size: number }) {
  return <MaterialCommunityIcons name={name as any} size={size} color={color} />;
}

export default function TabLayout() {
  const colors = useColors();
  const { user } = useAuth();
  const role = user?.role ?? 'citizen';

  // Spec §12 Employee + §14 Citizen can search property; citizen sees view-only
  const showSearch    = role === 'employee' || role === 'gramsevak' || role === 'citizen';
  const showApprove   = role === 'gramsevak' || role === 'super_admin';
  // Spec §9/§10 District/Taluka officer can VIEW collection records
  const showHistory   = role === 'employee' || role === 'gramsevak' || role === 'citizen'
                      || role === 'sarpanch' || role === 'district_officer' || role === 'taluka_officer';
  const showReports   = role === 'gramsevak' || role === 'district_officer' || role === 'taluka_officer'
                      || role === 'super_admin' || role === 'sarpanch';
  // Spec §16 Citizen bottom nav: Home, Property, Receipts, Complaint, Profile
  const showComplaints = role === 'citizen' || role === 'gramsevak';

  const isWeb = Platform.OS === 'web';

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.mutedForeground,
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: isWeb ? 84 : 60,
          paddingBottom: isWeb ? 34 : 6,
          paddingTop: 6,
          elevation: 0,
          shadowOpacity: 0,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: M.dashboard,
          tabBarIcon: ({ color }) => <TabIcon name="view-dashboard-outline" color={color} size={24} />,
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          // Citizen sees "मालमत्ता"; employee/gramsevak see "शोधा"
          title: role === 'citizen' ? 'मालमत्ता' : M.search,
          href: showSearch ? undefined : null,
          tabBarIcon: ({ color }) => (
            <TabIcon name={role === 'citizen' ? 'home-search-outline' : 'magnify'} color={color} size={24} />
          ),
        }}
      />
      <Tabs.Screen
        name="approve"
        options={{
          title: M.approve,
          href: showApprove ? undefined : null,
          tabBarIcon: ({ color }) => <TabIcon name="check-circle-outline" color={color} size={24} />,
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          // Citizen sees "पावत्या"; others see "इतिहास"
          title: role === 'citizen' ? 'पावत्या' : M.history,
          href: showHistory ? undefined : null,
          tabBarIcon: ({ color }) => (
            <TabIcon name={role === 'citizen' ? 'receipt-text-outline' : 'history'} color={color} size={24} />
          ),
        }}
      />
      <Tabs.Screen
        name="complaints"
        options={{
          title: M.complaints,
          href: showComplaints ? undefined : null,
          tabBarIcon: ({ color }) => <TabIcon name="comment-text-outline" color={color} size={24} />,
        }}
      />
      <Tabs.Screen
        name="reports"
        options={{
          title: M.reports,
          href: showReports ? undefined : null,
          tabBarIcon: ({ color }) => <TabIcon name="chart-bar" color={color} size={24} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: M.profile,
          tabBarIcon: ({ color }) => <TabIcon name="account-circle-outline" color={color} size={24} />,
        }}
      />
    </Tabs>
  );
}
