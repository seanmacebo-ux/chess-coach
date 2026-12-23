// Solve every mate and compare with the book. Usage: tsx scripts/polgar/2-solve-mates.ts <folder> <part> <of>
/* eslint-disable @typescript-eslint/no-explicit-any */
import { readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { NodeEngine } from '../lib/engine-node'
import { readMate, shapeOf } from '../../src/coach/mates'
const S = `${process.argv[2]!}/`
const [part, of] = process.argv.slice(3).map(Number) as [number, number]
const all = JSON.parse(readFileSync(S + 'polgar.json', 'utf8')).filter((p: any) => p.n <= 4462)
const until = Date.now() + 95_000
;(async () => {
  const e = new NodeEngine(); await e.init()
  const file = `${S}solved-${part}.json`; let done: any[] = []
  try { done = JSON.parse(readFileSync(file, 'utf8')) } catch {}
  const have = new Set(done.map((d) => d.n))
  for (const p of all) {
    if (p.n % of !== part - 1 || have.has(p.n)) continue
    if (Date.now() > until) break
    const N = p.n <= 306 ? 1 : p.n <= 3718 ? 2 : 3
    const fen = `${p.b} ${p.side} - - 0 1`; const row: any = { n: p.n, N, fen }
    done.push(row)
    try {
      const b = new Chess(fen)
      const f = new Chess(`${p.b} ${p.side === 'w' ? 'b' : 'w'} - - 0 1`); if (f.isCheck()) { row.bad = 'illegal'; continue }
      let book: any = null; try { book = p.first && b.move(p.first.replace(/8([QRBN])/, '8=$1').replace(/1([QRBN])(?=[+#!?]|$)/, '1=$1').replace(/[!?]+/g, '')); if (book) b.undo() } catch {}
      row.book = book?.san ?? null
      const { lines } = await e.analyse(fen, { depth: N === 1 ? 4 : N === 2 ? 9 : 12, multipv: 3 })
      const good = lines.filter((l) => l.mate !== null && l.mate > 0 && l.mate <= N)
      if (!good.length) { row.bad = 'no mate'; continue }
      row.ways = N === 1 ? b.moves().filter((m: string) => m.endsWith('#')).length : good.length
      const pick = good.find((l) => book && l.pv[0]!.startsWith(book.from + book.to)) ?? good[0]!
      row.agree = !!book && pick.pv[0]!.startsWith(book.from + book.to)
      const pv = pick.pv.slice(0, pick.mate! * 2 - 1); const g = new Chess(fen); const sans: string[] = []
      for (const u of pv) sans.push(g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san)
      const read = readMate(g.fen()); if (!read) { row.bad = 'line short'; continue }
      row.l = pv; row.sans = sans; row.shape = shapeOf(read); row.len = pick.mate
    } catch (x) { row.bad = String(x).slice(0, 80) }
  }
  writeFileSync(file, JSON.stringify(done)); console.log(part, done.length)
  process.exit(0)
})()
