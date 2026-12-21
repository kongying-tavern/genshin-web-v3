import { ref } from 'vue'

/** 彩蛋共享状态：按键序列、隐藏模式开关与选择器动画DOM。 */
export const easterEggMode = ref(false)
export const easterEggSequence = ref<string[]>([])
export const easterEggMotionClass = ref<string[]>([])
export const easterEggMotionDom = ref<HTMLElement | null>(null)
