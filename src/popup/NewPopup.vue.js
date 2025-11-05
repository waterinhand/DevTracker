import { ref, onMounted, computed } from 'vue';
import { useI18n } from 'vue-i18n';
const { t } = useI18n();
const githubConnected = ref(false);
const jiraConnected = ref(false);
const message = ref('');
const messageType = ref('info');
const canGenerate = computed(() => githubConnected.value || jiraConnected.value);
onMounted(() => {
    checkTokenStatus();
});
function checkTokenStatus() {
    chrome.storage.local.get(['githubToken', 'jiraToken'], (result) => {
        githubConnected.value = !!(result.githubToken && result.githubToken.trim());
        jiraConnected.value = !!(result.jiraToken && result.jiraToken.trim());
    });
}
function showMessage(text, type = 'info') {
    message.value = text;
    messageType.value = type;
    setTimeout(() => {
        message.value = '';
    }, 2000);
}
function openOptions() {
    chrome.runtime.openOptionsPage();
}
function generateReport() {
    if (!canGenerate.value) {
        showMessage(t('popup.needConfigAny'), 'error');
        return;
    }
    chrome.tabs.create({ url: chrome.runtime.getURL('report.html') });
    showMessage(t('popup.openingReport'), 'success');
    window.close();
}
chrome.storage.onChanged.addListener((changes) => {
    if (changes.githubToken || changes.jiraToken) {
        checkTokenStatus();
    }
});
debugger; /* PartiallyEnd: #3632/scriptSetup.vue */
const __VLS_ctx = {};
let __VLS_elements;
let __VLS_components;
let __VLS_directives;
/** @type {__VLS_StyleScopedClasses['status-item']} */ ;
/** @type {__VLS_StyleScopedClasses['status-item']} */ ;
/** @type {__VLS_StyleScopedClasses['connected']} */ ;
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
        githubConnected: githubConnected,
        jiraConnected: jiraConnected,
        message: message,
        messageType: messageType,
        canGenerate: canGenerate,
        openOptions: openOptions,
        generateReport: generateReport,
    }),
});
export default (await import('vue')).defineComponent({});
; /* PartiallyEnd: #4569/main.vue */
//# sourceMappingURL=NewPopup.vue.js.map