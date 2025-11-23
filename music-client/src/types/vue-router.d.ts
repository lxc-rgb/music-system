import { Router, RouteLocationNormalized } from 'vue-router';

declare module 'vue' {
  interface ComponentCustomProperties {
    $router: Router;
    $route: RouteLocationNormalized;
  }
}