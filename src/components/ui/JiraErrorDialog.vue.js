import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
const { t } = useI18n();
const props = defineProps();
const emit = defineEmits();
// 标题和副标题
const title = computed(() => {
    switch (props.errorType) {
        case 'auth':
            return t('jiraAuthRequired');
        case 'permission':
            return t('jiraErrorPermission');
        case 'notfound':
            return t('jiraErrorNotFound');
        case 'ratelimit':
            return t('jiraErrorRateLimit');
        case 'server':
            return t('jiraErrorServer');
        case 'network':
            return t('jiraErrorNetwork');
        default:
            return t('jiraErrorUnknown');
    }
});
const subtitle = computed(() => {
    if (props.statusCode) {
        return `HTTP ${props.statusCode}`;
    }
    return props.errorType || 'Error';
});
// 是否需要 SSO 登录
const requiresSSOLogin = computed(() => {
    if (props.errorType !== 'auth')
        return false;
    const msg = props.errorMessage?.toLowerCase() || '';
    return msg.includes('sso') || msg.includes('okta') || msg.includes('saml');
});
// 建议操作
const suggestions = computed(() => {
    const tips = [];
    switch (props.errorType) {
        case 'auth':
            if (requiresSSOLogin.value) {
                tips.push('Login to Jira through your SSO provider first');
                tips.push('Make sure you have an active Jira session in your browser');
            }
            else {
                tips.push('Check your Jira email and API token in settings');
                tips.push('Ensure your API token has not expired');
                tips.push('Try generating a new API token');
            }
            break;
        case 'permission':
            tips.push('Verify your API token has the required permissions');
            tips.push('Check if your Jira account has access to the project');
            tips.push('Contact your Jira administrator for help');
            break;
        case 'notfound':
            tips.push('Verify your Jira domain in settings (e.g., yourcompany.atlassian.net)');
            tips.push('Check if the Jira URL is correct');
            break;
        case 'ratelimit':
            tips.push('Wait a few minutes before trying again');
            tips.push('Reduce the frequency of requests');
            break;
        case 'network':
            tips.push('Check your internet connection');
            tips.push('Try disabling VPN if you are using one');
            tips.push('Check if Jira is accessible in your browser');
            break;
    }
    return tips;
});
// 打开 Jira
const openJiraInBrowser = () => {
    if (props.jiraUrl) {
        chrome.tabs.create({ url: props.jiraUrl });
    }
};
// 关闭对话框
const closeDialog = () => {
    emit('close');
};
// 重试
const retryAction = () => {
    emit('retry');
};
debugger; /* PartiallyEnd: #3632/scriptSetup.vue */
const __VLS_ctx = {};
let __VLS_elements;
let __VLS_components;
let __VLS_directives;
// CSS variable injection 
// CSS variable injection end 
if (__VLS_ctx.show) {
    // @ts-ignore
    [show,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ onClick: (__VLS_ctx.closeDialog) },
        ...{ class: "fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" },
    });
    // @ts-ignore
    [closeDialog,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "bg-white rounded-lg shadow-xl max-w-md w-full mx-4 p-6 animate-scale-in" },
    });
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "flex items-start justify-between mb-4" },
    });
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "flex items-center gap-3" },
    });
    if (__VLS_ctx.errorType === 'auth') {
        // @ts-ignore
        [errorType,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-4xl" },
        });
    }
    else if (__VLS_ctx.errorType === 'permission') {
        // @ts-ignore
        [errorType,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-4xl" },
        });
    }
    else if (__VLS_ctx.errorType === 'network') {
        // @ts-ignore
        [errorType,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-4xl" },
        });
    }
    else {
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-4xl" },
        });
    }
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({});
    __VLS_asFunctionalElement(__VLS_elements.h3, __VLS_elements.h3)({
        ...{ class: "text-lg font-semibold text-gray-900" },
    });
    (__VLS_ctx.title);
    // @ts-ignore
    [title,];
    __VLS_asFunctionalElement(__VLS_elements.p, __VLS_elements.p)({
        ...{ class: "text-sm text-gray-500 mt-1" },
    });
    (__VLS_ctx.subtitle);
    // @ts-ignore
    [subtitle,];
    __VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
        ...{ onClick: (__VLS_ctx.closeDialog) },
        ...{ class: "text-gray-400 hover:text-gray-600 transition-colors" },
    });
    // @ts-ignore
    [closeDialog,];
    __VLS_asFunctionalElement(__VLS_elements.svg, __VLS_elements.svg)({
        ...{ class: "w-6 h-6" },
        fill: "none",
        stroke: "currentColor",
        viewBox: "0 0 24 24",
    });
    __VLS_asFunctionalElement(__VLS_elements.path)({
        'stroke-linecap': "round",
        'stroke-linejoin': "round",
        'stroke-width': "2",
        d: "M6 18L18 6M6 6l12 12",
    });
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "bg-red-50 border border-red-200 rounded-lg p-4 mb-4" },
    });
    __VLS_asFunctionalElement(__VLS_elements.p, __VLS_elements.p)({
        ...{ class: "text-sm text-red-800" },
    });
    (__VLS_ctx.errorMessage);
    // @ts-ignore
    [errorMessage,];
    if (__VLS_ctx.errorType === 'auth' && __VLS_ctx.requiresSSOLogin) {
        // @ts-ignore
        [errorType, requiresSSOLogin,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4" },
        });
        __VLS_asFunctionalElement(__VLS_elements.h4, __VLS_elements.h4)({
            ...{ class: "font-semibold text-blue-900 mb-2" },
        });
        (__VLS_ctx.t('jiraAuthRequired'));
        // @ts-ignore
        [t,];
        __VLS_asFunctionalElement(__VLS_elements.p, __VLS_elements.p)({
            ...{ class: "text-sm text-blue-800 mb-3" },
        });
        (__VLS_ctx.t('jiraAuthRequiredDesc'));
        // @ts-ignore
        [t,];
        __VLS_asFunctionalElement(__VLS_elements.ol, __VLS_elements.ol)({
            ...{ class: "text-sm text-blue-800 space-y-2 mb-3" },
        });
        __VLS_asFunctionalElement(__VLS_elements.li, __VLS_elements.li)({});
        (__VLS_ctx.t('jiraAuthStep1'));
        // @ts-ignore
        [t,];
        __VLS_asFunctionalElement(__VLS_elements.li, __VLS_elements.li)({});
        (__VLS_ctx.t('jiraAuthStep2'));
        // @ts-ignore
        [t,];
        __VLS_asFunctionalElement(__VLS_elements.li, __VLS_elements.li)({});
        (__VLS_ctx.t('jiraAuthStep3'));
        // @ts-ignore
        [t,];
        __VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
            ...{ onClick: (__VLS_ctx.openJiraInBrowser) },
            ...{ class: "w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors font-medium" },
        });
        // @ts-ignore
        [openJiraInBrowser,];
        (__VLS_ctx.t('openJira'));
        // @ts-ignore
        [t,];
    }
    if (__VLS_ctx.suggestions.length > 0) {
        // @ts-ignore
        [suggestions,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "bg-gray-50 rounded-lg p-4 mb-4" },
        });
        __VLS_asFunctionalElement(__VLS_elements.h4, __VLS_elements.h4)({
            ...{ class: "font-semibold text-gray-900 mb-2" },
        });
        (__VLS_ctx.t('suggestions') || 'Suggestions');
        // @ts-ignore
        [t,];
        __VLS_asFunctionalElement(__VLS_elements.ul, __VLS_elements.ul)({
            ...{ class: "text-sm text-gray-700 space-y-1" },
        });
        for (const [suggestion, index] of __VLS_getVForSourceType((__VLS_ctx.suggestions))) {
            // @ts-ignore
            [suggestions,];
            __VLS_asFunctionalElement(__VLS_elements.li, __VLS_elements.li)({
                key: (index),
                ...{ class: "flex items-start gap-2" },
            });
            __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
                ...{ class: "text-blue-600" },
            });
            __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
            (suggestion);
        }
    }
    if (__VLS_ctx.technicalDetails) {
        // @ts-ignore
        [technicalDetails,];
        __VLS_asFunctionalElement(__VLS_elements.details, __VLS_elements.details)({
            ...{ class: "mb-4" },
        });
        __VLS_asFunctionalElement(__VLS_elements.summary, __VLS_elements.summary)({
            ...{ class: "cursor-pointer text-sm text-gray-600 hover:text-gray-800 font-medium" },
        });
        (__VLS_ctx.t('technicalDetails') || 'Technical Details');
        // @ts-ignore
        [t,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "mt-2 bg-gray-100 rounded p-3 text-xs font-mono text-gray-700 overflow-auto max-h-32" },
        });
        (__VLS_ctx.technicalDetails);
        // @ts-ignore
        [technicalDetails,];
    }
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "flex gap-3" },
    });
    if (__VLS_ctx.showRetry) {
        // @ts-ignore
        [showRetry,];
        __VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
            ...{ onClick: (__VLS_ctx.retryAction) },
            ...{ class: "flex-1 bg-indigo-600 text-white py-2 px-4 rounded-lg hover:bg-indigo-700 transition-colors font-medium" },
        });
        // @ts-ignore
        [retryAction,];
        (__VLS_ctx.t('retry') || 'Retry');
        // @ts-ignore
        [t,];
    }
    __VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
        ...{ onClick: (__VLS_ctx.closeDialog) },
        ...{ class: "flex-1 bg-gray-200 text-gray-800 py-2 px-4 rounded-lg hover:bg-gray-300 transition-colors font-medium" },
    });
    // @ts-ignore
    [closeDialog,];
    (__VLS_ctx.t('close') || 'Close');
    // @ts-ignore
    [t,];
}
/** @type {__VLS_StyleScopedClasses['fixed']} */ ;
/** @type {__VLS_StyleScopedClasses['inset-0']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-black']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-opacity-50']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['justify-center']} */ ;
/** @type {__VLS_StyleScopedClasses['z-50']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-white']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['shadow-xl']} */ ;
/** @type {__VLS_StyleScopedClasses['max-w-md']} */ ;
/** @type {__VLS_StyleScopedClasses['w-full']} */ ;
/** @type {__VLS_StyleScopedClasses['mx-4']} */ ;
/** @type {__VLS_StyleScopedClasses['p-6']} */ ;
/** @type {__VLS_StyleScopedClasses['animate-scale-in']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-start']} */ ;
/** @type {__VLS_StyleScopedClasses['justify-between']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-4']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-3']} */ ;
/** @type {__VLS_StyleScopedClasses['text-4xl']} */ ;
/** @type {__VLS_StyleScopedClasses['text-4xl']} */ ;
/** @type {__VLS_StyleScopedClasses['text-4xl']} */ ;
/** @type {__VLS_StyleScopedClasses['text-4xl']} */ ;
/** @type {__VLS_StyleScopedClasses['text-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-400']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:text-gray-600']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-colors']} */ ;
/** @type {__VLS_StyleScopedClasses['w-6']} */ ;
/** @type {__VLS_StyleScopedClasses['h-6']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-red-50']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-red-200']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['p-4']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-4']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-red-800']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-blue-50']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-blue-200']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['p-4']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-4']} */ ;
/** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-900']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-800']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-3']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-800']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-2']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-3']} */ ;
/** @type {__VLS_StyleScopedClasses['w-full']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['text-white']} */ ;
/** @type {__VLS_StyleScopedClasses['py-2']} */ ;
/** @type {__VLS_StyleScopedClasses['px-4']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:bg-blue-700']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-colors']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-gray-50']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['p-4']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-4']} */ ;
/** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-700']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-1']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-start']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-4']} */ ;
/** @type {__VLS_StyleScopedClasses['cursor-pointer']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-600']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:text-gray-800']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-2']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-gray-100']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded']} */ ;
/** @type {__VLS_StyleScopedClasses['p-3']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['font-mono']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-700']} */ ;
/** @type {__VLS_StyleScopedClasses['overflow-auto']} */ ;
/** @type {__VLS_StyleScopedClasses['max-h-32']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-3']} */ ;
/** @type {__VLS_StyleScopedClasses['flex-1']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-indigo-600']} */ ;
/** @type {__VLS_StyleScopedClasses['text-white']} */ ;
/** @type {__VLS_StyleScopedClasses['py-2']} */ ;
/** @type {__VLS_StyleScopedClasses['px-4']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:bg-indigo-700']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-colors']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['flex-1']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-gray-200']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-800']} */ ;
/** @type {__VLS_StyleScopedClasses['py-2']} */ ;
/** @type {__VLS_StyleScopedClasses['px-4']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:bg-gray-300']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-colors']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
var __VLS_dollars;
const __VLS_self = (await import('vue')).defineComponent({
    setup: () => ({
        t: t,
        title: title,
        subtitle: subtitle,
        requiresSSOLogin: requiresSSOLogin,
        suggestions: suggestions,
        openJiraInBrowser: openJiraInBrowser,
        closeDialog: closeDialog,
        retryAction: retryAction,
    }),
    __typeEmits: {},
    __typeProps: {},
});
export default (await import('vue')).defineComponent({
    __typeEmits: {},
    __typeProps: {},
});
; /* PartiallyEnd: #4569/main.vue */
//# sourceMappingURL=JiraErrorDialog.vue.js.map