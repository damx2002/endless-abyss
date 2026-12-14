import {version} from './package.json';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';
export default defineConfig({
 base:'/endless-abyss/',build:{target:'es2022'},
 define:{__BUILD_ID__:JSON.stringify(process.env.VITE_BUILD_ID||'v'+version)},
 plugins:[VitePWA({
  strategies:'injectManifest',srcDir:'src',filename:'sw.ts',injectRegister:false,registerType:'prompt',
  includeManifestIcons:false,
  manifest:{id:'/endless-abyss/',name:'無盡深淵',short_name:'無盡深淵',description:'鯨落救援・沉城潛航',lang:'zh-TW',display:'standalone',orientation:'portrait-primary',start_url:'/endless-abyss/',scope:'/endless-abyss/',theme_color:'#122039',background_color:'#10131b',icons:[{src:'icons/icon-192.png',sizes:'192x192',type:'image/png',purpose:'any'},{src:'icons/icon-512.png',sizes:'512x512',type:'image/png',purpose:'any'},{src:'icons/maskable-512.png',sizes:'512x512',type:'image/png',purpose:'maskable'}]},
  injectManifest:{globPatterns:['index.html','manifest.webmanifest','assets/**/*.{js,css,woff2}','tide/*.webp','art/v05/*.webp','art/v05/*.svg','icons/*.png'],maximumFileSizeToCacheInBytes:6*1024*1024},
  devOptions:{enabled:false},
 })],
});
