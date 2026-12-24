import { ref } from 'vue'

// 语音能力在加载时探测一次即可，运行时不变
const isSupported = !!window?.SpeechSynthesisUtterance && !!window?.speechSynthesis
const isPlaying = ref(false)
const player = isSupported
  ? new window.SpeechSynthesisUtterance()
  : null

if (player) {
  player.lang = 'zh-CN'
  player.pitch = 1.5
  player.onstart = () => {
    isPlaying.value = true
  }
  player.onend = () => {
    isPlaying.value = false
  }
  player.onerror = () => {
    isPlaying.value = false
  }
}

function speak(text = '') {
  if (!isSupported || !player) {
    return
  }

  if (isPlaying.value) {
    window?.speechSynthesis.cancel()
    isPlaying.value = false
  }
  else {
    const cleanText = text.replace(/[【】]/gu, '')
    player.text = cleanText
    window?.speechSynthesis.cancel()
    window?.speechSynthesis.speak(player)
  }
}

/** 语音朗读能力：播放状态、支持探测与播放控制。 */
export function useTts() {
  return {
    isSupported,
    isPlaying,
    speak,
  }
}
