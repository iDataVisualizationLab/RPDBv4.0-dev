import { Stack } from 'expo-router';
import BackButton from '@/components/BackButton';

export default function ForensicLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: '#1e3a5f' },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '600' },
        headerLeft: () => <BackButton />,
      }}
    >
      <Stack.Screen name="browse" options={{ title: 'Forensic Evaluations' }} />
      <Stack.Screen name="detail" options={{ title: 'Section Details' }} />
    </Stack>
  );
}
