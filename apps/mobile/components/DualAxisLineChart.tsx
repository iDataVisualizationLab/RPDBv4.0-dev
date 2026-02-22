import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import Svg, { Circle, Line, G, Text as SvgText, Polyline } from 'react-native-svg';

interface DataSet {
  data: number[];
  color: string;
  label: string;
  useRightAxis?: boolean; // Use right Y-axis
}

interface DualAxisLineChartProps {
  labels: string[];
  datasets: DataSet[];
  width?: number;
  height?: number;
  leftAxisTitle?: string;
  rightAxisTitle?: string;
  xAxisTitle?: string;
  leftAxisMax?: number;
  rightAxisMax?: number;
}

const DualAxisLineChart: React.FC<DualAxisLineChartProps> = ({
  labels,
  datasets,
  width: propWidth,
  height = 300,
  leftAxisTitle = '',
  rightAxisTitle = '',
  xAxisTitle = '',
  leftAxisMax = 100,
  rightAxisMax = 5,
}) => {
  const paddingLeft = 50;
  const paddingRight = 50;
  const paddingTop = 80; // Extra space for legend
  const paddingBottom = 85; // Extra space for rotated labels
  
  const chartWidth = propWidth || Math.max(400, labels.length * 35 + paddingLeft + paddingRight);
  const chartHeight = height - paddingTop - paddingBottom;
  
  // Calculate the actual plot area width (excluding padding)
  const plotWidth = chartWidth - paddingLeft - paddingRight;
  
  // Scale value to chart coordinates
  const scaleLeftY = (value: number) => {
    return chartHeight - (value / leftAxisMax) * chartHeight;
  };
  
  const scaleRightY = (value: number) => {
    return chartHeight - (value / rightAxisMax) * chartHeight;
  };
  
  const scaleX = (index: number) => {
    return (plotWidth / (labels.length - 1)) * index;
  };
  
  // Generate Y-axis ticks
  const leftYTicks = [0, 25, 50, 75, 100];
  const rightYTicks = [0, 1, 2, 3, 4, 5];
  
  return (
    <View style={styles.container}>
      {/* Legend */}
      <View style={styles.legendContainer}>
        {datasets.map((dataset, index) => (
          <View key={index} style={styles.legendItem}>
            <View style={[styles.legendColor, { backgroundColor: dataset.color }]} />
            <Text style={styles.legendLabel}>{dataset.label}</Text>
          </View>
        ))}
      </View>
      
      <ScrollView horizontal showsHorizontalScrollIndicator={true}>
        <View style={{ width: chartWidth }}>
          <Svg width={chartWidth} height={height}>
            {/* Left Y-axis Title */}
            {leftAxisTitle ? (
              <SvgText
                x={12}
                y={paddingTop + chartHeight / 2}
                fontSize={11}
                fill="#374151"
                fontWeight="600"
                transform={`rotate(-90 12 ${paddingTop + chartHeight / 2})`}
                textAnchor="middle"
              >
                {leftAxisTitle}
              </SvgText>
            ) : null}
            
            {/* Right Y-axis Title */}
            {rightAxisTitle ? (
              <SvgText
                x={chartWidth - 12}
                y={paddingTop + chartHeight / 2}
                fontSize={11}
                fill="#374151"
                fontWeight="600"
                transform={`rotate(90 ${chartWidth - 12} ${paddingTop + chartHeight / 2})`}
                textAnchor="middle"
              >
                {rightAxisTitle}
              </SvgText>
            ) : null}
            
            {/* Background grid lines (from left axis) */}
            {leftYTicks.map((tick, i) => (
              <Line
                key={`grid-${i}`}
                x1={paddingLeft}
                y1={paddingTop + scaleLeftY(tick)}
                x2={chartWidth - paddingRight}
                y2={paddingTop + scaleLeftY(tick)}
                stroke="#e5e7eb"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
            ))}
            
            {/* Left Y-axis labels */}
            {leftYTicks.map((tick, i) => (
              <SvgText
                key={`y-left-${i}`}
                x={paddingLeft - 10}
                y={paddingTop + scaleLeftY(tick) + 4}
                fontSize={10}
                fill="#6b7280"
                textAnchor="end"
              >
                {tick}
              </SvgText>
            ))}
            
            {/* Right Y-axis labels */}
            {rightYTicks.map((tick, i) => (
              <SvgText
                key={`y-right-${i}`}
                x={chartWidth - paddingRight + 10}
                y={paddingTop + scaleRightY(tick) + 4}
                fontSize={10}
                fill="#6b7280"
                textAnchor="start"
              >
                {tick}
              </SvgText>
            ))}
            
            {/* Draw lines */}
            {datasets.map((dataset, datasetIndex) => {
              const points = dataset.data
                .map((value, index) => {
                  const x = paddingLeft + scaleX(index);
                  const y = paddingTop + (dataset.useRightAxis 
                    ? scaleRightY(value) 
                    : scaleLeftY(value));
                  return `${x},${y}`;
                })
                .join(' ');
              
              return (
                <G key={`line-${datasetIndex}`}>
                  {/* Line */}
                  <Polyline
                    points={points}
                    fill="none"
                    stroke={dataset.color}
                    strokeWidth={2}
                  />
                  
                  {/* Markers */}
                  {dataset.data.map((value, index) => {
                    const x = paddingLeft + scaleX(index);
                    const y = paddingTop + (dataset.useRightAxis 
                      ? scaleRightY(value) 
                      : scaleLeftY(value));
                    
                    return (
                      <Circle
                        key={`marker-${datasetIndex}-${index}`}
                        cx={x}
                        cy={y}
                        r={3}
                        fill={dataset.color}
                        stroke="#fff"
                        strokeWidth={1}
                      />
                    );
                  })}
                </G>
              );
            })}
            
            {/* X-axis labels */}
            {labels.map((label, index) => {
              const x = paddingLeft + scaleX(index);
              const y = paddingTop + chartHeight + 20;
              return (
                <SvgText
                  key={`x-label-${index}`}
                  x={x}
                  y={y}
                  fontSize={10}
                  fill="#6b7280"
                  textAnchor="end"
                  transform={`rotate(-45, ${x}, ${y})`}
                >
                  {label}
                </SvgText>
              );
            })}
            
            {/* Left Y-axis line */}
            <Line
              x1={paddingLeft}
              y1={paddingTop}
              x2={paddingLeft}
              y2={paddingTop + chartHeight}
              stroke="#d1d5db"
              strokeWidth={1}
            />
            
            {/* Right Y-axis line */}
            <Line
              x1={chartWidth - paddingRight}
              y1={paddingTop}
              x2={chartWidth - paddingRight}
              y2={paddingTop + chartHeight}
              stroke="#d1d5db"
              strokeWidth={1}
            />
            
            {/* X-axis line */}
            <Line
              x1={paddingLeft}
              y1={paddingTop + chartHeight}
              x2={chartWidth - paddingRight}
              y2={paddingTop + chartHeight}
              stroke="#d1d5db"
              strokeWidth={1}
            />
            
            {/* X-axis title */}
            {xAxisTitle && (
              <SvgText
                x={(chartWidth - paddingRight + paddingLeft) / 2}
                y={height - 15}
                fontSize={12}
                fill="#374151"
                textAnchor="middle"
                fontWeight="600"
              >
                {xAxisTitle}
              </SvgText>
            )}
          </Svg>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  legendContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    marginBottom: 12,
    paddingHorizontal: 8,
    gap: 12,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendColor: {
    width: 16,
    height: 3,
    borderRadius: 1,
  },
  legendLabel: {
    fontSize: 11,
    color: '#374151',
    fontWeight: '500',
  },
});

export default DualAxisLineChart;
