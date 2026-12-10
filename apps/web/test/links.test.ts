import { describe, expect, it } from 'vitest'
import { codeFromPath, displayLink, joinLink } from '../src/lib/links.ts'

describe('endereço curto da sala', () => {
  it('monta o endereço curto e o mostra sem https://', () => {
    const url = joinLink('https://example.com', 'K7P4QX')
    expect(url).toBe('https://example.com/K7P4QX')
    expect(displayLink(url)).toBe('example.com/K7P4QX')
    expect(displayLink('http://192.168.0.10:8787/K7P4QX')).toBe('192.168.0.10:8787/K7P4QX')
  })

  it('lê o código do caminho, em maiúsculas ou minúsculas', () => {
    expect(codeFromPath('/K7P4QX')).toBe('K7P4QX')
    expect(codeFromPath('/k7p4qx/')).toBe('K7P4QX')
  })

  it('ignora caminhos que não são código de sala', () => {
    expect(codeFromPath('/')).toBeNull()
    expect(codeFromPath('/health')).toBeNull() // tem L, que não existe no alfabeto
    expect(codeFromPath('/K7P4Q0')).toBeNull() // 0 não existe no alfabeto
    expect(codeFromPath('/K7P4QXY')).toBeNull()
    expect(codeFromPath('/api/rooms')).toBeNull()
  })
})
