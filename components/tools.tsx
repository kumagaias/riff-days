'use client'
import { useEffect, useRef, useState } from 'react'
import { detectPitch, nearestNote } from '@/lib/domain/pitch'
import { useApp } from './providers'
import { Button, Card, Select } from './ui'

/** Microphone audio is analysed here only; tracks stop on stop or leaving. */
export function Tuner() {
  const { t } = useApp()
  const [a4, setA4] = useState(440)
  const [running, setRunning] = useState(false)
  const [denied, setDenied] = useState(false)
  const [hz, setHz] = useState<number | null>(null)

  useEffect(() => {
    if (!running) return
    let stopped = false
    let frame = 0
    let cleanup = () => {}
    // Unsupported or insecure contexts have no mediaDevices; that lands in catch too.
    Promise.resolve()
      .then(() => navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }))
      .then((stream) => {
        const release = () => stream.getTracks().forEach((track) => track.stop())
        if (stopped) return release()
        const audio = new AudioContext()
        const analyser = audio.createAnalyser()
        analyser.fftSize = 4096
        audio.createMediaStreamSource(stream).connect(analyser)
        const buffer = new Float32Array(analyser.fftSize)
        let last = 0
        const tick = (now: number) => {
          if (now - last > 90) {
            last = now
            analyser.getFloatTimeDomainData(buffer)
            setHz(detectPitch(buffer, audio.sampleRate))
          }
          frame = requestAnimationFrame(tick)
        }
        frame = requestAnimationFrame(tick)
        cleanup = () => { release(); void audio.close() }
      })
      .catch(() => { setDenied(true); setRunning(false) })
    return () => { stopped = true; cancelAnimationFrame(frame); cleanup(); setHz(null) }
  }, [running])

  const note = hz ? nearestNote(hz, a4) : null
  return (
    <Card title={t('tuner')}>
      <p className="big" aria-live="polite">{note?.name ?? '–'}</p>
      <div className="meter" role="img" aria-label={note ? `${note.cents} cent` : ''}>{note && <i style={{ left: `${50 + note.cents}%` }} />}</div>
      <p className={note && Math.abs(note.cents) <= 5 ? 'good' : 'muted'}>{note ? `${hz!.toFixed(1)} Hz ・ ${note.cents > 0 ? '+' : ''}${note.cents} cent` : running ? t('listening') : t('micNote')}</p>
      {denied && <p className="warn">{t('micDenied')}</p>}
      <Select label={t('a4')} value={String(a4)} onChange={(v) => setA4(Number(v))} options={Array.from({ length: 21 }, (_, i) => ({ value: String(430 + i), label: String(430 + i) }))} />
      <Button onClick={() => { setDenied(false); setRunning(!running) }}>{t(running ? 'stop' : 'micStart')}</Button>
    </Card>
  )
}

export function Metronome() {
  const { t } = useApp()
  const [bpm, setBpm] = useState(100)
  const [beats, setBeats] = useState(4)
  const [running, setRunning] = useState(false)
  const [beat, setBeat] = useState(0)
  const audioRef = useRef<AudioContext | null>(null)

  useEffect(() => {
    const audio = audioRef.current
    if (!running || !audio) return
    let next = audio.currentTime + 0.05
    let count = 0
    const timers: number[] = []
    // Look-ahead scheduling keeps clicks steady even when timers jitter.
    const timer = window.setInterval(() => {
      while (next < audio.currentTime + 0.1) {
        const index = count % beats
        const osc = audio.createOscillator()
        const gain = audio.createGain()
        osc.frequency.value = index === 0 ? 1500 : 1000
        gain.gain.setValueAtTime(0.4, next)
        gain.gain.exponentialRampToValueAtTime(0.001, next + 0.05)
        osc.connect(gain).connect(audio.destination)
        osc.start(next)
        osc.stop(next + 0.06)
        timers.push(window.setTimeout(() => setBeat(index + 1), Math.max(0, (next - audio.currentTime) * 1000)))
        next += 60 / bpm
        count++
      }
    }, 25)
    return () => { clearInterval(timer); timers.forEach(clearTimeout); setBeat(0) }
  }, [running, bpm, beats])

  useEffect(() => () => void audioRef.current?.close(), [])

  function toggle() {
    audioRef.current ??= new AudioContext()
    void audioRef.current.resume()
    setRunning(!running)
  }
  return (
    <Card title={t('metronome')}>
      <p className="big">{bpm}</p>
      <p className="row" aria-hidden="true">{Array.from({ length: beats }, (_, i) => <span key={i} style={{ fontSize: 32 }} className={beat === i + 1 ? 'good' : 'muted'}>●</span>)}</p>
      <label className="field"><span>{t('bpm')}</span><input type="range" min={30} max={300} value={bpm} onChange={(e) => setBpm(Number(e.target.value))} /></label>
      <div className="row">
        {[-5, -1, 1, 5].map((d) => <Button key={d} variant="ghost" onClick={() => setBpm((b) => Math.min(300, Math.max(30, b + d)))}>{d > 0 ? `+${d}` : d}</Button>)}
      </div>
      <Select label={t('beats')} value={String(beats)} onChange={(v) => setBeats(Number(v))} options={[2, 3, 4, 5, 6, 7].map((n) => ({ value: String(n), label: String(n) }))} />
      <Button onClick={toggle}>{t(running ? 'stop' : 'startBeat')}</Button>
    </Card>
  )
}
