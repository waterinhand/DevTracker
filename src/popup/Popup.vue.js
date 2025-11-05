import { ref, onMounted, computed } from 'vue';
import { useI18n } from 'vue-i18n';
const { t, locale } = useI18n();
const currentLocale = ref(locale.value);
// 图标 URL（使用 chrome.runtime.getURL 获取扩展内的资源）
const projectIconUrl = chrome.runtime.getURL('icons/project.svg');
// 初始化时读取 storage 里的 locale
onMounted(() => {
    chrome.storage.local.get(['locale'], (result) => {
        if (result.locale && (result.locale === 'en' || result.locale === 'zh')) {
            currentLocale.value = result.locale;
            locale.value = result.locale;
        }
    });
    checkTokenStatus();
});
// 监听 storage 变化，实现多页面同步
chrome.storage.onChanged.addListener((changes) => {
    if (changes.locale && changes.locale.newValue) {
        currentLocale.value = changes.locale.newValue;
        locale.value = changes.locale.newValue;
    }
    if (changes.githubUrl || changes.githubToken || changes.jiraUrl || changes.jiraEmail || changes.jiraToken ||
        changes.dateMode || changes.quickDays || changes.customStartDate || changes.customEndDate ||
        changes.repositories || changes.selectedRepo) {
        checkTokenStatus();
    }
});
function toggleLocale() {
    const nextLocale = currentLocale.value === 'en' ? 'zh' : 'en';
    currentLocale.value = nextLocale;
    locale.value = nextLocale;
    // 写入 storage，所有页面都能同步
    chrome.storage.local.set({ locale: nextLocale });
}
const githubConnected = ref(false);
const jiraConnected = ref(false);
const message = ref('');
const messageType = ref('info');
// 视图模式: developer | product
const viewMode = ref('developer');
// 时间范围设置
const dateMode = ref('quick');
const quickDays = ref(7);
const customStartDate = ref('');
const customEndDate = ref('');
const canGenerate = computed(() => githubConnected.value || jiraConnected.value);
// 计算显示的时间范围文本
const dateRangeText = computed(() => {
    if (dateMode.value === 'quick') {
        const endDate = new Date();
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - quickDays.value + 1);
        const formatDate = (date) => {
            const month = (date.getMonth() + 1).toString().padStart(2, '0');
            const day = date.getDate().toString().padStart(2, '0');
            return `${month}-${day}`;
        };
        return t('popup.quickDays') + quickDays.value + t('popup.quickDaysMiddle') + formatDate(startDate) + t('popup.quickDaysEnd') + formatDate(endDate) + t('popup.quickDaysEnd2');
    }
    else {
        if (customStartDate.value && customEndDate.value) {
            const start = new Date(customStartDate.value);
            const end = new Date(customEndDate.value);
            const diffTime = Math.abs(end.getTime() - start.getTime());
            const daysDiff = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
            const formatCustomDate = (dateStr) => {
                const date = new Date(dateStr);
                const month = (date.getMonth() + 1).toString().padStart(2, '0');
                const day = date.getDate().toString().padStart(2, '0');
                return `${month}-${day}`;
            };
            return t('popup.customDays') + daysDiff + t('popup.customDaysMiddle') + formatCustomDate(customStartDate.value) + t('popup.customDaysEnd') + formatCustomDate(customEndDate.value) + t('popup.customDaysEnd2');
        }
        else {
            return t('popup.customDateIncomplete');
        }
    }
});
onMounted(() => {
    checkTokenStatus();
});
function checkTokenStatus() {
    chrome.storage.local.get([
        'githubUrl', 'githubToken', 'jiraUrl', 'jiraEmail', 'jiraToken',
        'dateMode', 'quickDays', 'customStartDate', 'customEndDate', 'viewMode'
    ], (result) => {
        // GitHub 需要 URL 和 Token
        githubConnected.value = !!(result.githubUrl && result.githubUrl.trim() &&
            result.githubToken && result.githubToken.trim());
        // Jira 需要 URL、Email 和 Token
        jiraConnected.value = !!(result.jiraUrl && result.jiraUrl.trim() &&
            result.jiraEmail && result.jiraEmail.trim() &&
            result.jiraToken && result.jiraToken.trim());
        // 加载视图模式
        if (result.viewMode) {
            viewMode.value = result.viewMode;
        }
        // 加载时间范围设置
        if (result.dateMode) {
            dateMode.value = result.dateMode;
        }
        if (result.quickDays !== undefined) {
            quickDays.value = result.quickDays;
        }
        if (result.customStartDate) {
            customStartDate.value = result.customStartDate;
        }
        if (result.customEndDate) {
            customEndDate.value = result.customEndDate;
        }
    });
}
// 切换视图模式
function switchViewMode(mode) {
    viewMode.value = mode;
    chrome.storage.local.set({ viewMode: mode });
    showMessage(mode === 'developer'
        ? (t('popup.switchedToDeveloperView') || '已切换到开发视图')
        : (t('popup.switchedToProductView') || '已切换到产品视图'), 'success');
}
function showMessage(text, type = 'info') {
    message.value = text;
    messageType.value = type;
    setTimeout(() => {
        message.value = '';
    }, 2000);
}
function openOptions() {
    try {
        const optionsUrl = chrome.runtime.getURL('options.html');
        chrome.tabs.create({
            url: optionsUrl
        }, (tab) => {
            if (chrome.runtime.lastError) {
                showMessage(t('popup.openOptionsFailed') + chrome.runtime.lastError.message, 'error');
            }
            else {
                showMessage(t('popup.openingOptions'), 'info');
            }
        });
    }
    catch (error) {
        showMessage(t('popup.openOptionsFailed') + error, 'error');
    }
}
function generateReport() {
    if (!canGenerate.value) {
        showMessage(t('popup.needConfigAny'), 'error');
        return;
    }
    // 根据视图模式跳转到不同的报告页面
    const reportUrl = viewMode.value === 'developer'
        ? chrome.runtime.getURL('report.html')
        : chrome.runtime.getURL('product-report.html');
    chrome.tabs.create({ url: reportUrl });
    showMessage(t('popup.openingReport'), 'success');
    window.close();
}
chrome.storage.onChanged.addListener((changes) => {
    if (changes.githubUrl || changes.githubToken || changes.jiraUrl || changes.jiraEmail || changes.jiraToken ||
        changes.dateMode || changes.quickDays || changes.customStartDate || changes.customEndDate ||
        changes.repositories || changes.selectedRepo) {
        checkTokenStatus();
    }
});
debugger; /* PartiallyEnd: #3632/scriptSetup.vue */
const __VLS_ctx = {};
let __VLS_elements;
let __VLS_components;
let __VLS_directives;
/** @type {__VLS_StyleScopedClasses['view-toggle-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['view-toggle-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['view-icon']} */ ;
/** @type {__VLS_StyleScopedClasses['view-toggle-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['view-toggle-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['active']} */ ;
/** @type {__VLS_StyleScopedClasses['view-icon']} */ ;
/** @type {__VLS_StyleScopedClasses['lang-icon-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['status-item']} */ ;
/** @type {__VLS_StyleScopedClasses['status-item']} */ ;
/** @type {__VLS_StyleScopedClasses['connected']} */ ;
/** @type {__VLS_StyleScopedClasses['status-text']} */ ;
/** @type {__VLS_StyleScopedClasses['status-item']} */ ;
/** @type {__VLS_StyleScopedClasses['status-item']} */ ;
/** @type {__VLS_StyleScopedClasses['time-range']} */ ;
/** @type {__VLS_StyleScopedClasses['status-label']} */ ;
/** @type {__VLS_StyleScopedClasses['status-item']} */ ;
/** @type {__VLS_StyleScopedClasses['time-range']} */ ;
/** @type {__VLS_StyleScopedClasses['status-text']} */ ;
/** @type {__VLS_StyleScopedClasses['action-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['action-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['action-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['action-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['action-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['primary']} */ ;
/** @type {__VLS_StyleScopedClasses['action-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['action-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['success']} */ ;
/** @type {__VLS_StyleScopedClasses['message']} */ ;
/** @type {__VLS_StyleScopedClasses['success']} */ ;
/** @type {__VLS_StyleScopedClasses['message']} */ ;
/** @type {__VLS_StyleScopedClasses['message']} */ ;
// CSS variable injection 
// CSS variable injection end 
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "popup" },
});
__VLS_asFunctionalElement(__VLS_elements.header, __VLS_elements.header)({
    ...{ class: "header" },
    ...{ style: {} },
});
__VLS_asFunctionalElement(__VLS_elements.h1, __VLS_elements.h1)({
    ...{ class: "title" },
});
(__VLS_ctx.$t('popup.title'));
// @ts-ignore
[$t,];
__VLS_asFunctionalElement(__VLS_elements.p, __VLS_elements.p)({
    ...{ class: "subtitle" },
});
(__VLS_ctx.$t('popup.subtitle'));
// @ts-ignore
[$t,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "lang-toggle" },
    ...{ style: {} },
});
__VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
    ...{ onClick: (__VLS_ctx.toggleLocale) },
    ...{ class: "lang-icon-btn" },
    title: (__VLS_ctx.currentLocale === 'en' ? '切换到中文' : 'Switch to English'),
});
// @ts-ignore
[toggleLocale, currentLocale,];
__VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
    ...{ style: {} },
});
__VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
    ...{ style: {} },
});
(__VLS_ctx.currentLocale === 'en' ? 'EN' : '中文');
// @ts-ignore
[currentLocale,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "view-toggle-section" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "view-toggle-label" },
});
(__VLS_ctx.$t('popup.viewMode') || '视图模式');
// @ts-ignore
[$t,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "view-toggle-buttons" },
});
__VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
    ...{ onClick: (...[$event]) => {
            __VLS_ctx.switchViewMode('developer');
            // @ts-ignore
            [switchViewMode,];
        } },
    ...{ class: "view-toggle-btn" },
    ...{ class: ({ 'active': __VLS_ctx.viewMode === 'developer' }) },
});
// @ts-ignore
[viewMode,];
(__VLS_ctx.$t('popup.developer') || 'Developer');
// @ts-ignore
[$t,];
__VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
    ...{ onClick: (...[$event]) => {
            __VLS_ctx.switchViewMode('product');
            // @ts-ignore
            [switchViewMode,];
        } },
    ...{ class: "view-toggle-btn" },
    ...{ class: ({ 'active': __VLS_ctx.viewMode === 'product' }) },
});
// @ts-ignore
[viewMode,];
__VLS_asFunctionalElement(__VLS_elements.img)({
    src: (__VLS_ctx.projectIconUrl),
    ...{ class: "view-icon" },
    alt: "",
});
// @ts-ignore
[projectIconUrl,];
(__VLS_ctx.$t('popup.project') || 'Project');
// @ts-ignore
[$t,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "status-section" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "status-item" },
    ...{ class: ({ 'connected': __VLS_ctx.githubConnected }) },
});
// @ts-ignore
[githubConnected,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "status-icon" },
});
(__VLS_ctx.githubConnected ? '✅' : '❌');
// @ts-ignore
[githubConnected,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "status-info" },
});
__VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
    ...{ class: "status-label" },
});
(__VLS_ctx.$t('popup.github'));
// @ts-ignore
[$t,];
__VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
    ...{ class: "status-text" },
});
(__VLS_ctx.githubConnected ? __VLS_ctx.$t('popup.connected') : __VLS_ctx.$t('popup.notConfigured'));
// @ts-ignore
[$t, $t, githubConnected,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "status-item" },
    ...{ class: ({ 'connected': __VLS_ctx.jiraConnected }) },
});
// @ts-ignore
[jiraConnected,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "status-icon" },
});
(__VLS_ctx.jiraConnected ? '✅' : '❌');
// @ts-ignore
[jiraConnected,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "status-info" },
});
__VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
    ...{ class: "status-label" },
});
(__VLS_ctx.$t('popup.jira'));
// @ts-ignore
[$t,];
__VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
    ...{ class: "status-text" },
});
(__VLS_ctx.jiraConnected ? __VLS_ctx.$t('popup.connected') : __VLS_ctx.$t('popup.notConfigured'));
// @ts-ignore
[$t, $t, jiraConnected,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "status-item time-range" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "status-icon" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "status-info" },
});
__VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
    ...{ class: "status-label" },
});
(__VLS_ctx.$t('popup.reportTimeRange'));
// @ts-ignore
[$t,];
__VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
    ...{ class: "status-text" },
});
(__VLS_ctx.dateRangeText);
// @ts-ignore
[dateRangeText,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "actions-section" },
});
__VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
    ...{ onClick: (__VLS_ctx.openOptions) },
    ...{ class: "action-btn primary" },
});
// @ts-ignore
[openOptions,];
(__VLS_ctx.$t('popup.settings'));
// @ts-ignore
[$t,];
__VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
    ...{ onClick: (__VLS_ctx.generateReport) },
    ...{ class: "action-btn success" },
    disabled: (!__VLS_ctx.canGenerate),
});
// @ts-ignore
[generateReport, canGenerate,];
(__VLS_ctx.$t('popup.viewProgress'));
// @ts-ignore
[$t,];
if (!__VLS_ctx.githubConnected || !__VLS_ctx.jiraConnected) {
    // @ts-ignore
    [githubConnected, jiraConnected,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "info-section" },
    });
    __VLS_asFunctionalElement(__VLS_elements.p, __VLS_elements.p)({
        ...{ class: "info-text" },
    });
    if (!__VLS_ctx.githubConnected && !__VLS_ctx.jiraConnected) {
        // @ts-ignore
        [githubConnected, jiraConnected,];
        __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
        (__VLS_ctx.$t('popup.needConfigBoth'));
        // @ts-ignore
        [$t,];
    }
    else if (!__VLS_ctx.githubConnected) {
        // @ts-ignore
        [githubConnected,];
        __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
        (__VLS_ctx.$t('popup.needConfigGithub'));
        // @ts-ignore
        [$t,];
    }
    else if (!__VLS_ctx.jiraConnected) {
        // @ts-ignore
        [jiraConnected,];
        __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
        (__VLS_ctx.$t('popup.needConfigJira'));
        // @ts-ignore
        [$t,];
    }
}
if (__VLS_ctx.message) {
    // @ts-ignore
    [message,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "message" },
        ...{ class: (__VLS_ctx.messageType) },
    });
    // @ts-ignore
    [messageType,];
    (__VLS_ctx.message);
    // @ts-ignore
    [message,];
}
/** @type {__VLS_StyleScopedClasses['popup']} */ ;
/** @type {__VLS_StyleScopedClasses['header']} */ ;
/** @type {__VLS_StyleScopedClasses['title']} */ ;
/** @type {__VLS_StyleScopedClasses['subtitle']} */ ;
/** @type {__VLS_StyleScopedClasses['lang-toggle']} */ ;
/** @type {__VLS_StyleScopedClasses['lang-icon-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['view-toggle-section']} */ ;
/** @type {__VLS_StyleScopedClasses['view-toggle-label']} */ ;
/** @type {__VLS_StyleScopedClasses['view-toggle-buttons']} */ ;
/** @type {__VLS_StyleScopedClasses['view-toggle-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['active']} */ ;
/** @type {__VLS_StyleScopedClasses['view-toggle-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['active']} */ ;
/** @type {__VLS_StyleScopedClasses['view-icon']} */ ;
/** @type {__VLS_StyleScopedClasses['status-section']} */ ;
/** @type {__VLS_StyleScopedClasses['status-item']} */ ;
/** @type {__VLS_StyleScopedClasses['connected']} */ ;
/** @type {__VLS_StyleScopedClasses['status-icon']} */ ;
/** @type {__VLS_StyleScopedClasses['status-info']} */ ;
/** @type {__VLS_StyleScopedClasses['status-label']} */ ;
/** @type {__VLS_StyleScopedClasses['status-text']} */ ;
/** @type {__VLS_StyleScopedClasses['status-item']} */ ;
/** @type {__VLS_StyleScopedClasses['connected']} */ ;
/** @type {__VLS_StyleScopedClasses['status-icon']} */ ;
/** @type {__VLS_StyleScopedClasses['status-info']} */ ;
/** @type {__VLS_StyleScopedClasses['status-label']} */ ;
/** @type {__VLS_StyleScopedClasses['status-text']} */ ;
/** @type {__VLS_StyleScopedClasses['status-item']} */ ;
/** @type {__VLS_StyleScopedClasses['time-range']} */ ;
/** @type {__VLS_StyleScopedClasses['status-icon']} */ ;
/** @type {__VLS_StyleScopedClasses['status-info']} */ ;
/** @type {__VLS_StyleScopedClasses['status-label']} */ ;
/** @type {__VLS_StyleScopedClasses['status-text']} */ ;
/** @type {__VLS_StyleScopedClasses['actions-section']} */ ;
/** @type {__VLS_StyleScopedClasses['action-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['primary']} */ ;
/** @type {__VLS_StyleScopedClasses['action-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['success']} */ ;
/** @type {__VLS_StyleScopedClasses['info-section']} */ ;
/** @type {__VLS_StyleScopedClasses['info-text']} */ ;
/** @type {__VLS_StyleScopedClasses['message']} */ ;
var __VLS_dollars;
const __VLS_self = (await import('vue')).defineComponent({
    setup: () => ({
        currentLocale: currentLocale,
        projectIconUrl: projectIconUrl,
        toggleLocale: toggleLocale,
        githubConnected: githubConnected,
        jiraConnected: jiraConnected,
        message: message,
        messageType: messageType,
        viewMode: viewMode,
        canGenerate: canGenerate,
        dateRangeText: dateRangeText,
        switchViewMode: switchViewMode,
        openOptions: openOptions,
        generateReport: generateReport,
    }),
});
export default (await import('vue')).defineComponent({});
; /* PartiallyEnd: #4569/main.vue */
//# sourceMappingURL=Popup.vue.js.map