import { createApp } from 'vue';
import '../style.css';
import Report from './DeveloperReport.vue';
import i18n from '../i18n'; // 加上这一行
const app = createApp(Report);
app.use(i18n); // 加上这一行
app.mount('#app');
//# sourceMappingURL=report.js.map