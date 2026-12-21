// web 层语音呈现（TTS lang 随 locale）；service 只发 speak 事件
import { getLocale, onLocale } from 'petal-map-service'

let enabled = true
let matchedVoice = null

function pickVoice() {
  if (!('speechSynthesis' in window)) return
  const voices = window.speechSynthesis.getVoices()
  const loc = getLocale().toLowerCase()
  const pref = loc.split('-')[0]
  matchedVoice =
    voices.find((v) => v.lang.replace('_', '-').toLowerCase() === loc) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(pref)) ||
    null
}
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  pickVoice()
  window.speechSynthesis.onvoiceschanged = pickVoice
}
onLocale(() => pickVoice())

export function setVoiceEnabled(v) {
  enabled = v
  if (!v) cancelSpeech()
}
export function speak(text, { priority = false } = {}) {
  if (!enabled || !text || !('speechSynthesis' in window)) return
  try {
    if (priority) window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = getLocale()
    u.rate = 1.05
    if (matchedVoice) u.voice = matchedVoice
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
