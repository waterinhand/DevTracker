import { createApp } from 'vue';
import '../style.css';
import Options from './Options.vue';
import i18n from '../i18n';
const app = createApp(Options);
app.use(i18n);
app.mount('#app');
//# sourceMappingURL=options.js.map