// 语音播报（Web Speech API）
let enabled = true
let zhVoice = null

function pickVoice() {
  if (!('speechSynthesis' in window)) return
  const voices = window.speechSynthesis.getVoices()
  zhVoice =
    voices.find((v) => /zh[-_]CN/i.test(v.lang)) ||
    voices.find((v) => /^zh/i.test(v.lang)) ||
    voices.find((v) => /chinese|中文/i.test(v.name)) ||
    null
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  pickVoice()
  window.speechSynthesis.onvoiceschanged = pickVoice
}

export function setVoiceEnabled(v) {
  enabled = v
  if (!v) cancelSpeech()
}

export function speak(text, { priority = false } = {}) {
  if (!enabled || !text || !('speechSynthesis' in window)) return
  try {
    if (priority) window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'zh-CN'
    u.rate = 1.05
    if (zhVoice) u.voice = zhVoice
    window.speechSynthesis.speak(u)
  } catch {
    /* 忽略语音合成异常 */
  }
}

export function cancelSpeech() {
  if ('speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel()
    } catch {
      /* noop */
    }
  }
}
