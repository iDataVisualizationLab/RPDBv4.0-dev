import { View, StyleSheet } from 'react-native';
import TrafficComponent from '@/components/dom/TrafficComponent';

export default function TrafficScreen() {
  return (
    <View style={styles.container}>
      <TrafficComponent 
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
