import { Stack } from 'expo-router';
import BackButton from '@/components/BackButton';

export default function GeneralLayout() {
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
        headerLeft: () => <BackButton />,
      }}
    >
      <Stack.Screen name="index" options={{ title: 'General' }} />
      <Stack.Screen name="pmis-overview" options={{ title: 'PMIS Overview' }} />
      <Stack.Screen name="lane-miles" options={{ title: 'Centerline Miles' }} />
      <Stack.Screen name="condition-analysis" options={{ title: 'Condition Analysis' }} />
      <Stack.Screen name="traffic-data" options={{ title: 'Traffic Data' }} />
      <Stack.Screen name="highway-heatmap" options={{ title: 'Highway Heatmap' }} />
    </Stack>
  );
}
