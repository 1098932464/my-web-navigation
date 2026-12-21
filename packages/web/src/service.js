// web 桥接（职责收敛）：仅做 service 实例 ↔ vue store / 呈现层适配。
// 单向数据流：service 事件/返回 → store → 组件；组件 emit → action → service。
import { createService, t } from 'petal-map-service'
import { store } from './store.js'
import { toast } from './toast.js'
import { speak, cancelSpeech, setVoiceEnabled } from './speech.js'

const svc = createService({ state: store })

svc.on('notify', (p) => toast(p.key ? t(p.key, p.params) : p.message, p.type || 'info', p.duration))
svc.on('announce', (p) => speak(p.key ? t(p.key, p.params) : p.message, { priority: p.priority }))
svc.on('cancel-announce', () => cancelSpeech())
svc.on('voice-change', (v) => setVoiceEnabled(v))

export default svc
