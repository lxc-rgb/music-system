<template>
  <audio 
    :src="audioSource" 
    controls="controls" 
    :ref="player" 
    preload="auto" 
    @canplay="canplay" 
    @timeupdate="timeupdate" 
    @ended="ended"
    @error="onAudioError"
    @loadstart="onLoadStart"
    @loadeddata="onLoadedData"
    @stalled="onStalled"
    @suspend="onSuspend"
    @play="onUserPlay"
    @pause="onUserPause">
    <!-- 添加多个源格式支持 -->
    <source :src="audioSource" type="audio/mpeg">
    <source :src="audioSource" type="audio/mp3">
    <source :src="audioSource" type="audio/wav">
    您的浏览器不支持音频播放。
  </audio>
</template>

<script lang="ts">
import { defineComponent, ref, getCurrentInstance, computed, watch, onMounted, nextTick } from "vue";
import { useStore } from "vuex";
import { HttpManager } from "@/api";
import { ElMessage } from 'element-plus';

export default defineComponent({
  name: 'AudioPlayer',
  setup() {
    const { proxy } = getCurrentInstance();
    const store = useStore();
    const divRef = ref<HTMLAudioElement>();
    const player = (el: HTMLAudioElement) => {
      divRef.value = el;
    };

    // 用户交互标记
    const userInteracted = ref(false);
    const audioLoadError = ref(false);
    const isLoading = ref(false);
    const isFirstLoad = ref(true); // 首次加载标记

    const songUrl = computed(() => store.getters.songUrl);
    const isPlay = computed(() => store.getters.isPlay);
    const volume = computed(() => store.getters.volume);
    const changeTime = computed(() => store.getters.changeTime);
    const autoNext = computed(() => store.getters.autoNext);

    // 处理音频源URL
    const audioSource = computed(() => {
      if (!songUrl.value) {
        console.warn('歌曲URL为空');
        return '';
      }
      
      const source = HttpManager.attachImageUrl(songUrl.value);
      console.log('音频源URL:', source);
      return source;
    });

    // 用户主动播放
    function onUserPlay() {
      userInteracted.value = true;
      console.log('用户主动播放');
      // 设置播放状态为true
      proxy.$store.commit("setIsPlay", true);
    }

    // 用户主动暂停
    function onUserPause() {
      console.log('用户主动暂停');
      proxy.$store.commit("setIsPlay", false);
    }

    // 音频错误处理
    function onAudioError(e: Event) {
      audioLoadError.value = true;
      const audio = e.target as HTMLAudioElement;
      
      console.error('音频加载错误:', {
        error: audio.error,
        errorCode: audio.error?.code,
        errorMessage: audio.error?.message,
        src: audio.src,
        networkState: audio.networkState,
        readyState: audio.readyState,
        currentSrc: audio.currentSrc
      });

      // 错误代码说明
      if (audio.error) {
        let errorMessage = '音频加载失败: ';
        switch (audio.error.code) {
          case 1:
            errorMessage += '用户中止了音频加载';
            break;
          case 2:
            errorMessage += '网络错误，音频文件无法加载';
            break;
          case 3:
            errorMessage += '音频解码错误，文件可能已损坏';
            break;
          case 4:
            errorMessage += '音频格式不支持或文件路径错误';
            break;
          default:
            errorMessage += '未知音频错误';
        }
        
        ElMessage.error(errorMessage);
      }

      // 重置播放状态
      proxy.$store.commit("setIsPlay", false);
      
      // 重置错误状态
      setTimeout(() => {
        audioLoadError.value = false;
      }, 3000);
    }

    // 音频开始加载
    function onLoadStart() {
      isLoading.value = true;
      audioLoadError.value = false;
      console.log('开始加载音频:', audioSource.value);
    }

    // 音频数据已加载
    function onLoadedData() {
      isLoading.value = false;
      console.log('音频数据已加载，可以播放');
    }

    // 音频加载被卡住
    function onStalled() {
      console.warn('音频加载被卡住，可能网络问题');
      ElMessage.warning('音频加载缓慢，请检查网络');
    }

    // 音频加载被暂停
    function onSuspend() {
      console.log('音频加载被暂停');
    }

    // 监听歌曲URL变化 - 关键修改：确保切换歌曲时自动播放
    watch(songUrl, async (newUrl, oldUrl) => {
      console.log('歌曲URL变化:', { oldUrl, newUrl });
      
      if (!newUrl) {
        console.error('歌曲URL为空!');
        ElMessage.warning('未找到音频文件');
        return;
      }

      if (newUrl !== oldUrl) {
        proxy.$store.commit("setCurTime", 0);
        audioLoadError.value = false;
        
        // 等待DOM更新和音频元素准备
        await nextTick();
        
        if (divRef.value) {
          console.log('新音频加载，重置播放器');
          
          // 重新加载音频
          divRef.value.load();
          
          // 关键修改：设置播放状态为true，触发自动播放
          // 延迟设置，确保音频已开始加载
          setTimeout(() => {
            if (userInteracted.value) {
              console.log('用户已交互，设置播放状态为true');
              proxy.$store.commit("setIsPlay", true);
            } else {
              console.log('等待用户交互，暂不自动播放');
            }
          }, 100);
        }
      }
    });

    // 监听播放状态变化
    watch(isPlay, async () => {
      if (!divRef.value || !songUrl.value) return;
      
      try {
        if (isPlay.value) {
          // 检查用户是否已经交互过
          if (!userInteracted.value) {
            console.log('等待用户交互后才能播放');
            ElMessage.info('请点击播放按钮开始播放');
            proxy.$store.commit("setIsPlay", false);
            return;
          }

          console.log('尝试播放音频...');
          
          // 关键修改：确保音频已加载完成再播放
          if (divRef.value.readyState < 2) {
            console.log('音频未准备好，等待加载完成');
            // 监听canplay事件，音频准备好后自动播放
            const playWhenReady = () => {
              divRef.value.play().then(() => {
                console.log('音频播放成功');
                divRef.value.removeEventListener('canplay', playWhenReady);
              }).catch(error => {
                console.error('播放失败:', error);
                divRef.value.removeEventListener('canplay', playWhenReady);
              });
            };
            divRef.value.addEventListener('canplay', playWhenReady);
          } else {
            await divRef.value.play();
            console.log('音频播放成功');
          }
        } else {
          if (divRef.value && !divRef.value.paused) {
            divRef.value.pause();
            console.log('音频已暂停');
          }
        }
      } catch (error: any) {
        console.error('播放控制错误:', error);
        
        if (error.name === 'NotAllowedError') {
          ElMessage.warning('请先与页面交互后再播放');
          userInteracted.value = false;
          proxy.$store.commit("setIsPlay", false);
        } else if (error.name === 'AbortError') {
          console.log('播放被中止');
        } else {
          ElMessage.error(`播放失败: ${error.message}`);
          proxy.$store.commit("setIsPlay", false);
        }
      }
    });

    // 跳到指定时刻播放
    watch(changeTime, () => {
      if (divRef.value && !isNaN(changeTime.value)) {
        divRef.value.currentTime = changeTime.value;
        console.log('跳转到指定时间:', changeTime.value);
      }
    });

    // 音量变化
    watch(volume, (value) => {
      if (divRef.value && !isNaN(value)) {
        divRef.value.volume = Math.max(0, Math.min(1, value));
      }
    });

    // 获取歌曲链接后准备播放
    function canplay() {
      if (divRef.value) {
        console.log('音频可以播放，时长:', divRef.value.duration);
        proxy.$store.commit("setDuration", divRef.value.duration);
        
        // 关键修改：音频准备好后自动播放（如果播放状态为true且用户已交互）
        if (isPlay.value && userInteracted.value) {
          console.log('音频准备就绪，开始播放');
          divRef.value.play().catch(error => {
            console.error('自动播放失败:', error);
            // 如果自动播放失败，重置播放状态
            if (error.name === 'NotAllowedError') {
              proxy.$store.commit("setIsPlay", false);
            }
          });
        }
        
        // 标记首次加载完成
        if (isFirstLoad.value) {
          isFirstLoad.value = false;
        }
      }
    }

    // 音乐播放时记录音乐的播放位置
    function timeupdate() {
      if (divRef.value) {
        proxy.$store.commit("setCurTime", divRef.value.currentTime);
      }
    }

    // 音乐播放结束时触发 - 自动播放下一首
    function ended() {
      console.log('音频播放结束');
      proxy.$store.commit("setIsPlay", false);
      proxy.$store.commit("setCurTime", 0);
      
      // 触发自动播放下一首
      proxy.$store.commit("setAutoNext", !autoNext.value);
    }

    onMounted(() => {
      console.log('音频组件挂载完成');
      
      // 初始化音量
      if (divRef.value && volume.value) {
        divRef.value.volume = volume.value;
      }
      
      // 添加全局用户交互监听
      const handleUserInteraction = () => {
        if (!userInteracted.value) {
          userInteracted.value = true;
          console.log('用户已与页面交互，允许自动播放');
          document.removeEventListener('click', handleUserInteraction);
          document.removeEventListener('touchstart', handleUserInteraction);
          document.removeEventListener('keydown', handleUserInteraction);
          
          // 用户交互后，如果当前有歌曲且播放状态为true，尝试播放
          if (songUrl.value && isPlay.value) {
            console.log('用户交互后尝试播放当前歌曲');
            setTimeout(() => {
              proxy.$store.commit("setIsPlay", true);
            }, 100);
          }
        }
      };

      document.addEventListener('click', handleUserInteraction);
      document.addEventListener('touchstart', handleUserInteraction);
      document.addEventListener('keydown', handleUserInteraction);

      // 检查初始状态，如果已经有歌曲URL且用户已交互，尝试播放
      if (songUrl.value && userInteracted.value) {
        console.log('组件挂载时已有歌曲，尝试播放');
        setTimeout(() => {
          proxy.$store.commit("setIsPlay", true);
        }, 500);
      }
    });

    return {
      audioSource,
      player,
      canplay,
      timeupdate,
      ended,
      onAudioError,
      onLoadStart,
      onLoadedData,
      onStalled,
      onSuspend,
      onUserPlay,
      onUserPause,
      userInteracted,
      audioLoadError,
      isLoading,
    };
  },
});
</script>

<style scoped>
audio {
  display: none;
}
</style>