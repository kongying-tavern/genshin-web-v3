<!-- 点击地图上的点位的弹窗 -->
<script setup lang="ts">
import { openURL } from 'quasar'
import { noImageUrl } from 'src/shared/constants'
import { rythmAranaIsSupported, rythmAranaPlay } from 'src/utils/rythmArana'
import { ttsIsPlaying, ttsIsSupported, ttsSpeechPlay } from 'src/utils/tts'
import { usePopupLayer } from '../hooks/usePopupLayer'

interface PopupLayerEvent {
  target: {
    options: {
      data: Record<string, any>
      icon: { options: { teleport?: boolean } }
    }
  }
}

const props = defineProps<{ layer: PopupLayerEvent }>()
const emit = defineEmits<{
  callback: [value: [PopupLayerEvent, boolean]]
  close: []
}>()

const {
  layerData,
  fullImgWindow,
  marked,
  teleportType,
  markLayer,
  closeLayer,
} = usePopupLayer(() => props.layer, emit)
</script>

<template>
  <div id="opened_popup row" class="q-pa-md">
    <div class="text">
      <div class="title">
        {{ layerData.markerTitle }}
      </div>
      <div class="id">
        id:{{ layerData.id }}
      </div>
      <q-separator spaced />
      <div class="info scroll hide-scrollbar">
        {{ layerData.content }}
      </div>
      <div class="layer_img_content">
        <q-img
          v-if="!teleportType"
          class="layer_img"
          :src="
            layerData.picture == ''
              ? noImageUrl
              : layerData.picture
          "
          spinner-color="primary"
          style="cursor: pointer"
          @click="fullImgWindow = true"
        >
          <template #error>
            <div class="absolute-full flex flex-center bg-primary text-white">
              没有相关图片
            </div>
          </template>
        </q-img>
        <q-avatar
          v-if="rythmAranaIsSupported(layerData.content)"
          class="music_btn hover_active_btn"
          icon="mdi-music-circle-outline"
          font-size="30px"
          text-color="white"
          @click="rythmAranaPlay(layerData.content)"
        />
        <q-avatar
          v-if="ttsIsSupported"
          class="sound_btn hover_active_btn"
          :icon="ttsIsPlaying ? 'mdi-volume-off' : 'mdi-volume-high'"
          font-size="30px"
          text-color="white"
          @click="ttsSpeechPlay(layerData.content)"
        />
        <q-avatar
          v-if="layerData.videoPath != ''"
          class="video_btn"
          icon="mdi-play-speed"
          font-size="50px"
          text-color="white"
          @click="openURL(layerData.videoPath)"
        >
          <q-tooltip> 点击播放视频 </q-tooltip>
        </q-avatar>
      </div>
    </div>
    <div
      v-if="!teleportType"
      class="toggle_btn row justify-between items-center"
      :class="{
        on: marked,
        off: !marked,
      }"
      @click="markLayer"
    >
      <div class="text_first col">
        未完成
      </div>
      <div class="text_last col">
        已完成
      </div>
      <div class="thumb">
        <div class="thumb_sign" />
      </div>
    </div>
    <div class="close_btn" @click="closeLayer" />
    <!-- 查看大图弹窗 -->
    <q-dialog v-model="fullImgWindow">
      <q-card style="width: 50vw; height: 50vh">
        <q-img
          class="layer_img"
          :src="
            layerData.picture == ''
              ? noImageUrl
              : layerData.picture
          "
          style="height: 100%; width: 100%"
          spinner-color="primary"
        >
          <template #error>
            <div class="absolute-full flex flex-center bg-primary text-white">
              没有相关图片
            </div>
          </template>
        </q-img>
      </q-card>
    </q-dialog>
    <div class="opened_popup_down" />
  </div>
</template>

<style lang="scss" scoped>
.layer_img_content .hover_active_btn {
  opacity: 0.6;
}
.layer_img_content:hover .hover_active_btn {
  opacity: 1;
}

.title {
  font-size: 16rem;
  color: #4b5368;
  max-width: 90%;
}
.info {
  font-size: 14rem;
  color: #4b5368;
  margin-top: 10rem;
  white-space: pre-line;
  max-height: 300rem;
}
.layer_img {
  display: block;
  margin: 0 auto;
  width: 200rem;
  height: 200rem;
}
.video_btn {
  position: absolute;
  left: 68%;
  top: 60%;
  cursor: pointer;
}

.sound_btn {
  position: absolute;
  right: 0;
  top: 0;
  cursor: pointer;
}

.music_btn {
  position: absolute;
  left: 0;
  top: 0;
  cursor: pointer;
}
</style>
