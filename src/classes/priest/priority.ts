// Four consecutive priority rows from docs/references/auto-shadow.siml.
// Inputs are independent practice prompts, never inferred cooldowns or costs.
export const actions = ['Shadow Word: Pain', 'Devouring Plague', 'Mind Blast', 'Shadow Word: Death'] as const
export type Action = typeof actions[number]
export type Prompt = {
  painActive: boolean
  plagueActive: boolean
  blastReady: boolean
}

export function referenceChoice(prompt: Prompt): Action {
  if (!prompt.painActive) return actions[0]
  if (!prompt.plagueActive) return actions[1]
  if (prompt.blastReady) return actions[2]
  return actions[3]
}

// Give each answer an equal chance in practice, without repeating the same answer.
export function makePromptPicker() {
  const flip = () => Math.random() < 0.5
  const options: Prompt[] = [
    { painActive: false, plagueActive: flip(), blastReady: flip() },
    { painActive: true, plagueActive: false, blastReady: flip() },
    { painActive: true, plagueActive: true, blastReady: true },
    { painActive: true, plagueActive: true, blastReady: false },
  ]
  const draw = Math.random()
  return (previous?: Prompt) => {
    const choices = options.filter(p => !previous || referenceChoice(p) !== referenceChoice(previous))
    return choices[Math.floor(draw * choices.length)]!
  }
}
