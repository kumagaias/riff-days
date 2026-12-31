/** YIN fundamental frequency estimate. Returns null for silence or unclear input. */
export function detectPitch(samples: Float32Array, sampleRate: number): number | null {
  let energy = 0
  for (const s of samples) energy += s * s
  if (Math.sqrt(energy / samples.length) < 0.01) return null
  const half = Math.floor(samples.length / 2)
  const maxTau = Math.min(half, Math.ceil(sampleRate / 40))
  const diff = new Float32Array(maxTau)
  for (let tau = 1; tau < maxTau; tau++) {
    let sum = 0
    for (let i = 0; i < half; i++) {
      const d = samples[i]! - samples[i + tau]!
      sum += d * d
    }
    diff[tau] = sum
  }
  let running = 0
  const norm = new Float32Array(maxTau)
  norm[0] = 1
  for (let tau = 1; tau < maxTau; tau++) {
    running += diff[tau]!
    norm[tau] = running ? (diff[tau]! * tau) / running : 1
  }
  for (let tau = Math.floor(sampleRate / 1500); tau < maxTau - 1; tau++) {
    if (tau < 2 || norm[tau]! >= 0.12) continue
    while (tau + 1 < maxTau - 1 && norm[tau + 1]! < norm[tau]!) tau++
    const [a, b, c] = [norm[tau - 1]!, norm[tau]!, norm[tau + 1]!]
    const shift = (a - c) / (2 * (a - 2 * b + c) || 1)
    return sampleRate / (tau + shift)
  }
  return null
}

const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

export function nearestNote(frequency: number, a4 = 440): { name: string; cents: number } {
  const midi = 69 + 12 * Math.log2(frequency / a4)
  const nearest = Math.round(midi)
  return { name: `${NOTES[((nearest % 12) + 12) % 12]}${Math.floor(nearest / 12) - 1}`, cents: Math.round((midi - nearest) * 100) }
}
