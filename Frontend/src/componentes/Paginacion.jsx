// Controles de paginación completos: primera, anterior, páginas con "…", siguiente y última
function paginasVisibles(pagina, totalPaginas) {
  const resultado = []
  const agregar = (valor) => resultado.push(valor)
  const primera = 0
  const ultima = totalPaginas - 1
  const inicio = Math.max(primera + 1, pagina - 1)
  const fin = Math.min(ultima - 1, pagina + 1)

  agregar(primera)
  if (inicio > primera + 1) agregar('…')
  for (let i = inicio; i <= fin; i++) agregar(i)
  if (fin < ultima - 1) agregar('…')
  if (ultima > primera) agregar(ultima)
  return resultado
}

export default function Paginacion({ pagina, totalPaginas, etiqueta, onCambiar }) {
  if (totalPaginas <= 1) {
    return (
      <p className="px-4 py-3 text-sm text-slate-500">{etiqueta}</p>
    )
  }

  const botones = paginasVisibles(pagina, totalPaginas)
  const claseBase = 'h-9 rounded-md text-sm font-medium transition-colors'

  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 sm:flex-row">
      <p className="text-sm text-slate-500">{etiqueta}</p>
      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={pagina === 0}
          onClick={() => onCambiar(0)}
          aria-label="Primera página"
          className="rounded-md border border-slate-200 px-2.5 py-1.5 text-sm text-slate-600 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          «
        </button>
        <button
          type="button"
          disabled={pagina === 0}
          onClick={() => onCambiar(pagina - 1)}
          className="rounded-md border border-slate-200 px-3 py-1.5 text-sm text-slate-600 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Anterior
        </button>
        {botones.map((valor, indice) =>
          valor === '…' ? (
            <span key={`gap-${indice}`} className="px-1.5 text-sm text-slate-400">
              …
            </span>
          ) : (
            <button
              key={valor}
              type="button"
              onClick={() => onCambiar(valor)}
              aria-label={`Página ${valor + 1}`}
              aria-current={pagina === valor ? 'page' : undefined}
              className={`${claseBase} w-9 ${
                pagina === valor
                  ? 'bg-[#148D82] text-white'
                  : 'border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {valor + 1}
            </button>
          ),
        )}
        <button
          type="button"
          disabled={pagina >= totalPaginas - 1}
          onClick={() => onCambiar(pagina + 1)}
          className="rounded-md border border-slate-200 px-3 py-1.5 text-sm text-slate-600 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Siguiente
        </button>
        <button
          type="button"
          disabled={pagina >= totalPaginas - 1}
          onClick={() => onCambiar(totalPaginas - 1)}
          aria-label="Última página"
          className="rounded-md border border-slate-200 px-2.5 py-1.5 text-sm text-slate-600 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          »
        </button>
        <span className="ml-2 hidden text-sm text-slate-500 sm:inline">
          Página {pagina + 1} de {totalPaginas}
        </span>
      </div>
    </div>
  )
}
