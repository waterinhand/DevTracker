import { createI18n } from 'vue-i18n';
import en from './en.json';
import zh from './zh.json';
function getDefaultLocale() {
    const lang = navigator.language || navigator.languages[0] || 'en';
    if (lang.startsWith('zh'))
        return 'zh';
    return 'en';
}
const i18n = createI18n({
    legacy: false,
    globalInjection: true,
    locale: getDefaultLocale(),
    fallbackLocale: 'en',
    messages: { en, zh }
});
export default i18n;
//# sourceMappingURL=index.js.map