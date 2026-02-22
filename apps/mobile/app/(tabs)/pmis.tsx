import { View, StyleSheet } from 'react-native';
import PMISComponent from '@/components/dom/PMISComponent';

export default function PMISScreen() {
  return (
    <View style={styles.container}>
      <PMISComponent 
        dom={{ 
          scrollEnabled: true,
        }} 
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
