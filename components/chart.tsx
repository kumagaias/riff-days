import { parseLine } from '@/lib/domain/chords'

/** Plain-text lyrics with [chord] markers. React escapes everything; no HTML is executed. */
export function Chart({ text, size }: { text: string; size?: number }) {
  return (
    <div className="chart" style={size ? { fontSize: size } : undefined}>
      {text.split('\n').map((line, i) => (
        <div key={i}>
          {parseLine(line).map((seg, j) => (
            <span key={j} className={seg.chord ? 'seg has' : 'seg'}>{seg.chord && <b>{seg.chord}</b>}{seg.text || '\u00a0'}</span>
          ))}
        </div>
      ))}
    </div>
  )
}
