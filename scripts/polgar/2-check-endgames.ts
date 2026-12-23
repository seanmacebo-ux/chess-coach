// Follow each endgame while only one move works. Usage: tsx scripts/polgar/2-check-endgames.ts <folder> <part> <of>
/* eslint-disable @typescript-eslint/no-explicit-any */
import { readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { NodeEngine } from '../lib/engine-node'
const S = `${process.argv[2]!}/`
const [part, of] = process.argv.slice(3).map(Number) as [number, number]
const all = JSON.parse(readFileSync(S + 'polgar.json', 'utf8')).filter((p: any) => p.n >= 5063 && p.n <= 5206 && p.n % of === part - 1)
const cp = (l: any) => l.mate !== null ? (l.mate > 0 ? 10000 : -10000) : l.cp
const until = Date.now() + 90_000
;(async () => {
  const e = new NodeEngine(); await e.init(); const out: any[] = []
  for (const p of all) {
    if (Date.now() > until) { console.log('ran out at', p.n); break }
    const fen = `${p.b} ${p.side} - - 0 1`; const row: any = { n: p.n, fen, sol: p.sol }; out.push(row)
    try {
      const f = new Chess(`${p.b} ${p.side === 'w' ? 'b' : 'w'} - - 0 1`); if (f.isCheck()) { row.bad = 'illegal'; continue }
      // follow the book's own main line, keeping it while exactly one move holds the result
      const text = p.sol.replace(/×/g, 'x').replace(/\s*x\s*/g, 'x'); let flat = '', depth = 0
      for (const c of text) { if (c === '(') depth++; else if (c === ')') depth--; else if (!depth) flat += c }
      const moves = flat.split(/\s+/).map((w: string) => w.replace(/^\d+\.(\.\.)?/, '')).filter((w: string) => /^[KQRBNa-hO]/.test(w)).map((w: string) => w.replace(/[!?]+/g, '').replace(/([18])([QRBN])/, '$1=$2'))
      const b = new Chess(fen); const steps: any[] = []
      for (let i = 0; i < moves.length && i < 7; i++) {
        if (b.isGameOver()) break
        if (i % 2 === 0) {
          await e.newGame(); const { lines } = await e.analyse(b.fen(), { depth: 18, multipv: 2 })
          const m = (() => { try { const x = b.move(moves[i]!); b.undo(); return x } catch { return null } })(); if (!m) { row.stop = 'cannot read ' + moves[i]; break }
          const hit = lines[0]!.pv[0]!.startsWith(m.from + m.to)
          steps.push({ san: m.san, best: cp(lines[0]), next: lines[1] ? cp(lines[1]) : null, hit })
        }
        try { b.move(moves[i]!) } catch { row.stop = 'cannot read ' + moves[i]; break }
      }
      row.moves = moves; row.steps = steps
    } catch (x) { row.bad = String(x).slice(0, 80) }
  }
  writeFileSync(`${S}ends-${part}.json`, JSON.stringify(out)); process.exit(0)
})()
