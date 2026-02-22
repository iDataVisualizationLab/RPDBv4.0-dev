import { Stack } from 'expo-router';
import BackButton from '@/components/BackButton';

export default function ExperimentalLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: '#1e3a5f' },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '600' },
        headerLeft: () => <BackButton />,
      }}
    >
      <Stack.Screen name="browse" options={{ title: 'Experimental Sections' }} />
      <Stack.Screen name="search" options={{ title: 'Search Sections' }} />
      <Stack.Screen name="detail" options={{ title: 'Section Details' }} />
    </Stack>
  );
}
