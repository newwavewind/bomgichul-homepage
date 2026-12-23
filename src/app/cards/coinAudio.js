// One filtered noise loop per gesture. Fade between strokes even while held still.
function startScratch({ ctx, noise, bus, volume }) {
  const source = ctx.createBufferSource()
  const grit = ctx.createBiquadFilter()
  const envelope = ctx.createGain()
  const gain = envelope.gain
  source.buffer = noise
  source.loop = true
  grit.type = 'bandpass'
  grit.Q.value = 1.35
  grit.frequency.value = 2100
  gain.value = 0
  source.connect(grit).connect(envelope).connect(bus)
  source.onended = () => { source.disconnect(); grit.disconnect(); envelope.disconnect() }
  source.start()
  let last = ctx.currentTime
  return {
    rub(distance) {
      if (!distance) return
      const now = ctx.currentTime
      const speed = Math.min(1, distance / Math.max(8, (now - last) * 1700))
      last = now
      grit.frequency.setTargetAtTime(1100 + 2200 * speed, now, 0.012)
      source.playbackRate.setTargetAtTime(0.75 + speed * 0.6, now, 0.01)
      gain.cancelScheduledValues(now)
      gain.setTargetAtTime(volume * (0.13 + speed * 0.27), now, 0.005)
      gain.setTargetAtTime(0, now + 0.025, 0.017)
    },
    stop() {
      const now = ctx.currentTime
      gain.cancelScheduledValues(now)
      gain.setTargetAtTime(0, now, 0.006)
      source.stop(now + 0.036)
    },
  }
}

let context
let buffer
export function startCoinScratch() {
  if (document.hidden) return
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext
    if (!AudioContext) return
    if (!context || context.state === 'closed') {
      context = new AudioContext({latencyHint:'interactive'})
      buffer = context.createBuffer(1,Math.floor(context.sampleRate * 0.6),context.sampleRate)
      const samples = buffer.getChannelData(0)
      for(let n=0;n<samples.length;n++)samples[n]=Math.random()*2-1
    }
    if (context.state !== 'running') void context.resume().catch(()=>{})
    return startScratch({ctx:context, noise:buffer, bus:context.destination, volume:0.52})
  } catch { /* Drawing also works without Web Audio. */ }
}
