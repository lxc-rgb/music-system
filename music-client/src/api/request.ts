import axios from "axios";
import router from "@/router";

const BASE_URL = process.env.NODE_HOST;

axios.defaults.timeout = 5000; // 超时时间设置
axios.defaults.withCredentials = true; // true允许跨域
axios.defaults.baseURL = BASE_URL;
// 修改 Content-Type 为 JSON 格式
axios.defaults.headers.post["Content-Type"] = "application/json;charset=UTF-8";
axios.defaults.headers.put["Content-Type"] = "application/json;charset=UTF-8";

// 请求拦截器 - 确保 Content-Type 正确
axios.interceptors.request.use(
  (config) => {
    console.log("🚀 发送请求:", {
      url: config.url,
      method: config.method,
      headers: config.headers,
      data: config.data,
    });
    
    // 对于 POST 和 PUT 请求，确保使用 JSON 格式
    if ((config.method === 'post' || config.method === 'put') && 
        !(config.data instanceof FormData) &&
        config.headers['Content-Type'] !== 'multipart/form-data') {
      config.headers['Content-Type'] = 'application/json;charset=UTF-8';
    }
    
    return config;
  },
  (error) => {
    console.error("❌ 请求错误:", error);
    return Promise.reject(error);
  }
);

// 响应拦截器
axios.interceptors.response.use(
  (response) => {
    console.log("✅ 收到响应:", {
      url: response.config.url,
      status: response.status,
      data: response.data,
    });
    
    if (response.status === 200) {
      return Promise.resolve(response);
    } else {
      return Promise.reject(response);
    }
  },
  // 服务器状态码不是2开头的的情况
  (error) => {
    console.error("❌ 响应错误:", {
      message: error.message,
      status: error.response?.status,
      url: error.config?.url,
    });
    
    if (error.response?.status) {
      switch (error.response.status) {
        // 401: 未登录
        case 401:
          router.replace({
            path: "/",
            query: {},
          });
          break;
        case 403:
          // console.log('管理员权限已修改请重新登录')
          // 跳转登录页面，并将要浏览的页面fullPath传过去，登录成功后跳转需要访问的页面
          setTimeout(() => {
            router.replace({
              path: "/",
              query: {},
            });
          }, 1000);
          break;
        // 404请求不存在
        case 404:
          console.error("❌ 接口不存在:", error.config?.url);
          break;
        // 415不支持的媒体类型
        case 415:
          console.error("❌ 不支持的媒体类型，请检查 Content-Type");
          break;
        // 500服务器内部错误
        case 500:
          console.error("❌ 服务器内部错误");
          break;
      }
      return Promise.reject(error.response);
    }
    return Promise.reject(error);
  }
);

export function getBaseURL() {
  return BASE_URL;
}

/**
 * 封装get方法
 * @param url
 * @param params
 * @returns {Promise}
 */
export function get(url, params = {}) {
  return new Promise((resolve, reject) => {
    axios
      .get(url, { params })
      .then(
        (response) => resolve(response.data),
        (error) => reject(error)
      );
  });
}

/**
 * 封装post请求
 * @param url
 * @param data
 * @returns {Promise}
 */
export function post(url, data = {}) {
  return new Promise((resolve, reject) => {
    axios
      .post(url, data)
      .then(
        (response) => resolve(response.data),
        (error) => reject(error)
      );
  });
}

/**
 * 封装delete请求
 * @param url
 * @param data
 * @returns {Promise}
 */
export function deletes(url, data = {}) {
  return new Promise((resolve, reject) => {
    axios
      .delete(url, { data })
      .then(
        (response) => resolve(response.data),
        (error) => reject(error)
      );
  });
}

/**
 * 封装put请求
 * @param url
 * @param data
 * @returns {Promise}
 */
export function put(url, data = {}) {
  return new Promise((resolve, reject) => {
    axios
      .put(url, data)
      .then(
        (response) => resolve(response.data),
        (error) => reject(error)
      );
  });
}

/**
 * 封装表单格式的post请求（用于文件上传等特殊情况）
 * @param url
 * @param data
 * @returns {Promise}
 */
export function postForm(url, data = {}) {
  const formData = new FormData();
  Object.keys(data).forEach((key) => {
    formData.append(key, data[key]);
  });

  return new Promise((resolve, reject) => {
    axios
      .post(url, formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      })
      .then(
        (response) => resolve(response.data),
        (error) => reject(error)
      );
  });
}