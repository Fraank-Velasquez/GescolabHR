import { useState } from 'react'
import { Icon } from '@iconify/react'
import { evaluarSeguridadContrasena } from '../utilidades/contrasena'

const ANCHOS_BARRA = ['w-0', 'w-1/3', 'w-2/3', 'w-full']

function IndicadorSeguridad({ valor }) {
  const { requisitos, metidos, nivel } = evaluarSeguridadContrasena(valor)
  const colorBarra = metidos === 3 ? 'bg-[#148D82]' : metidos === 2 ? 'bg-amber-400' : 'bg-red-400'
  const colorTexto = metidos === 3 ? 'text-[#157069]' : metidos === 2 ? 'text-amber-600' : 'text-red-600'
  return (
    <div className="mt-2 space-y-1.5" aria-live="polite">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-500">
          Seguridad: <span className={`font-semibold ${colorTexto}`}>{nivel}</span>
        </span>
        <span className="tabular-nums text-slate-400">{metidos}/{requisitos.length}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full rounded-full transition-all ${colorBarra} ${ANCHOS_BARRA[metidos]}`} />
      </div>
      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
        {requisitos.map((requisito) => (
          <li key={requisito.id} className={`inline-flex items-center gap-1 ${requisito.cumple ? 'text-[#157069]' : 'text-slate-400'}`}>
            <Icon icon={requisito.cumple ? 'material-symbols:check-circle-outline' : 'material-symbols:radio-button-unchecked'} className="text-sm" />
            {requisito.texto}
          </li>
        ))}
      </ul>
    </div>
  )
}

// Campo de contraseña con botón para ver el texto e indicador dinámico de seguridad
export default function CampoContrasena({
  etiqueta,
  valor,
  onChange,
  id,
  autoComplete = 'new-password',
  placeholder,
  error,
  indicador = false,
  textoGenerar,
  onGenerar,
}) {
  const [visible, setVisible] = useState(false)
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="block text-sm font-medium text-slate-700">{etiqueta}</label>
        {textoGenerar && (
          <button
            type="button"
            onClick={onGenerar}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#148D82] hover:text-[#157069]"
          >
            <Icon icon="material-symbols:auto-fix-high" className="text-base" />
            {textoGenerar}
          </button>
        )}
      </div>
      <div className="relative mt-1">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          required
          maxLength={72}
          value={valor}
          onChange={onChange}
          placeholder={placeholder}
          className={`w-full rounded-lg border px-3 py-2.5 pr-10 ${error ? 'border-red-500' : 'border-slate-200'}`}
        />
        <button
          type="button"
          onClick={() => setVisible((actual) => !actual)}
          aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-slate-400 transition-colors hover:text-slate-600"
        >
          <Icon icon={visible ? 'material-symbols:visibility-off-outline' : 'material-symbols:visibility-outline'} className="text-lg" />
        </button>
      </div>
      {error && <span className="mt-1 block text-xs text-red-600">{error}</span>}
      {indicador && <IndicadorSeguridad valor={valor} />}
    </div>
  )
}
