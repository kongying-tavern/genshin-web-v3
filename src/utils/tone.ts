const toneConstructor = window.AudioContext
  || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext

export const toneIsSupported = Boolean(toneConstructor)

export const toneFreqBase = 440 // Note 'A'

export function toneFrequency(freq = 0, step = 0) {
  return freq * 2 ** (step / 12)
}

export const toneNotes: Record<string, number> = {
  'C': toneFrequency(toneFreqBase, -9), // Do    C
  '♭D': toneFrequency(toneFreqBase, -8), //       ♯C    ♭D
  'D': toneFrequency(toneFreqBase, -7), // Re    D
  '♭E': toneFrequency(toneFreqBase, -6), //       ♯D    ♭E
  'E': toneFrequency(toneFreqBase, -5), // Mi    E
  'F': toneFrequency(toneFreqBase, -4), // Fa    F
  '♭G': toneFrequency(toneFreqBase, -3), //       ♯F    ♭G
  'G': toneFrequency(toneFreqBase, -2), // So    G
  '♭A': toneFrequency(toneFreqBase, -1), //       ♯G    ♭A
  'A': toneFrequency(toneFreqBase, 0), // La    A
  '♭B': toneFrequency(toneFreqBase, 1), //       ♯A    ♭B
  'B': toneFrequency(toneFreqBase, 2), // Ti    B
}

export function toneNormalizeNote(noteKey = '') {
  if (!noteKey) {
    return ''
  }

  // Normalize sharp and flat marks
  if (/^b[A-G]/iu.test(noteKey)) {
    noteKey = noteKey.replace(/^b/giu, '♭')
  }
  if (/^#[A-G]/iu.test(noteKey)) {
    noteKey = noteKey.replace(/^#/gu, '♯')
  }

  // Change sharps to equivalent flats
  const noteKeySequence = 'CDEFGAB'
  const reTransSharp2Flat = /♯(?<key>[CDFGA])/iu
  const reTransSharp2Norm = /♯(?<key>[EB])/iu
  const reTransFlat2Norm = /♭(?<key>[CF])/iu
  let reTransMatch = null
  if ((reTransMatch = noteKey.match(reTransSharp2Flat))) {
    const key = reTransMatch?.groups?.key || ''
    const keyIndex = noteKeySequence.indexOf(key)
    const nextIndex = (keyIndex + 1) % noteKeySequence.length
    noteKey = `♭${noteKeySequence.substring(nextIndex, nextIndex + 1)}`
  }
  else if ((reTransMatch = noteKey.match(reTransSharp2Norm))) {
    const key = reTransMatch?.groups?.key || ''
    const keyIndex = noteKeySequence.indexOf(key)
    const nextIndex = (keyIndex + 1) % noteKeySequence.length
    noteKey = noteKeySequence.substring(nextIndex, nextIndex + 1)
  }
  else if ((reTransMatch = noteKey.match(reTransFlat2Norm))) {
    const key = reTransMatch?.groups?.key || ''
    const keyIndex = noteKeySequence.indexOf(key)
    const prevIndex
      = (keyIndex + noteKeySequence.length - 1) % noteKeySequence.length
    noteKey = noteKeySequence.substring(prevIndex, prevIndex + 1)
  }
  return noteKey
}

export interface ToneNote {
  key: string
  beat: number
  gap: number
}

export function tonePlay(noteList: ToneNote[] = [], bpm = 60) {
  if (!toneConstructor) {
    return
  }

  const beatPeriod = 60 / bpm
  const context = new toneConstructor()
  const osc = context.createOscillator()
  const gainNode = context.createGain()
  osc.type = 'sine'
  let timeline = 0

  for (const noteItem of noteList) {
    const key = noteItem.key
    const keyNormalized = toneNormalizeNote(key)
    const shift = (+noteItem.gap | 0) * 12
    const noteFreq
      = shift !== 0
        ? toneFrequency(toneNotes[keyNormalized], shift)
        : toneNotes[keyNormalized]
    const duration = (+noteItem.beat || 0) * beatPeriod

    osc?.frequency?.setValueAtTime(noteFreq, timeline)
    gainNode?.gain?.setValueAtTime(0, timeline)
    gainNode?.gain?.linearRampToValueAtTime(1, timeline + 0.01 * duration)
    gainNode?.gain?.exponentialRampToValueAtTime(0.5, timeline + duration)

    timeline += duration
  }

  osc?.connect(gainNode)
  gainNode?.connect(context?.destination)
  // 播放结束后释放 AudioContext，避免连续触发曲调耗尽浏览器活跃上下文上限
  osc.onended = () => {
    void context.close()
  }
  osc?.start()
  osc?.stop(timeline)
}
