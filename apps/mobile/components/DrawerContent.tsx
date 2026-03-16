import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
} from 'react-native';
import { DrawerContentScrollView } from '@react-navigation/drawer';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/services/auth';

interface MenuItem {
  id: string;
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  route?: string;
  children?: { id: string; title: string; route: string }[];
}

const menuItems: MenuItem[] = [
  {
    id: 'home',
    title: 'Home',
    icon: 'home',
    route: '/(drawer)/home',
  },
  {
    id: 'general',
    title: 'General',
    icon: 'document-text',
    children: [
      { id: 'lane-miles', title: 'Centerline Miles', route: '/(drawer)/general/lane-miles' },
      { id: 'pmis-overview', title: 'PMIS Overview', route: '/(drawer)/general/pmis-overview' },
      { id: 'traffic-data', title: 'Traffic Data', route: '/(drawer)/general/traffic-data' },
      { id: 'highway-heatmap', title: 'Highway Heatmap', route: '/(drawer)/general/highway-heatmap' },
    ],
  },
  {
    id: 'level1',
    title: 'Level 1 Sections',
    icon: 'layers',
    children: [
      { id: 'l1-browse', title: 'Browse Sections', route: '/(drawer)/level1/browse' },
      { id: 'l1-search', title: 'Search', route: '/(drawer)/level1/search' },
    ],
  },
  {
    id: 'special',
    title: 'Special Sections',
    icon: 'star',
    children: [
      { id: 'sp-browse', title: 'Browse Sections', route: '/(drawer)/special/browse' },
      { id: 'sp-search', title: 'Search', route: '/(drawer)/special/search' },
    ],
  },
  {
    id: 'experimental',
    title: 'Experimental Sections',
    icon: 'flask',
    children: [
      { id: 'exp-browse', title: 'Browse Sections', route: '/(drawer)/experimental/browse' },
      { id: 'exp-search', title: 'Search', route: '/(drawer)/experimental/search' },
    ],
  },
  {
    id: 'forensic',
    title: 'Forensic Evaluations',
    icon: 'search',
    route: '/(drawer)/forensic',
  },
  {
    id: 'txdot',
    title: 'TxDOT Documents',
    icon: 'folder-open',
    route: '/(drawer)/txdot/specifications',
  },
  {
    id: 'settings',
    title: 'Settings',
    icon: 'settings',
    route: '/(drawer)/settings',
  },
];

export default function DrawerContent(props: any) {
  const router = useRouter();
  const { user, logout } = useAuth();
  const [expandedItems, setExpandedItems] = useState<string[]>(['home']);

  const toggleExpand = (id: string) => {
    setExpandedItems((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleNavigation = (route: string) => {
    router.push(route as any);
    props.navigation.closeDrawer();
  };

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.logoContainer}>
          <Image 
            source={require('@/assets/rpdb-logo.png')} 
            style={styles.logoImage}
            resizeMode="contain"
          />
          <Text style={styles.appName}>RPDB v3.7</Text>
        </View>
      </View>

      {/* Menu Items */}
      <ScrollView style={styles.menuContainer} showsVerticalScrollIndicator={false}>
        {menuItems.map((item) => (
          <View key={item.id}>
            <TouchableOpacity
              style={[
                styles.menuItem,
                expandedItems.includes(item.id) && item.children && styles.menuItemExpanded,
              ]}
              onPress={() => {
                if (item.children) {
                  toggleExpand(item.id);
                } else if (item.route) {
                  handleNavigation(item.route);
                }
              }}
              activeOpacity={0.7}
            >
              <View style={styles.menuItemLeft}>
                <Ionicons name={item.icon} size={20} color="#374151" />
                <Text style={styles.menuItemText}>{item.title}</Text>
              </View>
              {item.children && (
                <Ionicons
                  name={expandedItems.includes(item.id) ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color="#9ca3af"
                />
              )}
            </TouchableOpacity>

            {/* Expandable Children */}
            {item.children && expandedItems.includes(item.id) && (
              <View style={styles.subMenu}>
                {item.children.map((child) => (
                  <TouchableOpacity
                    key={child.id}
                    style={styles.subMenuItem}
                    onPress={() => handleNavigation(child.route)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.subMenuItemText}>{child.title}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        ))}
      </ScrollView>

      {/* Footer - User Info */}
      <View style={styles.footer}>
        <View style={styles.userInfo}>
          <View style={styles.avatar}>
            <Ionicons name="person" size={20} color="#fff" />
          </View>
          <View style={styles.userDetails}>
            <Text style={styles.userName}>{user?.username || 'Guest'}</Text>
            <Text style={styles.userEmail}>{user?.email || 'Not logged in'}</Text>
          </View>
        </View>
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={20} color="#ef4444" />
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    paddingTop: 44,
    paddingBottom: 16,
    paddingHorizontal: 16,
    backgroundColor: '#1e3a5f',
  },
  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoImage: {
    width: 40,
    height: 40,
    borderRadius: 8,
  },
  appName: {
    marginLeft: 10,
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
  },
  menuContainer: {
    flex: 1,
    paddingTop: 10,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  menuItemExpanded: {
    backgroundColor: '#f9fafb',
  },
  menuItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  menuItemText: {
    marginLeft: 10,
    fontSize: 14,
    fontWeight: '500',
    color: '#374151',
  },
  subMenu: {
    backgroundColor: '#f9fafb',
    paddingLeft: 44,
  },
  subMenuItem: {
    paddingVertical: 10,
    paddingRight: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  subMenuItemText: {
    fontSize: 13,
    color: '#6b7280',
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#3b82f6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  userDetails: {
    marginLeft: 10,
    flex: 1,
  },
  userName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
  },
  userEmail: {
    fontSize: 12,
    color: '#6b7280',
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
  },
  logoutText: {
    marginLeft: 8,
    fontSize: 14,
    color: '#ef4444',
    fontWeight: '500',
  },
});
