import { onKeyUp } from '@vueuse/core'
import { useAreaStore } from 'src/stores/areaStore'
import { createNotify } from 'src/utils/notify'
import { ref } from 'vue'

const easterEggKeyAllow = [
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'KeyA',
  'KeyB',
]
const easterEggKeyClass: Record<string, string> = {
  ArrowLeft: 'key_arrow_left',
  ArrowRight: 'key_arrow_right',
  ArrowUp: 'key_arrow_up',
  ArrowDown: 'key_arrow_down',
  KeyA: 'key_a',
  KeyB: 'key_b',
}
const easterEggKeyIgnore = [
  'Tab',
  'CapsLock',
  'ShiftLeft',
  'ShiftRight',
  'AltLeft',
  'AltRight',
  'ControlLeft',
  'ControlRight',
  'Space',
  'Enter',
]
const easterEggOnSeq = [
  'ArrowUp',
  'ArrowUp',
  'ArrowDown',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ArrowLeft',
  'ArrowRight',
  'KeyB',
  'KeyA',
  'KeyB',
  'KeyA',
]
const easterEggOnSeqLen = easterEggOnSeq.length
const easterEggOnSeqStr = easterEggOnSeq.join('|')
const easterEggOffSeq = [
  'ArrowDown',
  'ArrowDown',
  'ArrowUp',
  'ArrowUp',
  'ArrowRight',
  'ArrowLeft',
  'ArrowRight',
  'ArrowLeft',
  'KeyA',
  'KeyB',
  'KeyA',
  'KeyB',
]
const easterEggOffSeqLen = easterEggOffSeq.length
const easterEggOffSeqStr = easterEggOffSeq.join('|')
const easterEggMaxSeqLen = Math.max(easterEggOnSeqLen, easterEggOffSeqLen)

let instance: ReturnType<typeof createEasterEgg> | null = null

/** 秘笈按键监听注册在常驻层，动画样式由横屏地区选择器共享。 */
export function useEasterEgg() {
  if (!instance) {
    instance = createEasterEgg()
  }
  return instance
}

function createEasterEgg() {
  const areaStore = useAreaStore()
  const easterEggSequence = ref<string[]>([])
  const easterEggMotionClass = ref<string[]>([])

  function easterEggMotionHandler() {
    easterEggMotionClass.value = []
  }

  onKeyUp(true, (e) => {
    const code = e.code || ''
    if (easterEggKeyIgnore.includes(code)) {
      return
    }
    else if (easterEggKeyAllow.includes(code)) {
      const className = easterEggKeyClass[code] || ''
      const classArr = className
        ? ['key_motion', className]
        : []

      easterEggSequence.value.push(code)
      if (easterEggSequence.value.length > easterEggMaxSeqLen) {
        easterEggSequence.value.splice(
          0,
          easterEggSequence.value.length - easterEggMaxSeqLen,
        )
      }
      easterEggMotionClass.value = classArr
    }
    else {
      easterEggSequence.value = []
    }

    if (
      easterEggSequence.value.length >= easterEggOnSeqLen
      && easterEggSequence.value.slice(-easterEggOnSeqLen).join('|')
      === easterEggOnSeqStr
    ) {
      if (!areaStore.easterEggMode) {
        createNotify('输入秘笈成功！开启隐藏模式！', '', 'bottom')
      }
      areaStore.easterEggMode = true
      easterEggSequence.value = []
    }
    else if (
      easterEggSequence.value.length >= easterEggOffSeqLen
      && easterEggSequence.value.slice(-easterEggOffSeqLen).join('|')
      === easterEggOffSeqStr
    ) {
      if (areaStore.easterEggMode) {
        createNotify('输入秘笈成功！关闭隐藏模式！', '', 'bottom')
      }
      areaStore.easterEggMode = false
      easterEggSequence.value = []
    }
  })

  return { easterEggMotionClass, easterEggMotionHandler }
}
