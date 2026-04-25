<template>
  <div ref="chartRef" :style="{ height: props.height }" v-loading="props.loading"> </div>
</template>

<script setup lang="ts">
  import { useChartOps, useChartComponent } from '@/hooks/core/useChart'
  import { getCssVar } from '@/utils/ui'
  import { graphic, type EChartsOption } from '@/plugins/echarts'
  import type { DualBarCompareChartProps } from '@/types/component/chart'

  defineOptions({ name: 'NuistDualBarCompareChart' })

  const props = withDefaults(defineProps<DualBarCompareChartProps>(), {
    height: useChartOps().chartHeight,
    loading: false,
    isEmpty: false,
    colors: () => useChartOps().colors,
    positiveName: '正面',
    negativeName: '负面',
    showAxisLabel: true,
    showAxisLine: true,
    showSplitLine: true,
    showTooltip: true,
    showLegend: true,
    legendPosition: 'top',
    barWidth: '60%'
  })

  const getColor = (index: number) => {
    if (props.colors && props.colors[index]) {
      return props.colors[index]
    }
    return index === 0 ? getCssVar('--el-color-primary') : getCssVar('--el-color-danger')
  }

  const generateChartOptions = (): EChartsOption => {
    const processedNegativeData = props.negativeData.map((val) => (val > 0 ? -val : val))

    const gridConfig = {
      top: props.showLegend ? 50 : 20,
      right: 0,
      left: 0,
      bottom: 0,
      containLabel: true
    }

    const options: EChartsOption = {
      backgroundColor: 'transparent',
      animation: true,
      animationDuration: 1000,
      animationEasing: 'cubicOut',
      grid: getGridWithLegend(props.showLegend, props.legendPosition, gridConfig),

      tooltip: props.showTooltip
        ? {
            ...getTooltipStyle(),
            trigger: 'axis',
            axisPointer: {
              type: 'none'
            }
          }
        : undefined,

      legend: props.showLegend
        ? {
            ...getLegendStyle(props.legendPosition),
            data: [props.negativeName, props.positiveName]
          }
        : undefined,

      xAxis: {
        type: 'category',
        data: props.xAxisData,
        axisTick: getAxisTickStyle(),
        axisLine: getAxisLineStyle(props.showAxisLine),
        axisLabel: getAxisLabelStyle(props.showAxisLabel)
      },
      yAxis: {
        type: 'value',
        axisTick: getAxisTickStyle(),
        axisLine: getAxisLineStyle(props.showAxisLine),
        axisLabel: {
          ...getAxisLabelStyle(props.showAxisLabel),
          formatter: (value: number) => Math.abs(value)
        },
        splitLine: getSplitLineStyle(props.showSplitLine)
      },
      series: [
        {
          name: props.negativeName,
          type: 'bar',
          stack: 'total',
          barWidth: props.barWidth,
          data: processedNegativeData,
          itemStyle: {
            color: getColor(1),
            borderRadius: [4, 0, 0, 4]
          },
          ...getAnimationConfig()
        },
        {
          name: props.positiveName,
          type: 'bar',
          stack: 'total',
          barWidth: props.barWidth,
          data: props.positiveData,
          itemStyle: {
            color: getColor(0),
            borderRadius: [0, 4, 4, 0]
          },
          ...getAnimationConfig()
        }
      ]
    }

    return options
  }

  const {
    chartRef,
    initChart,
    getAxisLineStyle,
    getAxisLabelStyle,
    getAxisTickStyle,
    getSplitLineStyle,
    getAnimationConfig,
    getTooltipStyle,
    getLegendStyle,
    getGridWithLegend,
    isEmpty
  } = useChartComponent({
    props,
    checkEmpty: () => {
      return (
        props.isEmpty ||
        !props.positiveData.length ||
        !props.negativeData.length ||
        (props.positiveData.every((val) => val === 0) &&
          props.negativeData.every((val) => val === 0))
      )
    },
    watchSources: [
      () => props.positiveData,
      () => props.negativeData,
      () => props.xAxisData,
      () => props.colors
    ],
    generateOptions: generateChartOptions
  })

  const renderChart = () => {
    if (!isEmpty.value) {
      initChart(generateChartOptions())
    }
  }

  onMounted(() => {
    nextTick(() => {
      setTimeout(() => {
        renderChart()
      }, 100)
    })
  })
</script>
