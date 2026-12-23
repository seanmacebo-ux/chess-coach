import { readLocal, writeLocal } from './local'

export const IDEAS_KEY = 'cc.ideas'

/** Ideas walked through to the end, tries included. */
export function doneIdeas(): Set<string> {
  try {
    const ids: unknown = JSON.parse(readLocal(IDEAS_KEY) ?? '[]')
    return new Set(Array.isArray(ids) ? ids.filter((x): x is string => typeof x === 'string') : [])
  } catch {
    return new Set()
  }
}

export function markIdeaDone(id: string): void {
  writeLocal(IDEAS_KEY, JSON.stringify([...doneIdeas().add(id)]))
}
