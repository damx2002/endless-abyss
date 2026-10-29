/// <reference lib="webworker" />
import {precacheAndRoute,cleanupOutdatedCaches,createHandlerBoundToURL} from 'workbox-precaching';
import {registerRoute} from 'workbox-routing';import {clientsClaim,setCacheNameDetails} from 'workbox-core';
declare const self:ServiceWorkerGlobalScope&{__WB_MANIFEST:(string|{url:string;revision:string|null})[]};
setCacheNameDetails({prefix:'endless-abyss',suffix:'v1-static'});
// Explicit build manifest contains only same-origin public static files. No
// runtime API cache exists, including Firebase, OAuth, user JSON or Auth responses.
precacheAndRoute(self.__WB_MANIFEST,{ignoreURLParametersMatching:[]});
cleanupOutdatedCaches();clientsClaim();
const shell=createHandlerBoundToURL('/endless-abyss/index.html');
registerRoute(({request,url})=>request.mode==='navigate'&&url.origin===self.location.origin&&['/endless-abyss/','/endless-abyss/index.html'].includes(url.pathname)&&![...url.searchParams.keys()].some(k=>/oobCode|apiKey|code|state|token|continueUrl/i.test(k)),shell);
// A waiting update only activates after the page has safely persisted and the
// player explicitly accepted. Never call skipWaiting() during install.
self.addEventListener('message',event=>{if(event.data?.type==='SKIP_WAITING')void self.skipWaiting();});
