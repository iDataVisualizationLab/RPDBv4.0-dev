import { Stack } from 'expo-router';
import { View, Text, StyleSheet, Image } from 'react-native';
import BackButton from '@/components/BackButton';

function HeaderTitle() {
  return (
    <View style={styles.headerTitle}>
      <Image 
        source={require('@/assets/rpdb-logo.png')}
        style={styles.headerLogo}
        resizeMode="contain"
      />
      <Text style={styles.headerText}>RPDB v3.7</Text>
    </View>
  );
}

export default function DrawerLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: {
          backgroundColor: '#1e3a5f',
        },
        headerTintColor: '#fff',
        headerTitleStyle: {
          fontWeight: '600',
        },
        headerTitle: () => <HeaderTitle />,
      }}
    >
      <Stack.Screen
        name="home"
        options={{
          title: 'Home',
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="general"
        options={{
          title: 'General',
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="level1"
        options={{
          title: 'Level 1 Sections',
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="special"
        options={{
          title: 'Special Sections',
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="experimental"
        options={{
          title: 'Experimental Sections',
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="forensic"
        options={{
          title: 'Forensic Evaluations',
          headerLeft: () => <BackButton />,
        }}
      />
      <Stack.Screen
        name="txdot"
        options={{
          title: 'TxDOT Documents',
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="settings"
        options={{
          title: 'Settings',
          headerLeft: () => <BackButton />,
        }}
      />
    </Stack>
  );
}

const styles = StyleSheet.create({
  headerTitle: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerLogo: {
    width: 40,
    height: 32,
    marginRight: 8,
  },
  headerText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
});
