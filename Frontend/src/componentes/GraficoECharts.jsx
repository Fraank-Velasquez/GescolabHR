import { useEffect, useRef } from 'react'
import * as echarts from 'echarts/core'
import { BarChart, LineChart, PieChart } from 'echarts/charts'
import { GridComponent, LegendComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

echarts.use([BarChart, LineChart, PieChart, GridComponent, LegendComponent, TooltipComponent, CanvasRenderer])

// Contenedor reutilizable de gráficos ECharts con redimensionamiento automático
export default function GraficoECharts({ opciones, clases = 'h-72 w-full' }) {
  const referencia = useRef(null)
  const grafico = useRef(null)

  useEffect(() => {
    if (!referencia.current) return undefined
    grafico.current = echarts.init(referencia.current)
    const observador = new ResizeObserver(() => grafico.current?.resize())
    observador.observe(referencia.current)
    return () => {
      observador.disconnect()
      grafico.current?.dispose()
      grafico.current = null
    }
  }, [])

  useEffect(() => {
    if (grafico.current && opciones) {
      grafico.current.setOption(opciones)
    }
  }, [opciones])

  return <div ref={referencia} className={clases} />
}
