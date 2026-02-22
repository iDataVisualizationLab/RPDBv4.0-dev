import { Stack } from 'expo-router';
import BackButton from '@/components/BackButton';

export default function TxDOTLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: '#1e3a5f' },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '600' },
        headerLeft: () => <BackButton />,
      }}
    >
      <Stack.Screen name="specifications" options={{ title: 'TxDOT Documents' }} />
    </Stack>
  );
}
