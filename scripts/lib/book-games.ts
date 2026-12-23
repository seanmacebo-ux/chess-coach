/** The games in data/pgn: moves, who played, and which book they came from. */

import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'

export interface BookGame {
  white: string
  black: string
  year: string
  result: string
  book: string
  /** "Tal v Darga, 1960" */
  label: string
  moves: string[]
}

const BOOKS: Record<string, string> = {
  'tal-life-and-games': 'Life and Games of Mikhail Tal',
  'fischer-60-memorable': 'My 60 Memorable Games',
  'predecessors-part2': 'My Great Predecessors 2',
  'predecessors-part3': 'My Great Predecessors 3',
  'predecessors-part4': 'My Great Predecessors 4',
}

/** "Fischer, Robert", "Robert James Fischer" and "R.Fischer" are all Fischer. */
const surname = (name: string) =>
  (name.includes(',') ? name.split(',')[0]! : name.split(/\s+/).at(-1)!).trim().replace(/^([A-Z][a-z]?\.)+/, '')

export function readGames(): BookGame[] {
  const seen = new Set<string>()
  return Object.entries(BOOKS).flatMap(([file, book]) =>
    readFileSync(`data/pgn/${file}.pgn`, 'utf8').split(/\n(?=\[Event )/).flatMap((text): BookGame[] => {
      const tag = (name: string) => new RegExp(`\\[${name} "([^"]*)"`).exec(text)?.[1] ?? ''
      if (tag('FEN')) return []
      const board = new Chess()
      try {
        board.loadPgn(text)
      } catch {
        return []
      }
      const moves = board.history()
      const key = moves.join(' ')
      if (moves.length < 12 || seen.has(key)) return []
      seen.add(key)
      const [white, black] = [surname(tag('White')), surname(tag('Black'))]
      const year = /\d{4}/.exec(tag('Date'))?.[0] ?? ''
      return [{ white, black, year, result: tag('Result'), book, label: `${white} v ${black}${year ? `, ${year}` : ''}`, moves }]
    }),
  )
}
