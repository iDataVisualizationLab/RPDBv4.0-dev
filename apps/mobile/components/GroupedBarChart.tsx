import React from 'react';
import { View, Text, StyleSheet, ScrollView, useWindowDimensions } from 'react-native';
import Svg, { Rect, Text as SvgText, Line, G } from 'react-native-svg';

interface DataSet {
  data: number[];
  color: string;
  label: string;
}

interface GroupedBarChartProps {
  labels: string[];
  datasets: DataSet[];
  width?: number;
  height?: number;
  yAxisSuffix?: string;
  fromZero?: boolean;
  yAxisTitle?: string;
  xAxisTitle?: string;
}

const GroupedBarChart: React.FC<GroupedBarChartProps> = ({
  labels,
  datasets,
  width: propWidth,
  height = 220,
  yAxisSuffix = '',
  fromZero = true,
  yAxisTitle,
  xAxisTitle,
}) => {
  const paddingLeft = 50;
  const paddingRight = 20;
  const paddingTop = 20;
  const paddingBottom = 60; // Extra space for rotated labels
  
  const numBars = datasets.length;
  // For single label (landing page), use wider bars; otherwise normal width
  const groupWidth = labels.length === 1 ? 200 : 70; // Width per group (year)
  const barWidth = labels.length === 1 ? 50 : Math.min(18, (groupWidth - 10) / numBars); // Width of each bar
  const barGap = labels.length === 1 ? 12 : 3; // Gap between bars in a group
  
  const chartWidth = propWidth || Math.max(300, labels.length * groupWidth + paddingLeft + paddingRight);
  const chartHeight = height - paddingTop - paddingBottom;
  
  // Calculate min and max values
  const allValues = datasets.flatMap(ds => ds.data);
  const minValue = fromZero ? 0 : Math.min(...allValues);
  const maxValue = Math.max(...allValues, 100); // At least 100 for percentage
  
  // Round max to nice number
  const niceMax = Math.ceil(maxValue / 20) * 20;
  
  // Scale value to chart coordinates
  const scaleY = (value: number) => {
    const range = niceMax - minValue;
    return chartHeight - ((value - minValue) / range) * chartHeight;
  };
  
  // Generate Y-axis ticks
  const yTicks = [];
  const tickCount = 5;
  for (let i = 0; i <= tickCount; i++) {
    const value = minValue + (niceMax - minValue) * (i / tickCount);
    yTicks.push(Math.round(value));
  }
  
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={true}>
      <View style={{ width: chartWidth }}>
        <Svg width={chartWidth} height={height}>
            {/* Y-axis Title (rotated) */}
            {yAxisTitle ? (
              <G>
                <SvgText
                  x={8}
                  y={paddingTop + chartHeight / 2}
                  fontSize={12}
                  fill="#374151"
                  fontWeight="600"
                  transform={`rotate(-90 8 ${paddingTop + chartHeight / 2})`}
                  textAnchor="middle"
                >
                  {yAxisTitle}
                </SvgText>
              </G>
            ) : null}
          {/* Background grid lines */}
          {yTicks.map((tick, i) => (
            <Line
              key={`grid-${i}`}
              x1={paddingLeft}
              y1={paddingTop + scaleY(tick)}
              x2={chartWidth - paddingRight}
              y2={paddingTop + scaleY(tick)}
              stroke="#e5e7eb"
              strokeWidth={1}
              strokeDasharray="3 3"
            />
          ))}
          
          {/* Y-axis labels */}
          {yTicks.map((tick, i) => (
            <SvgText
              key={`y-label-${i}`}
              x={paddingLeft - 10}
              y={paddingTop + scaleY(tick) + 4}
              fontSize={11}
              fill="#6b7280"
              textAnchor="end"
            >
              {tick}{yAxisSuffix}
            </SvgText>
          ))}
          
          {/* Bars */}
          {labels.map((label, groupIndex) => {
            const groupX = paddingLeft + groupIndex * groupWidth + (groupWidth - numBars * barWidth - (numBars - 1) * barGap) / 2;
            
            return (
              <G key={`group-${groupIndex}`}>
                {datasets.map((dataset, barIndex) => {
                  const value = dataset.data[groupIndex] || 0;
                  const barX = groupX + barIndex * (barWidth + barGap);
                  const barHeight = Math.max(0, chartHeight - scaleY(value));
                  const barY = paddingTop + scaleY(value);
                  
                  return (
                    <Rect
                      key={`bar-${groupIndex}-${barIndex}`}
                      x={barX}
                      y={barY}
                      width={barWidth}
                      height={barHeight}
                      fill={dataset.color}
                      rx={2}
                      ry={2}
                    />
                  );
                })}
                
                {/* X-axis label - rotated 45 degrees */}
                <SvgText
                  x={groupX + (numBars * barWidth + (numBars - 1) * barGap) / 2}
                  y={height - paddingBottom + 18}
                  fontSize={11}
                  fill="#6b7280"
                  textAnchor="end"
                  transform={`rotate(-45, ${groupX + (numBars * barWidth + (numBars - 1) * barGap) / 2}, ${height - paddingBottom + 18})`}
                >
                  {label}
                </SvgText>
              </G>
            );
          })}
          
          {/* Y-axis line */}
          <Line
            x1={paddingLeft}
            y1={paddingTop}
            x2={paddingLeft}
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
              y={height - 10}
              fontSize={13}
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
  );
};

export default GroupedBarChart;
