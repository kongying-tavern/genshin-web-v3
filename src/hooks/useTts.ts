import { computed, ref } from 'vue'

/** 语音朗读能力：播放状态、支持探测与播放控制。 */
export function useTts() {
  const isSupported = computed(
    () => !!window?.SpeechSynthesisUtterance && !!window?.speechSynthesis,
  )
  const isPlaying = ref(false)
  const player = window?.SpeechSynthesisUtterance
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
  }

  function speak(text = '') {
    if (!isSupported.value || !player) {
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

  return {
    isSupported,
    isPlaying,
    speak,
  }
}
