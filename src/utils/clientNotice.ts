import { Dialog } from 'quasar'
import {
  downloadClientDocUrl,
  joinDocUrl,
  siteUrl,
} from 'src/shared/siteUrls'
import { ref } from 'vue'
import { isOfficialClient } from './clientEnv'

const nonOfficialMsgVisible = ref(false)

export function showNonOfficialMsg() {
  if (nonOfficialMsgVisible.value) {
    return
  }

  if (!isOfficialClient.value) {
    nonOfficialMsgVisible.value = true
    Dialog.create({
      title: '【空荧酒馆】通知',
      html: true,
      ok: false,
      cancel: false,
      message: `
          <div class="text-bold">
            <div class="text-red">你使用的软件非官方出品，使用中出现的一切问题我方概不负责。</div>
            <div class="text-red">本地图为 <span class="text-teal">空荧酒馆</span> 提供的网页版本。</div>
            <div>&nbsp;</div>
            <div><span class="text-teal">空荧酒馆</span> 暂未提供手机客户端</div>
            <div>手机请使用官网：<a target="_blank" href="${siteUrl}">yuanshen.site</a></div>
            <div>电脑客户端下载：<a target="_blank" href="${downloadClientDocUrl}">点此下载</a></div>
            <div>&nbsp;</div>
            <div>急缺美术，如果您是 UI/UX 设计师，可以 <a target="_blank" href="${joinDocUrl}">加入开发</a>，以推进移动端开发进度</div>
          </div>
        `,
      persistent: true,
    })
  }
}
