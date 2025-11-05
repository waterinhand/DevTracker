import { useI18n } from 'vue-i18n';
import { ref, onMounted, watch } from 'vue';
import { useRepositoryStorage } from '../../composables/useRepositoryStorage';
const repoStorage = useRepositoryStorage();
const { t } = useI18n();
const { selectedRepos, isLoading, lastError, addRepository, toggleRepository, removeRepository, loadRepositoriesFromStorage, presetRepos, loadPresetRepositories } = repoStorage;
const newRepoUrl = ref('');
const showPresetSuggest = ref(false);
// datalist 自动补全无需下拉逻辑
const message = ref('');
const messageType = ref('info');
const showMessage = ref(false);
// 只在 error 时显示消息，error 自动 3 秒后消失
let errorTimer = null;
const setMessage = (msg, type) => {
    if (type === 'error') {
        message.value = msg;
        messageType.value = type;
        showMessage.value = true;
        if (errorTimer)
            clearTimeout(errorTimer);
        errorTimer = setTimeout(() => {
            showMessage.value = false;
        }, 3000);
    }
    else {
        showMessage.value = false;
    }
};
// 处理添加仓库
const handleAddRepository = async () => {
    if (!newRepoUrl.value.trim()) {
        setMessage(t('pleaseInputRepoUrl'), 'error');
        return;
    }
    const result = await addRepository(newRepoUrl.value);
    if (result.success) {
        newRepoUrl.value = '';
        if (typeof result.code === 'string') {
            setMessage(result.params && typeof result.params === 'object' ? t(result.code, result.params) : t(result.code), 'success');
        }
        else {
            setMessage('', 'success');
        }
        // 强制刷新 presetRepos，确保自动补全数据最新
        loadPresetRepositories();
    }
    else {
        if (typeof result.code === 'string') {
            setMessage(result.params && typeof result.params === 'object' ? t(result.code, result.params) : t(result.code), 'error');
        }
        else {
            setMessage('', 'error');
        }
    }
};
// 处理切换仓库选择
const handleToggleRepository = async (repo) => {
    const success = await toggleRepository(repo);
    if (!success && lastError.value) {
        setMessage(lastError.value, 'error');
    }
};
// 处理移除选中的仓库
const handleRemoveRepository = async (repo) => {
    const success = await removeRepository(repo);
    if (!success && lastError.value) {
        setMessage(lastError.value, 'error');
    }
};
// 监听错误变化并显示
watch(lastError, (error) => {
    if (error) {
        setMessage(error, 'error');
    }
});
// 初始化加载
onMounted(async () => {
    setMessage(t('loadingRepos'), 'info');
    loadPresetRepositories();
    const success = await loadRepositoriesFromStorage();
    // ...existing code...
    // datalist 模式无需 filteredPresetRepos
    // 只在错误时显示消息
    if (!success && lastError.value) {
        setMessage(lastError.value, 'error');
    }
});
// 导出选中的仓库供父组件使用
const __VLS_exposed = {
    selectedRepos
};
defineExpose(__VLS_exposed);
debugger; /* PartiallyEnd: #3632/scriptSetup.vue */
const __VLS_ctx = {};
let __VLS_elements;
let __VLS_components;
let __VLS_directives;
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "bg-white rounded-lg shadow-sm border border-gray-200" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "p-6 border-b border-gray-200" },
});
__VLS_asFunctionalElement(__VLS_elements.h3, __VLS_elements.h3)({
    ...{ class: "text-lg font-semibold text-gray-900 flex items-center gap-2" },
});
(__VLS_ctx.t('repoManagerTitle'));
// @ts-ignore
[t,];
__VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
    ...{ class: "text-sm font-normal text-gray-500" },
});
(__VLS_ctx.t('repoManagerSubtitle'));
// @ts-ignore
[t,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "p-6 space-y-4" },
    ...{ style: {} },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ style: {} },
});
if (__VLS_ctx.showMessage && __VLS_ctx.messageType === 'error') {
    // @ts-ignore
    [showMessage, messageType,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "rounded-lg p-3 border text-sm bg-red-50 border-red-200 text-red-800 w-full flex items-center justify-between" },
    });
    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
    (__VLS_ctx.message);
    // @ts-ignore
    [message,];
    __VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
        ...{ onClick: (...[$event]) => {
                if (!(__VLS_ctx.showMessage && __VLS_ctx.messageType === 'error'))
                    return;
                __VLS_ctx.showMessage = false;
                // @ts-ignore
                [showMessage,];
            } },
        ...{ class: "text-gray-400 hover:text-gray-600" },
    });
}
if (__VLS_ctx.isLoading) {
    // @ts-ignore
    [isLoading,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "flex items-center justify-center py-4" },
    });
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600" },
    });
    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
        ...{ class: "ml-2 text-gray-600" },
    });
    (__VLS_ctx.t('loading'));
    // @ts-ignore
    [t,];
}
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "flex flex-col gap-1 relative" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "flex gap-3" },
});
__VLS_asFunctionalElement(__VLS_elements.input)({
    ...{ onKeyup: (__VLS_ctx.handleAddRepository) },
    value: (__VLS_ctx.newRepoUrl),
    type: "text",
    placeholder: (__VLS_ctx.t('repoInputPlaceholder')),
    ...{ class: "flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent" },
    disabled: (__VLS_ctx.isLoading),
    list: "preset-list",
    autocomplete: "off",
});
// @ts-ignore
[t, isLoading, handleAddRepository, newRepoUrl,];
__VLS_asFunctionalElement(__VLS_elements.datalist, __VLS_elements.datalist)({
    id: "preset-list",
});
for (const [repo] of __VLS_getVForSourceType((__VLS_ctx.presetRepos))) {
    // @ts-ignore
    [presetRepos,];
    __VLS_asFunctionalElement(__VLS_elements.option)({
        key: (repo),
        value: (repo),
    });
}
__VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
    ...{ onClick: (__VLS_ctx.handleAddRepository) },
    disabled: (__VLS_ctx.isLoading || !__VLS_ctx.newRepoUrl.trim()),
    ...{ class: "px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed" },
});
// @ts-ignore
[isLoading, handleAddRepository, newRepoUrl,];
(__VLS_ctx.isLoading ? __VLS_ctx.t('adding') : __VLS_ctx.t('add'));
// @ts-ignore
[t, t, isLoading,];
if (__VLS_ctx.selectedRepos.length === 0) {
    // @ts-ignore
    [selectedRepos,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "text-center py-4 text-gray-500 text-sm" },
    });
    (__VLS_ctx.t('noRepos'));
    // @ts-ignore
    [t,];
}
if (__VLS_ctx.selectedRepos.length > 0) {
    // @ts-ignore
    [selectedRepos,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "bg-green-50 rounded-lg p-3" },
    });
    __VLS_asFunctionalElement(__VLS_elements.p, __VLS_elements.p)({
        ...{ class: "text-sm font-medium text-green-800 mb-2" },
    });
    (__VLS_ctx.t('selectedRepos'));
    // @ts-ignore
    [t,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "flex flex-wrap gap-2" },
    });
    for (const [repo] of __VLS_getVForSourceType((__VLS_ctx.selectedRepos))) {
        // @ts-ignore
        [selectedRepos,];
        __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
            key: (repo),
            ...{ class: "inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800" },
        });
        (repo);
        __VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
            ...{ onClick: (...[$event]) => {
                    if (!(__VLS_ctx.selectedRepos.length > 0))
                        return;
                    __VLS_ctx.handleRemoveRepository(repo);
                    // @ts-ignore
                    [handleRemoveRepository,];
                } },
            disabled: (__VLS_ctx.isLoading),
            ...{ class: "ml-1 text-green-600 hover:text-green-800 disabled:opacity-50 disabled:cursor-not-allowed" },
            title: (__VLS_ctx.t('removeRepo')),
        });
        // @ts-ignore
        [t, isLoading,];
    }
}
/** @type {__VLS_StyleScopedClasses['bg-white']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['shadow-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-200']} */ ;
/** @type {__VLS_StyleScopedClasses['p-6']} */ ;
/** @type {__VLS_StyleScopedClasses['border-b']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-200']} */ ;
/** @type {__VLS_StyleScopedClasses['text-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['font-normal']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
/** @type {__VLS_StyleScopedClasses['p-6']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-4']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['p-3']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-red-50']} */ ;
/** @type {__VLS_StyleScopedClasses['border-red-200']} */ ;
/** @type {__VLS_StyleScopedClasses['text-red-800']} */ ;
/** @type {__VLS_StyleScopedClasses['w-full']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['justify-between']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-400']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:text-gray-600']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['justify-center']} */ ;
/** @type {__VLS_StyleScopedClasses['py-4']} */ ;
/** @type {__VLS_StyleScopedClasses['animate-spin']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-full']} */ ;
/** @type {__VLS_StyleScopedClasses['h-6']} */ ;
/** @type {__VLS_StyleScopedClasses['w-6']} */ ;
/** @type {__VLS_StyleScopedClasses['border-b-2']} */ ;
/** @type {__VLS_StyleScopedClasses['border-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['ml-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-600']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['flex-col']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-1']} */ ;
/** @type {__VLS_StyleScopedClasses['relative']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-3']} */ ;
/** @type {__VLS_StyleScopedClasses['flex-1']} */ ;
/** @type {__VLS_StyleScopedClasses['px-3']} */ ;
/** @type {__VLS_StyleScopedClasses['py-2']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-300']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-md']} */ ;
/** @type {__VLS_StyleScopedClasses['focus:outline-none']} */ ;
/** @type {__VLS_StyleScopedClasses['focus:ring-2']} */ ;
/** @type {__VLS_StyleScopedClasses['focus:ring-blue-500']} */ ;
/** @type {__VLS_StyleScopedClasses['focus:border-transparent']} */ ;
/** @type {__VLS_StyleScopedClasses['px-4']} */ ;
/** @type {__VLS_StyleScopedClasses['py-2']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['text-white']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-md']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:bg-blue-700']} */ ;
/** @type {__VLS_StyleScopedClasses['focus:outline-none']} */ ;
/** @type {__VLS_StyleScopedClasses['focus:ring-2']} */ ;
/** @type {__VLS_StyleScopedClasses['focus:ring-blue-500']} */ ;
/** @type {__VLS_StyleScopedClasses['focus:ring-offset-2']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-colors']} */ ;
/** @type {__VLS_StyleScopedClasses['disabled:opacity-50']} */ ;
/** @type {__VLS_StyleScopedClasses['disabled:cursor-not-allowed']} */ ;
/** @type {__VLS_StyleScopedClasses['text-center']} */ ;
/** @type {__VLS_StyleScopedClasses['py-4']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-green-50']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['p-3']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['text-green-800']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-2']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['flex-wrap']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
/** @type {__VLS_StyleScopedClasses['inline-flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['px-2']} */ ;
/** @type {__VLS_StyleScopedClasses['py-1']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-full']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-green-100']} */ ;
/** @type {__VLS_StyleScopedClasses['text-green-800']} */ ;
/** @type {__VLS_StyleScopedClasses['ml-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-green-600']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:text-green-800']} */ ;
/** @type {__VLS_StyleScopedClasses['disabled:opacity-50']} */ ;
/** @type {__VLS_StyleScopedClasses['disabled:cursor-not-allowed']} */ ;
var __VLS_dollars;
const __VLS_self = (await import('vue')).defineComponent({
    setup: () => ({
        t: t,
        selectedRepos: selectedRepos,
        isLoading: isLoading,
        presetRepos: presetRepos,
        newRepoUrl: newRepoUrl,
        message: message,
        messageType: messageType,
        showMessage: showMessage,
        handleAddRepository: handleAddRepository,
        handleRemoveRepository: handleRemoveRepository,
    }),
});
export default (await import('vue')).defineComponent({
    setup: () => (__VLS_exposed),
});
; /* PartiallyEnd: #4569/main.vue */
//# sourceMappingURL=RepositoryManager.vue.js.map