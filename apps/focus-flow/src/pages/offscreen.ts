function playAlert() {
  const context = new AudioContext()
  const gain = context.createGain()
  gain.connect(context.destination)
  gain.gain.setValueAtTime(0.0001, context.currentTime)
  gain.gain.exponentialRampToValueAtTime(0.3, context.currentTime + 0.03)
  gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 1.2)

  for (const [index, frequency] of [660, 880].entries()) {
    const oscillator = context.createOscillator()
    oscillator.frequency.value = frequency
    oscillator.connect(gain)
    oscillator.start(context.currentTime + index * 0.25)
    oscillator.stop(context.currentTime + 0.5 + index * 0.25)
  }
}

chrome.runtime.onMessage.addListener((message: { type?: string }) => {
  if (message.type === 'PLAY_BREAK_SOUND') playAlert()
})
