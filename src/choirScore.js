// Independent breath exercises. These are visual entrance and release windows,
// with no notes, lyrics or transcription of a recording.
export function rehearsal(bpm = 84, seconds = 0) {
  const beat = 60 / Math.max(60, Math.min(120,bpm))
  const phrases = [2, 2, 3, 2, 1, 3, 2, 2, 3, 1, 2, 3]
  let cursor = 3
  const length = Number.isFinite(seconds) ? Math.min(600, seconds) : 0
  const cues = []
  for (let i = 0; i < phrases.length || cursor*beat < length; i++) {
    const beats = phrases[i%phrases.length]
    const from = cursor * beat
    if (length >= 6 && from + beats*beat > length && cues.length) break
    cursor += beats + (i%3 === 2 ? 2 : 1)
    cues.push({from, to:from + beats*beat, beats, held:0, entry:0, mark:0})
  }
  let time = 0, index = 0, pressed = false, sum = 0, hits = 0, chain = 0, best = 0
  return {
    cues, beat, duration: cues.at(-1).to + .55,
    get time() { return time },
    get done() { return index === cues.length },
    get current() { return cues[index] },
    get score() { return Math.round(sum / cues.length) },
    get chain() { return chain },
    get hits() { return hits },
    get best() { return best },
    get holding() { return pressed },
    get singing() { return !!this.current && this.current.from <= time && this.current.to > time },
    advance(next, down) {
      if (time > next || this.done) return
      let judgement
      // Integrate the overlap so short frames and long frames score equally.
      while (!this.done) {
        const c = this.current
        if (pressed && c.entry) c.held += Math.max(0, Math.min(next,c.to)-Math.max(time,c.from))
        if (next < c.to) break
        const ratio = Math.min(1,c.held/(c.to-c.from))
        c.mark = Math.round(42*c.entry + 58*ratio)
        chain = c.mark >= 62 ? chain+1 : 0
        if (chain) hits++
        best = Math.max(best,chain)
        sum += c.mark
        index++
        judgement = c.mark >= 90 ? '齐声' : c.mark >= 62 ? '合拍' : c.entry ? '再唱久一点' : '错过起拍'
      }
      time = next
      if (!this.done && down && !pressed) {
        const c = this.current
        const error = Math.abs(next-c.from)
        if (error < .36) c.entry = Math.max(c.entry, 1 - .65*error/.36)
      }
      pressed = down
      return judgement
    },
  }
}
