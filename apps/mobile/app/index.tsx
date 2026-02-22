import { Redirect } from 'expo-router';
import { useAuth } from '@/services/auth';
import { View, ActivityIndicator, StyleSheet } from 'react-native';

export default function Index() {
  const { user, isLoading } = useAuth();

  console.log('Index - isLoading:', isLoading, 'user:', user);

  if (isLoading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  // If user is logged in (including guest), go to drawer
  if (user) {
    return <Redirect href="/(drawer)/home" />;
  }

  // Otherwise, go to login - user is null means not authenticated
  return <Redirect href="/login" />;
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
  },
});
