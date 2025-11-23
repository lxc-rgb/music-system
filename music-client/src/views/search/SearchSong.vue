<template>
  <div class="search-song">
    <song-list :songList="currentSongList"></song-list>
  </div>
</template>

<script lang="ts">
import { defineComponent, ref, computed, watch, onMounted, getCurrentInstance } from "vue";
import { useStore } from "vuex";
import { useRoute } from "vue-router"; // 导入 useRoute
import SongList from "@/components/SongList.vue";
import { HttpManager } from "@/api";

export default defineComponent({
  components: {
    SongList,
  },
  setup() {
    const store = useStore();
    const route = useRoute(); // 使用 useRoute 获取路由信息
    const { proxy } = getCurrentInstance(); // 在 setup 开头获取 proxy

    const currentSongList = ref([]); // 存放的音乐
    const searchWord = computed(() => store.getters.searchWord);
    
    watch(searchWord, (value) => {
      searchSong(value);
    });

    // 搜索音乐
    async function searchSong(value) {
      if (!value) {
        currentSongList.value = [];
        return;
      }
      const result = (await HttpManager.getSongOfSingerName(value)) as ResponseBody;
      if (!result.data.length) {
        currentSongList.value = [];
        // 使用在 setup 开头获取的 proxy
        (proxy as any).$message({
          message: "暂时没有相关歌曲",
          type: "warning",
        });
      } else {
        currentSongList.value = result.data;
      }
    }

    onMounted(() => {
      // 使用 route.query 而不是 proxy.$route.query
      searchSong(route.query.keywords as string);
    });

    return {
      currentSongList,
    };
  },
});
</script>