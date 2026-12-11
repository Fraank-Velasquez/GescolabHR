import { Component } from 'react'
import { Icon } from '@iconify/react'

// Captura errores de render y muestra una pantalla de recuperación en lugar de quedarse en blanco
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('Error de render capturado:', error, info)
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50 px-4 text-center">
          <Icon icon="material-symbols:error-outline" className="text-6xl text-red-500" />
          <h1 className="text-2xl font-bold text-slate-800">Error inesperado</h1>
          <p className="max-w-md text-sm text-slate-500">
            Ocurrió un problema al mostrar esta pantalla. Puede reintentar o volver al inicio.
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => this.setState({ error: null })}
              className="rounded-lg bg-[#148D82] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#157069]"
            >
              Reintentar
            </button>
            <button
              type="button"
              onClick={() => { window.location.href = '/' }}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-50"
            >
              Volver al inicio
            </button>
          </div>
          <p className="max-w-lg break-all text-xs text-slate-400">{String(this.state.error)}</p>
        </div>
      )
    }
    return this.props.children
  }
}
