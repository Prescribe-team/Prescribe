import { onRequest as __api_queue___path___js_onRequest } from "/home/adnin1/my-workspace/Prescribe/functions/api/queue/[[path]].js"
import { onRequest as __api_medicines_js_onRequest } from "/home/adnin1/my-workspace/Prescribe/functions/api/medicines.js"
import { onRequest as __api_settings_js_onRequest } from "/home/adnin1/my-workspace/Prescribe/functions/api/settings.js"

export const routes = [
    {
      routePath: "/api/queue/:path*",
      mountPath: "/api/queue",
      method: "",
      middlewares: [],
      modules: [__api_queue___path___js_onRequest],
    },
  {
      routePath: "/api/medicines",
      mountPath: "/api",
      method: "",
      middlewares: [],
      modules: [__api_medicines_js_onRequest],
    },
  {
      routePath: "/api/settings",
      mountPath: "/api",
      method: "",
      middlewares: [],
      modules: [__api_settings_js_onRequest],
    },
  ]