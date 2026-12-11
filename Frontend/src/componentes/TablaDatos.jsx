import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '@iconify/react'
import Paginacion from './Paginacion'

const DENSIDAD_CELDAS = {
  compacta: 'px-2.5 py-2 text-xs sm:px-4 sm:py-2.5',
  normal: 'px-2.5 py-2.5 text-xs sm:px-4 sm:py-3 sm:text-sm',
  comoda: 'px-3 py-3 text-xs sm:px-5 sm:py-4 sm:text-sm',
}

const DENSIDAD_CABECERA = {
  compacta: 'px-2.5 py-2 sm:px-4 sm:py-2.5',
  normal: 'px-2.5 py-2.5 sm:px-4 sm:py-3',
  comoda: 'px-3 py-3 sm:px-5 sm:py-3.5',
}

const ALINEACIONES = {
  izquierda: 'text-left',
  centro: 'text-center',
  derecha: 'text-right',
}

// Normaliza cualquier valor de celda para ordenamiento o búsqueda local
function aTexto(valor) {
  if (valor == null) return ''
  return String(valor)
}

function compararValores(a, b) {
  if (a == null && b == null) return 0
  if (a == null) return 1
  if (b == null) return -1
  if (typeof a === 'number' && typeof b === 'number') return a - b
  return aTexto(a).localeCompare(aTexto(b), 'es', { numeric: true, sensitivity: 'base' })
}

// Tabla de datos reutilizable con soporte server-side y local (búsqueda, orden, columnas, densidad y exportación)
export default function TablaDatos({
  columnas = [],
  datos = [],
  pagina = 0,
  totalPaginas,
  totalElementos,
  tamanoPagina = 10,
  cargando = false,
  error = '',
  onPagina,
  onOrden,
  onBuscar,
  onReintentar,
  orden,
  titulo = '',
  subtitulo = '',
  cabeceraDerecha = null,
  filtros = null,
  estadoVacio = null,
  acciones = null,
  exportacion = null,
  seleccion = null,
  densidad = 'normal',
  onDensidad,
  habilitarBusqueda = true,
  placeholderBuscar = 'Buscar...',
  habilitarColumnas = true,
  habilitarDensidad = true,
  etiquetaTotal = 'registros',
  obtenerId = (fila) => fila.id,
  claseFila,
  detalleExpandible = null,
}) {
  const esPaginacionRemota = typeof onPagina === 'function'
  const esOrdenRemoto = typeof onOrden === 'function'
  const esBusquedaRemota = typeof onBuscar === 'function'

  const [textoBusqueda, setTextoBusqueda] = useState('')
  const [busquedaDebounced, setBusquedaDebounced] = useState('')
  const [paginaLocal, setPaginaLocal] = useState(0)
  const [ordenLocal, setOrdenLocal] = useState({ columna: '', direccion: 'asc' })
  const [densidadLocal, setDensidadLocal] = useState(densidad)
  const [menuColumnasAbierto, setMenuColumnasAbierto] = useState(false)
  const [columnasOcultas, setColumnasOcultas] = useState(() => new Set(
    columnas.filter((col) => col.ocultaInicial).map((col) => col.clave),
  ))

  const primerMontajeBusqueda = useRef(true)
  const contenedorColumnasRef = useRef(null)

  const densidadActiva = onDensidad ? densidad : densidadLocal
  const ordenActivo = orden || ordenLocal

  // Debounce de 300 ms para evitar peticiones por cada tecla
  useEffect(() => {
    const temporizador = window.setTimeout(() => {
      setBusquedaDebounced(textoBusqueda.trim())
      if (primerMontajeBusqueda.current) {
        primerMontajeBusqueda.current = false
        return
      }
      if (esBusquedaRemota) {
        onBuscar(textoBusqueda.trim())
      } else {
        setPaginaLocal(0)
      }
    }, 300)
    return () => window.clearTimeout(temporizador)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [textoBusqueda])

  // Cierra el selector de columnas al hacer clic fuera
  useEffect(() => {
    if (!menuColumnasAbierto) return undefined
    function manejarClicFuera(evento) {
      if (contenedorColumnasRef.current && !contenedorColumnasRef.current.contains(evento.target)) {
        setMenuColumnasAbierto(false)
      }
    }
    document.addEventListener('mousedown', manejarClicFuera)
    return () => document.removeEventListener('mousedown', manejarClicFuera)
  }, [menuColumnasAbierto])

  const columnasVisibles = useMemo(
    () => columnas.filter((col) => !columnasOcultas.has(col.clave)),
    [columnas, columnasOcultas],
  )

  const datosFiltrados = useMemo(() => {
    if (esBusquedaRemota || !busquedaDebounced) return datos
    const termino = busquedaDebounced.toLowerCase()
    return datos.filter((fila) =>
      columnas.some((col) => {
        if (col.buscable === false) return false
        const bruto = col.valorBusqueda ? col.valorBusqueda(fila) : fila[col.clave]
        return aTexto(bruto).toLowerCase().includes(termino)
      }),
    )
  }, [datos, columnas, busquedaDebounced, esBusquedaRemota])

  const datosOrdenados = useMemo(() => {
    if (esOrdenRemoto || !ordenActivo.columna) return datosFiltrados
    const colObjetivo = columnas.find(
      (col) => (col.claveOrden || col.clave) === ordenActivo.columna || col.clave === ordenActivo.columna,
    )
    if (!colObjetivo) return datosFiltrados
    const copia = [...datosFiltrados]
    copia.sort((a, b) => {
      const valA = colObjetivo.valorOrden ? colObjetivo.valorOrden(a) : a[colObjetivo.clave]
      const valB = colObjetivo.valorOrden ? colObjetivo.valorOrden(b) : b[colObjetivo.clave]
      const comp = compararValores(valA, valB)
      return ordenActivo.direccion === 'desc' ? -comp : comp
    })
    return copia
  }, [datosFiltrados, columnas, ordenActivo, esOrdenRemoto])

  const paginaActual = esPaginacionRemota ? pagina : paginaLocal
  const totalElementosCalculado = esPaginacionRemota
    ? (totalElementos ?? datos.length)
    : datosOrdenados.length
  const totalPaginasCalculado = esPaginacionRemota
    ? Math.max(1, totalPaginas ?? 1)
    : Math.max(1, Math.ceil(totalElementosCalculado / tamanoPagina))

  // Ajusta la página local si los filtros reducen el total de páginas
  const paginaSegura = !esPaginacionRemota && paginaActual >= totalPaginasCalculado
    ? Math.max(0, totalPaginasCalculado - 1)
    : paginaActual

  const filasVisibles = useMemo(() => {
    if (esPaginacionRemota) return datosOrdenados
    const inicioSlice = paginaSegura * tamanoPagina
    return datosOrdenados.slice(inicioSlice, inicioSlice + tamanoPagina)
  }, [datosOrdenados, esPaginacionRemota, paginaSegura, tamanoPagina])

  const inicioConteo = totalElementosCalculado === 0 ? 0 : paginaSegura * tamanoPagina + 1
  const finConteo = Math.min((paginaSegura + 1) * tamanoPagina, totalElementosCalculado)
  const etiquetaPaginacion = totalElementosCalculado === 0
    ? `Mostrando 0 de 0 ${etiquetaTotal}`
    : `Mostrando ${inicioConteo} - ${finConteo} de ${totalElementosCalculado} ${etiquetaTotal}`

  function cambiarOrden(col) {
    if (!col.ordenable) return
    const clave = col.claveOrden || col.clave
    const mismaColumna = ordenActivo.columna === clave
    const nuevaDireccion = mismaColumna && ordenActivo.direccion === 'asc' ? 'desc' : 'asc'
    if (esOrdenRemoto) {
      onOrden(clave, nuevaDireccion)
    } else {
      setOrdenLocal({ columna: clave, direccion: nuevaDireccion })
      setPaginaLocal(0)
    }
  }

  function alternarColumna(clave) {
    setColumnasOcultas((previas) => {
      const siguiente = new Set(previas)
      if (siguiente.has(clave)) {
        siguiente.delete(clave)
      } else if (columnas.length - siguiente.size > 1) {
        siguiente.add(clave)
      }
      return siguiente
    })
  }

  function rotarDensidad() {
    const ciclo = ['compacta', 'normal', 'comoda']
    const siguiente = ciclo[(ciclo.indexOf(densidadActiva) + 1) % ciclo.length]
    if (onDensidad) onDensidad(siguiente)
    else setDensidadLocal(siguiente)
  }

  const tieneAccionesFila = typeof acciones === 'function'
  const totalColumnas = columnasVisibles.length + (seleccion ? 1 : 0) + (tieneAccionesFila ? 1 : 0)

  const idsVisibles = filasVisibles.map((fila) => obtenerId(fila))
  const conjuntoSeleccion = seleccion
    ? new Set(Array.isArray(seleccion.seleccionadas) ? seleccion.seleccionadas : [...(seleccion.seleccionadas || [])])
    : null
  const todasVisiblesSeleccionadas = Boolean(
    seleccion && idsVisibles.length > 0 && idsVisibles.every((id) => conjuntoSeleccion.has(id)),
  )

  function alternarTodasVisibles() {
    if (!seleccion) return
    const siguiente = new Set(conjuntoSeleccion)
    if (todasVisiblesSeleccionadas) {
      idsVisibles.forEach((id) => siguiente.delete(id))
    } else {
      idsVisibles.forEach((id) => siguiente.add(id))
    }
    seleccion.onCambiar([...siguiente])
  }

  function alternarFila(id) {
    if (!seleccion) return
    const siguiente = new Set(conjuntoSeleccion)
    if (siguiente.has(id)) siguiente.delete(id)
    else siguiente.add(id)
    seleccion.onCambiar([...siguiente])
  }

  const hayBarraSuperior = Boolean(titulo || subtitulo || cabeceraDerecha || habilitarBusqueda || filtros || exportacion || habilitarColumnas || habilitarDensidad)

  return (
    <div className="w-full min-w-0 max-w-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {hayBarraSuperior && (
        <div className="space-y-3 border-b border-slate-200 px-5 py-4">
          {(titulo || subtitulo || cabeceraDerecha || habilitarColumnas || habilitarDensidad || exportacion) && (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                {titulo && <h2 className="text-base font-semibold text-slate-900">{titulo}</h2>}
                {subtitulo && <p className="text-xs text-slate-500">{subtitulo}</p>}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {typeof acciones !== 'function' && acciones}
                {cabeceraDerecha}

                {exportacion && (
                  <div className="flex items-center gap-1.5">
                    {(exportacion.onPdf || exportacion === true) && (
                      <button
                        type="button"
                        onClick={exportacion.onPdf}
                        disabled={!exportacion.onPdf || exportacion.cargando}
                        title={exportacion.onPdf ? 'Exportar a PDF' : 'Exportación PDF disponible en Fase 9'}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Icon icon="material-symbols:picture-as-pdf" className="text-base text-red-500" />
                        PDF
                      </button>
                    )}
                    {(exportacion.onExcel || exportacion === true) && (
                      <button
                        type="button"
                        onClick={exportacion.onExcel}
                        disabled={!exportacion.onExcel || exportacion.cargando}
                        title={exportacion.onExcel ? 'Exportar a Excel' : 'Exportación Excel disponible en Fase 9'}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Icon icon="material-symbols:table-view" className="text-base text-[#148D82]" />
                        Excel
                      </button>
                    )}
                    {exportacion.onCsv && (
                      <button
                        type="button"
                        onClick={exportacion.onCsv}
                        disabled={exportacion.cargando}
                        title="Exportar a CSV"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Icon icon="material-symbols:csv" className="text-base text-slate-600" />
                        CSV
                      </button>
                    )}
                  </div>
                )}

                {habilitarDensidad && (
                  <button
                    type="button"
                    onClick={rotarDensidad}
                    title={`Densidad de filas: ${densidadActiva}`}
                    aria-label="Cambiar densidad de filas"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50"
                  >
                    <Icon icon="material-symbols:density-medium" className="text-base text-slate-500" />
                    <span className="hidden capitalize sm:inline">{densidadActiva}</span>
                  </button>
                )}

                {habilitarColumnas && columnas.some((col) => col.ocultable !== false) && (
                  <div className="relative" ref={contenedorColumnasRef}>
                    <button
                      type="button"
                      onClick={() => setMenuColumnasAbierto((v) => !v)}
                      aria-expanded={menuColumnasAbierto}
                      aria-label="Seleccionar columnas visibles"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50"
                    >
                      <Icon icon="material-symbols:view-column" className="text-base text-slate-500" />
                      <span className="hidden sm:inline">Columnas</span>
                    </button>

                    {menuColumnasAbierto && (
                      <div className="absolute right-0 z-30 mt-1.5 w-52 rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
                        <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          Columnas visibles
                        </p>
                        <div className="mt-1 max-h-60 space-y-0.5 overflow-y-auto">
                          {columnas.filter((col) => col.ocultable !== false).map((col) => {
                            const visible = !columnasOcultas.has(col.clave)
                            return (
                              <label
                                key={col.clave}
                                className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                              >
                                <input
                                  type="checkbox"
                                  checked={visible}
                                  onChange={() => alternarColumna(col.clave)}
                                  className="rounded border-slate-300 text-[#148D82] focus:ring-[#148D82]"
                                />
                                <span className="truncate">{col.titulo}</span>
                              </label>
                            )
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {(habilitarBusqueda || filtros) && (
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              {habilitarBusqueda && (
                <div className="relative flex-1">
                  <Icon
                    icon="material-symbols:search"
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-xl text-slate-400"
                  />
                  <input
                    type="text"
                    value={textoBusqueda}
                    onChange={(evento) => setTextoBusqueda(evento.target.value)}
                    placeholder={placeholderBuscar}
                    aria-label={placeholderBuscar}
                    className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-10 pr-8 text-sm outline-none transition-shadow placeholder:text-slate-400 focus:border-[#148D82] focus:ring-2 focus:ring-[#148D82]/15"
                  />
                  {textoBusqueda && (
                    <button
                      type="button"
                      onClick={() => setTextoBusqueda('')}
                      aria-label="Limpiar búsqueda"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    >
                      <Icon icon="material-symbols:close" className="text-base" />
                    </button>
                  )}
                </div>
              )}
              {filtros && <div className="flex flex-wrap items-center gap-2.5">{filtros}</div>}
            </div>
          )}
        </div>
      )}

      {error ? (
        <div className="flex flex-col items-center justify-center gap-3 px-5 py-12 text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-red-50 text-red-500">
            <Icon icon="material-symbols:error-outline" className="text-2xl" />
          </span>
          <div>
            <p className="text-sm font-semibold text-slate-800">No se pudieron cargar los datos</p>
            <p className="mt-1 text-xs text-slate-500">{typeof error === 'string' ? error : 'Ocurrió un error al consultar el servidor.'}</p>
          </div>
          {onReintentar && (
            <button
              type="button"
              onClick={onReintentar}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              <Icon icon="material-symbols:refresh" className="text-base" />
              Reintentar
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="w-full min-w-0 overflow-x-auto">
            <table className="w-full min-w-max table-auto text-left text-sm xl:table-fixed xl:min-w-full">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {seleccion && (
                    <th scope="col" className={`${DENSIDAD_CABECERA[densidadActiva]} w-10`}>
                      <input
                        type="checkbox"
                        checked={todasVisiblesSeleccionadas}
                        onChange={alternarTodasVisibles}
                        aria-label="Seleccionar todas las filas visibles"
                        className="rounded border-slate-300 text-[#148D82] focus:ring-[#148D82]"
                      />
                    </th>
                  )}
                  {columnasVisibles.map((col) => {
                    const claveOrden = col.claveOrden || col.clave
                    const estaOrdenada = ordenActivo.columna === claveOrden
                    const alineacion = ALINEACIONES[col.alineacion || 'izquierda']
                    const ariaSort = col.ordenable
                      ? (estaOrdenada ? (ordenActivo.direccion === 'asc' ? 'ascending' : 'descending') : 'none')
                      : undefined

                    return (
                      <th
                        key={col.clave}
                        scope="col"
                        aria-sort={ariaSort}
                        className={`${DENSIDAD_CABECERA[densidadActiva]} ${alineacion} xl:break-words xl:[overflow-wrap:anywhere] ${col.ancho || ''}`}
                      >
                        {col.ordenable ? (
                          <button
                            type="button"
                            onClick={() => cambiarOrden(col)}
                            className={`inline-flex max-w-full min-w-0 items-center gap-1 text-left uppercase tracking-wider transition-colors hover:text-slate-800 xl:flex-wrap xl:whitespace-normal xl:break-words ${
                              col.alineacion === 'derecha' ? 'flex-row-reverse' : ''
                            }`}
                          >
                            <span className="min-w-0 xl:break-words xl:[overflow-wrap:anywhere]">{col.titulo}</span>
                            <Icon
                              icon={
                                estaOrdenada
                                  ? (ordenActivo.direccion === 'asc'
                                    ? 'material-symbols:arrow-upward'
                                    : 'material-symbols:arrow-downward')
                                  : 'material-symbols:swap-vert'
                              }
                              className={`text-sm ${estaOrdenada ? 'text-[#148D82]' : 'text-slate-400'}`}
                            />
                          </button>
                        ) : (
                          col.titulo
                        )}
                      </th>
                    )
                  })}
                  {tieneAccionesFila && (
                    <th scope="col" className={`${DENSIDAD_CABECERA[densidadActiva]} text-right`}>
                      Acciones
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {cargando && filasVisibles.length === 0 ? (
                  Array.from({ length: 5 }).map((_, indice) => (
                    <tr key={`esqueleto-${indice}`} className="border-b border-slate-100">
                      {Array.from({ length: totalColumnas }).map((__, colIdx) => (
                        <td key={`celda-esq-${indice}-${colIdx}`} className={DENSIDAD_CELDAS[densidadActiva]}>
                          <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : filasVisibles.length === 0 ? (
                  <tr>
                    <td colSpan={Math.max(1, totalColumnas)} className="px-5 py-12 text-center">
                      {typeof estadoVacio === 'string' ? (
                        <p className="text-sm text-slate-500">{estadoVacio}</p>
                      ) : estadoVacio && typeof estadoVacio === 'object' && 'titulo' in estadoVacio ? (
                        <div className="flex flex-col items-center gap-1.5">
                          {estadoVacio.icono && (
                            <Icon icon={estadoVacio.icono} className="text-3xl text-slate-300" />
                          )}
                          <p className="text-sm font-medium text-slate-600">{estadoVacio.titulo}</p>
                          {estadoVacio.descripcion && (
                            <p className="text-xs text-slate-400">{estadoVacio.descripcion}</p>
                          )}
                        </div>
                      ) : (
                        estadoVacio || <p className="text-sm text-slate-500">No hay registros para mostrar</p>
                      )}
                    </td>
                  </tr>
                ) : (
                  filasVisibles.map((fila) => {
                    const idFila = obtenerId(fila)
                    const extraClase = claseFila ? claseFila(fila) : 'hover:bg-[#F8FAFC]'
                    const expandida = Boolean(detalleExpandible?.estaExpandida?.(fila))
                    return (
                      <Fragment key={idFila}>
                        <tr
                          className={`border-b border-slate-100 transition-colors ${extraClase} ${cargando ? 'opacity-60' : ''}`}
                        >
                          {seleccion && (
                            <td className={DENSIDAD_CELDAS[densidadActiva]}>
                              <input
                                type="checkbox"
                                checked={conjuntoSeleccion.has(idFila)}
                                onChange={() => alternarFila(idFila)}
                                aria-label={`Seleccionar fila ${idFila}`}
                                className="rounded border-slate-300 text-[#148D82] focus:ring-[#148D82]"
                              />
                            </td>
                          )}
                          {columnasVisibles.map((col) => {
                            const alineacion = ALINEACIONES[col.alineacion || 'izquierda']
                            return (
                              <td
                                key={col.clave}
                                className={`${DENSIDAD_CELDAS[densidadActiva]} ${alineacion} xl:break-words xl:[overflow-wrap:anywhere] ${col.claseCelda || ''}`}
                              >
                                {col.renderizar ? col.renderizar(fila) : (fila[col.clave] ?? '—')}
                              </td>
                            )
                          })}
                          {tieneAccionesFila && (
                            <td className={`${DENSIDAD_CELDAS[densidadActiva]} text-right`}>
                              {acciones(fila)}
                            </td>
                          )}
                        </tr>
                        {expandida && (
                          <tr className="border-b border-slate-200 bg-slate-50/70">
                            <td colSpan={Math.max(1, totalColumnas)} className="px-5 py-3">
                              {detalleExpandible.renderizar(fila)}
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>

          <Paginacion
            pagina={paginaSegura}
            totalPaginas={totalPaginasCalculado}
            etiqueta={etiquetaPaginacion}
            onCambiar={(nuevaPagina) => {
              if (esPaginacionRemota) onPagina(nuevaPagina)
              else setPaginaLocal(nuevaPagina)
            }}
          />
        </>
      )}
    </div>
  )
}
