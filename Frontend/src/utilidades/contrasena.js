// Requisitos del sistema: 8–72 caracteres, una mayúscula y un número (patrón del backend)
export function evaluarSeguridadContrasena(valor) {
  const texto = valor || ''
  const requisitos = [
    { id: 'largo', texto: '8 caracteres o más', cumple: texto.length >= 8 },
    { id: 'mayuscula', texto: 'Una mayúscula', cumple: /[A-Z]/.test(texto) },
    { id: 'numero', texto: 'Un número', cumple: /\d/.test(texto) },
  ]
  const metidos = requisitos.filter((requisito) => requisito.cumple).length
  const nivel = metidos === 3 ? 'Fuerte' : metidos === 2 ? 'Media' : 'Débil'
  return { requisitos, metidos, nivel, completo: metidos === requisitos.length }
}

// Contraseña temporal aleatoria que cumple los requisitos del sistema
export function generarContrasenaTemporal(longitud = 12) {
  const mayusculas = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
  const minusculas = 'abcdefghijklmnopqrstuvwxyz'
  const digitos = '0123456789'
  const todos = mayusculas + minusculas + digitos
  const numeros = new Uint32Array(longitud)
  crypto.getRandomValues(numeros)
  const caracteres = [
    mayusculas[numeros[0] % mayusculas.length],
    digitos[numeros[1] % digitos.length],
  ]
  for (let i = 2; i < longitud; i += 1) {
    caracteres.push(todos[numeros[i] % todos.length])
  }
  for (let i = caracteres.length - 1; i > 0; i -= 1) {
    const j = numeros[i] % (i + 1)
    const temporal = caracteres[i]
    caracteres[i] = caracteres[j]
    caracteres[j] = temporal
  }
  return caracteres.join('')
}
