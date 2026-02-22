import { View, Text, StyleSheet, TouchableOpacity, Switch, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/services/auth';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useMap } from '@/context/MapContext';
import { ThemedView, ThemedText, ThemedCard } from '@/components/themed';

export default function SettingsScreen() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const { isDarkMode, setIsDarkMode, theme } = useMap();
  const [notifications, setNotifications] = useState(true);

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  return (
    <ThemedView variant="surface" style={styles.container}>
      {/* User Section */}
      <ThemedCard bordered={false} style={styles.section}>
        <View style={styles.userCard}>
          <View style={styles.avatar}>
            <Ionicons name="person" size={32} color="#fff" />
          </View>
          <View style={styles.userInfo}>
            <ThemedText variant="primary" style={styles.userName}>{user?.username || 'Guest'}</ThemedText>
            <ThemedText variant="secondary" style={styles.userEmail}>{user?.email || 'Not logged in'}</ThemedText>
            <Text style={styles.userRole}>{user?.role || 'guest'}</Text>
          </View>
        </View>
      </ThemedCard>

      {/* Preferences */}
      <ThemedCard bordered={false} style={styles.section}>
        <ThemedText variant="secondary" style={styles.sectionTitle}>Preferences</ThemedText>
        <View style={[styles.settingItem, { borderBottomColor: theme.border }]}>
          <View style={styles.settingLeft}>
            <Ionicons name="moon" size={22} color={theme.textSecondary} />
            <ThemedText variant="primary" style={styles.settingText}>Dark Mode</ThemedText>
          </View>
          <Switch value={isDarkMode} onValueChange={setIsDarkMode} trackColor={{ true: '#2563eb' }} />
        </View>
        <View style={[styles.settingItem, { borderBottomColor: theme.border }]}>
          <View style={styles.settingLeft}>
            <Ionicons name="notifications" size={22} color={theme.textSecondary} />
            <ThemedText variant="primary" style={styles.settingText}>Notifications</ThemedText>
          </View>
          <Switch value={notifications} onValueChange={setNotifications} trackColor={{ true: '#2563eb' }} />
        </View>
      </ThemedCard>

      {/* About */}
      <ThemedCard bordered={false} style={styles.section}>
        <ThemedText variant="secondary" style={styles.sectionTitle}>About</ThemedText>
        <TouchableOpacity style={[styles.settingItem, { borderBottomColor: theme.border }]}>
          <View style={styles.settingLeft}>
            <Ionicons name="information-circle" size={22} color={theme.textSecondary} />
            <ThemedText variant="primary" style={styles.settingText}>App Version</ThemedText>
          </View>
          <ThemedText variant="secondary" style={styles.settingValue}>1.1</ThemedText>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.settingItem, { borderBottomColor: theme.border }]}>
          <View style={styles.settingLeft}>
            <Ionicons name="help-circle" size={22} color={theme.textSecondary} />
            <ThemedText variant="primary" style={styles.settingText}>Help & Support</ThemedText>
          </View>
          <Ionicons name="chevron-forward" size={20} color={theme.textTertiary} />
        </TouchableOpacity>
      </ThemedCard>

      {/* Logout */}
      <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
        <ThemedCard bordered={false} style={styles.logoutCard}>
          <Ionicons name="log-out-outline" size={22} color="#ef4444" />
          <Text style={styles.logoutText}>Logout</Text>
        </ThemedCard>
      </TouchableOpacity>

      <ThemedText variant="tertiary" style={styles.footer}>RPDB v3.7 - Texas Tech University</ThemedText>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  section: { marginTop: 16, paddingHorizontal: 16 },
  sectionTitle: { fontSize: 13, fontWeight: '600', paddingVertical: 12, textTransform: 'uppercase' },
  userCard: { flexDirection: 'row', alignItems: 'center', paddingVertical: 20 },
  avatar: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#2563eb', justifyContent: 'center', alignItems: 'center' },
  userInfo: { marginLeft: 16 },
  userName: { fontSize: 18, fontWeight: '600' },
  userEmail: { fontSize: 14, marginTop: 2 },
  userRole: { fontSize: 12, color: '#2563eb', marginTop: 4, textTransform: 'capitalize' },
  settingItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, borderBottomWidth: 1 },
  settingLeft: { flexDirection: 'row', alignItems: 'center' },
  settingText: { fontSize: 16, marginLeft: 12 },
  settingValue: { fontSize: 14 },
  logoutButton: { marginTop: 24, marginHorizontal: 16 },
  logoutCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14 },
  logoutText: { fontSize: 16, color: '#ef4444', fontWeight: '600', marginLeft: 8 },
  footer: { textAlign: 'center', fontSize: 12, marginTop: 24, marginBottom: 40 },
});
