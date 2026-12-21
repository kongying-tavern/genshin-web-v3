import { onKeyUp } from '@vueuse/core'
import { createNotify } from 'src/utils/notify'
import { ref } from 'vue'

/** 彩蛋状态在模块级共享，area 的派生计算与选择器组件都要读取。 */
export const easterEggMode = ref(false)
export const easterEggSequence = ref([])
export const easterEggMotionClass = ref([])
export const easterEggMotionDom = ref(null)

const easterEggKeyAllow = [
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'KeyA',
  'KeyB',
]
const easterEggKeyClass = {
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

function easterEggMotionHandler() {
  easterEggMotionClass.value = []
}

/** 绑定秘笈按键监听，需在组件 setup 中调用。 */
export function useEasterEgg() {
  onKeyUp(true, (e) => {
    easterEggMotionDom.value.removeEventListener(
      'animationend',
      easterEggMotionHandler,
    )
    easterEggMotionDom.value.addEventListener(
      'animationend',
      easterEggMotionHandler,
    )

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
      if (!easterEggMode.value) {
        createNotify('输入秘笈成功！开启隐藏模式！', '', 'bottom')
      }
      easterEggMode.value = true
      easterEggSequence.value = []
    }
    else if (
      easterEggSequence.value.length >= easterEggOffSeqLen
      && easterEggSequence.value.slice(-easterEggOffSeqLen).join('|')
      === easterEggOffSeqStr
    ) {
      if (easterEggMode.value) {
        createNotify('输入秘笈成功！关闭隐藏模式！', '', 'bottom')
      }
      easterEggMode.value = false
      easterEggSequence.value = []
    }
  })

  return {
    easterEggMode,
    easterEggSequence,
    easterEggMotionClass,
    easterEggMotionDom,
  }
}
