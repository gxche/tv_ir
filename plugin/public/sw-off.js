// 停用 service worker 用：把反向代理的 /sw.js 改指到這支，每台裝置下次打開觀看頁就會清掉快取，不必動裝置。
// 沒有 fetch 事件，所有連線都直接走網路。刻意不解除註冊：觀看頁每次開都會再註冊，留著這支空的，要恢復時才會立刻換回來
"use strict";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) await caches.delete(k);
  await self.clients.claim();
})()));
