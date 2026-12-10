// Último nome digitado neste aparelho, só para preencher o campo na próxima sala. Fica apenas
// aqui (localStorage); o servidor guarda o nome só enquanto a sala existe.
const KEY = 'who-made-the-mess:name'

export function loadLastName(): string {
  try {
    return localStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}

export function saveLastName(name: string): void {
  try {
    localStorage.setItem(KEY, name)
  } catch {
    // Sem armazenamento (modo privado): só não preenche da próxima vez.
  }
}
