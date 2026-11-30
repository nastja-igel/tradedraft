import type {HintMode} from '../../config/scenario'
import {tasks} from './tasks'

/* Assigned sequence for one participant: 12 tasks, every variant twice (one sound, one flawed task).
   - The first five variants come in Latin-square order, shifted by the participant number,
     so across five participants each variant appears once in each position.
   - Decide-first ('own-first') always comes last, so deciding first cannot carry over to the others.
   - Which tasks go with which variant also rotate, so task difficulty is not tied to one variant.
   - A variant's sound and flawed task come from different pairs (three pairs apart), so the
     participant never sees the same situation twice in a row and cannot spot the flaw by contrast.
   - Within each variant block the sound and flawed task alternate which comes first. */
export const rotatedVariants: readonly HintMode[] = ['ai-first', 'words', 'percent', 'frequency', 'layered']
export type Step = {task: string; variant: HintMode}

/** Participant number from a code like "P07" → 7; codes without digits get a stable hash. */
export function participantNumber(code: string): number {
  const digits = code.match(/\d+/)
  if (digits) return Number(digits[0])
  let h = 0
  for (const ch of code) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return h
}

/** Study condition chosen by the researcher: all six variants in a balanced order, or one variant for all 12 tasks. */
export type Condition = 'balanced' | HintMode
export const conditions: readonly Condition[] = ['balanced', 'ai-first', 'words', 'percent', 'frequency', 'layered', 'own-first']
export const readCondition = (v: string | null | undefined): Condition => ((conditions as readonly string[]).includes(v ?? '') ? (v as Condition) : 'balanced')

/** Sequence for a participant. A single-variant condition keeps the same task order (rotated by the
    participant number, no pair twice in a row) and shows every task in that one variant. */
export function buildSequence(p: number, condition: Condition = 'balanced'): Step[] {
  const balanced = balancedSequence(p)
  return condition === 'balanced' ? balanced : balanced.map((step) => ({...step, variant: condition}))
}

function balancedSequence(p: number): Step[] {
  const n = Math.abs(Math.trunc(p))
  const order: HintMode[] = [...rotatedVariants.map((_, i) => rotatedVariants[(i + n) % rotatedVariants.length]), 'own-first']
  const steps: Step[] = []
  order.forEach((variant, position) => {
    const soundPair = (position + n) % 6
    const flawedPair = (position + n + 3) % 6
    const sound = tasks.find((task) => task.pair === soundPair && !task.flawed)!
    const flawed = tasks.find((task) => task.pair === flawedPair && task.flawed)!
    const first = (position + n) % 2 === 0 ? [sound, flawed] : [flawed, sound]
    for (const task of first) steps.push({task: task.id, variant})
  })
  return steps
}
