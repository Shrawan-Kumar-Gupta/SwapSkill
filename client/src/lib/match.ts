export const norm = (s: string) => s.trim().toLowerCase()

interface Skills {
  teach: string[]
  learn: string[]
}

/** How well a person fits the logged-in user (0-100). */
export function calcMatch(me: Skills, person: Skills) {
  const myLearn = me.learn.map(norm)
  const myTeach = me.teach.map(norm)
  const theyTeach = person.teach.map(norm)
  const theyLearn = person.learn.map(norm)

  const learnable = myLearn.filter((s) => theyTeach.includes(s))
  const teachable = myTeach.filter((s) => theyLearn.includes(s))

  const side = (overlap: number, total: number) =>
    overlap > 0 ? 30 + 20 * Math.min(1, overlap / total) : 0

  const percent = Math.round(
    side(learnable.length, myLearn.length) + side(teachable.length, myTeach.length),
  )

  return { percent, learnable, teachable, mutual: learnable.length > 0 && teachable.length > 0 }
}