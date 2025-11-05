// src/popup/popup.ts
import { createApp } from 'vue';
import '../style.css';
import Popup from './Popup.vue';
import i18n from '../i18n'; // 加上这一行
const app = createApp(Popup);
app.use(i18n); // 加上这一行
app.mount('#app');
//# sourceMappingURL=popup.js.map