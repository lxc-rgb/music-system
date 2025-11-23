import { getCurrentInstance, computed } from "vue";
import { useStore } from "vuex";
import { useRouter } from 'vue-router';
import { LocationQueryRaw } from "vue-router";
import { RouterName } from "@/enums";
import { HttpManager } from "@/api";
import axios, { AxiosError } from 'axios';
import { ElMessage } from 'element-plus';

interface routerOptions {
  path?: string;
  query?: LocationQueryRaw;
}

// 定义错误类型接口
interface DownloadError extends Error {
  code?: string;
  response?: {
    status: number;
    data?: any;
  };
  request?: any;
}

export default function () {
  const { proxy } = getCurrentInstance();
  const store = useStore();
  const token = computed(() => store.getters.token);
  const router = useRouter();

  function getUserSex(sex: number) {
    if (sex === 0) {
      return "女";
    } else if (sex === 1) {
      return "男";
    }
    return "未知";
  }

  // 获取歌曲名
  function getSongTitle(str: string) {
    return str.split("-")[1];
  }

  // 获取歌手名
  function getSingerName(str: string) {
    return str.split("-")[0];
  }

  // 判断登录状态
  function checkStatus(status?: boolean) {
    if (!token.value) {
      if (status !== false) {
        ElMessage({
          message: "请先登录",
          type: "warning",
        });
      }
      return false;
    }
    return true;
  }

  // 播放
  function playMusic({ id, url, pic, index, name, lyric, currentSongList }: {
    id: number;
    url: string;
    pic: string;
    index: number;
    name: string;
    lyric: string;
    currentSongList: any[];
  }) {
    const songTitle = getSongTitle(name);
    const singerName = getSingerName(name);
    proxy.$store.dispatch("playMusic", {
      id,
      url,
      pic,
      index,
      songTitle,
      singerName,
      lyric,
      currentSongList,
    });
  }

  function getFileName(path: string) {
    if (!path) return 'unknown.mp3';
    const parts = path.split('/');
    return parts[parts.length - 1] || 'unknown.mp3';
  }

  // 下载 - 修复类型错误
  async function downloadMusic({ songUrl, songName }: { songUrl: string; songName?: string }) {
    if (!songUrl) {
      ElMessage({
        message: "下载链接为空！",
        type: "error",
      });
      console.error("下载链接为空！");
      return;
    }

    try {
      // 显示下载开始提示
      ElMessage({
        message: "开始下载，请稍候...",
        type: "info",
        duration: 2000
      });

      const fileName = getFileName(songUrl);
      
      // 构建完整的下载 URL
      let downUrl: string;
      if (songUrl.startsWith('http')) {
        // 如果是完整 URL，直接使用
        downUrl = songUrl;
      } else if (songUrl.startsWith('/')) {
        // 如果是绝对路径，拼接基础 URL
        downUrl = HttpManager.attachImageUrl(songUrl);
      } else {
        // 如果是相对路径，添加到下载路径
        downUrl = HttpManager.attachImageUrl(`/download/${songUrl}`);
      }

      console.log("下载文件信息:", {
        originalUrl: songUrl,
        downloadUrl: downUrl,
        fileName: fileName,
        songName: songName
      });

      // 发送下载请求
      const response = await axios.get(downUrl, {
        responseType: 'blob',
        timeout: 30000, // 30秒超时
        onDownloadProgress: (progressEvent) => {
          // 可以在这里添加进度提示
          if (progressEvent.lengthComputable) {
            const percentComplete = (progressEvent.loaded / progressEvent.total) * 100;
            console.log(`下载进度: ${percentComplete.toFixed(2)}%`);
          }
        }
      });

      // 检查响应状态
      if (response.status !== 200) {
        throw new Error(`服务器返回错误状态: ${response.status}`);
      }

      // 检查响应数据
      if (!response.data || response.data.size === 0) {
        throw new Error("下载的文件为空");
      }

      // 创建 blob URL
      const blob = new Blob([response.data], { 
        type: response.headers['content-type'] || 'application/octet-stream' 
      });
      
      // 检查 blob 大小
      if (blob.size === 0) {
        throw new Error("创建的文件为空");
      }

      const blobUrl = window.URL.createObjectURL(blob);

      // 创建下载链接
      const link = document.createElement('a');
      link.href = blobUrl;
      
      // 设置下载文件名
      const downloadFileName = songName ? `${songName}.mp3` : fileName;
      link.download = downloadFileName;
      link.style.display = 'none';

      // 添加到 DOM 并触发下载
      document.body.appendChild(link);
      link.click();

      // 清理资源
      setTimeout(() => {
        window.URL.revokeObjectURL(blobUrl);
        document.body.removeChild(link);
      }, 100);

      // 下载成功提示
      ElMessage({
        message: `"${downloadFileName}" 下载成功`,
        type: "success",
      });

    } catch (error: unknown) {
      console.error("下载失败:", error);
      
      let errorMessage = "下载失败";
      
      // 使用类型守卫检查错误类型
      if (axios.isAxiosError(error)) {
        // Axios 错误
        const axiosError = error as AxiosError;
        if (axiosError.code === 'ECONNABORTED') {
          errorMessage = "下载超时，请重试";
        } else if (axiosError.response) {
          // 服务器返回错误状态码
          switch (axiosError.response.status) {
            case 404:
              errorMessage = "文件不存在";
              break;
            case 403:
              errorMessage = "没有下载权限";
              break;
            case 500:
              errorMessage = "服务器错误";
              break;
            default:
              errorMessage = `服务器错误: ${axiosError.response.status}`;
          }
        } else if (axiosError.request) {
          // 请求发送但无响应
          errorMessage = "网络连接失败，请检查网络";
        } else {
          // 其他错误
          errorMessage = axiosError.message || "未知错误";
        }
      } else if (error instanceof Error) {
        // 普通 Error 对象
        errorMessage = error.message || "未知错误";
      } else {
        // 其他未知错误类型
        errorMessage = "发生未知错误";
      }

      ElMessage({
        message: errorMessage,
        type: "error",
        duration: 5000
      });
    }
  }

  // 导航索引
  function changeIndex(value: string) {
    proxy.$store.commit("setActiveNavName", value);
  }

  // 路由管理
  function routerManager(routerName: string | number, options: routerOptions) {
    switch (routerName) {
      case RouterName.Search:
        router.push({ path: options.path, query: options.query });
        break;
      case RouterName.Home:
      case RouterName.SongSheet:
      case RouterName.SongSheetDetail:
      case RouterName.Singer:
      case RouterName.SingerDetail:
      case RouterName.Personal:
      case RouterName.PersonalData:
      case RouterName.Setting:
      case RouterName.SignIn:
      case RouterName.SignUp:
      case RouterName.SignOut:
      case RouterName.Lyric:
      case RouterName.Error:
      default:
        router.push({ path: options.path });
        break;
    }
  }

  function goBack(step = -1) {
    router.go(step);
  }

  return {
    getUserSex,
    getSongTitle,
    getSingerName,
    changeIndex,
    checkStatus,
    playMusic,
    routerManager,
    goBack,
    downloadMusic,
  };
}