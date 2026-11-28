import * as echarts from '../../../../ec-canvas/echarts';
import { getAncestorData, privatePage } from '../../../../utils/privacy';
import { formatTreeData } from '../../../../utils/util';

function collectGenerations(list, chartData) {
  list.forEach(item => {
    const index = item.level - 1;
    if (!chartData.generations[index]) {
      chartData.generations[index] = { name: item.level + '世', male: 0, female: 0 };
    }
    const key = item.sex === 2 ? 'female' : 'male';
    chartData.total++;
    chartData[key]++;
    chartData.generations[index][key]++;
    collectGenerations(item.children || [], chartData);
  });
}

function initChart(canvas, width, height, dpr, chartData) {
  const chart = echarts.init(canvas, null, {
    width,
    height,
    devicePixelRatio: dpr,
  });
  canvas.setChart(chart);

  chart.setOption({
    color: ['#768d6b', '#b98870'],
    backgroundColor: 'transparent',
    grid: { top: 48, left: 8, right: 12, bottom: 56, containLabel: true },
    legend: {
      top: 4,
      right: 8,
      itemWidth: 12,
      itemHeight: 8,
      textStyle: { color: '#787d66', fontSize: 12 },
      data: ['男', '女'],
    },
    tooltip: {
      trigger: 'axis',
      backgroundColor: '#f7f4eb',
      borderColor: '#d4d1bd',
      borderWidth: 1,
      textStyle: { color: '#344b3d', fontSize: 12 },
      axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(178, 187, 155, 0.15)' } },
      confine: true,
    },
    xAxis: {
      type: 'category',
      data: chartData.generations.map(item => item.name),
      axisLine: { lineStyle: { color: '#cbcbb6' } },
      axisTick: { show: false },
      axisLabel: { color: '#7e836c', fontSize: 11, margin: 12 },
    },
    yAxis: {
      name: '人数',
      type: 'value',
      minInterval: 1,
      nameTextStyle: { color: '#8a8672', fontSize: 11 },
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: '#8a8672', fontSize: 11 },
      splitLine: { lineStyle: { color: '#e0dccd', type: 'dashed' } },
    },
    dataZoom: [
      { type: 'inside', xAxisIndex: 0 },
      {
        type: 'slider',
        xAxisIndex: 0,
        startValue: 0,
        endValue: Math.min(9, chartData.generations.length - 1),
        left: 36,
        right: 12,
        bottom: 8,
        height: 16,
        showDetail: false,
        borderColor: '#ded9c9',
        backgroundColor: 'rgba(211, 210, 188, 0.2)',
        fillerColor: 'rgba(133, 153, 112, 0.22)',
        dataBackground: {
          lineStyle: { color: '#a8b095' },
          areaStyle: { color: '#d0d4be' },
        },
        handleStyle: { color: '#97a586', borderColor: '#97a586' },
      },
    ],
    series: [
      {
        name: '男',
        type: 'bar',
        stack: 'total',
        barMaxWidth: 24,
        data: chartData.generations.map(item => item.male),
      },
      {
        name: '女',
        type: 'bar',
        stack: 'total',
        barMaxWidth: 24,
        itemStyle: { barBorderRadius: [3, 3, 0, 0] },
        data: chartData.generations.map(item => item.female),
      },
    ],
  });

  return chart;
}

privatePage({
  data: {
    totalCount: 0,
    maleCount: 0,
    femaleCount: 0,
    generationCount: 0,
    ec: { lazyLoad: true },
  },

  onLoad() {
    this.chartData = { total: 0, male: 0, female: 0, generations: [] };
    collectGenerations(formatTreeData([getAncestorData()]), this.chartData);
    this.setData({
      totalCount: this.chartData.total,
      maleCount: this.chartData.male,
      femaleCount: this.chartData.female,
      generationCount: this.chartData.generations.length,
    });
  },

  onReady() {
    const component = this.selectComponent('#chart-bar');
    if (component) {
      component.init((canvas, width, height, dpr) => {
        this.chart = initChart(canvas, width, height, dpr, this.chartData);
        return this.chart;
      });
    }
  },

  onUnload() {
    if (this.chart) this.chart.dispose();
    this.chart = null;
    this.chartData = null;
  },

  onShareAppMessage() {
    return { title: '申氏族谱', path: '/pages/index/index' };
  },

  onShareTimeline() {
    return { title: '申氏族谱', query: '/pages/index/index' };
  },
});
