import type { Ref } from 'vue'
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

/** 秘笈按键序列与动画样式，属于地区选择器的组件私有状态。 */
export function useEasterEgg(motionDom: Ref<HTMLElement | null>) {
  const areaStore = useAreaStore()
  const easterEggSequence = ref<string[]>([])
  const easterEggMotionClass = ref<string[]>([])

  function easterEggMotionHandler() {
    easterEggMotionClass.value = []
  }

  onKeyUp(true, (e) => {
    const dom = motionDom.value
    if (dom) {
      dom.removeEventListener('animationend', easterEggMotionHandler)
      dom.addEventListener('animationend', easterEggMotionHandler)
    }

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

  return { easterEggMotionClass }
}
