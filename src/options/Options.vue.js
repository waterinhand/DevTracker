import { ref, onMounted, computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useJira } from '../composables/useJira';
const hasGithubPermission = ref(false);
// 检查权限
function checkGithubPermission() {
    if (!githubUrl.value) {
        hasGithubPermission.value = false;
        return;
    }
    let url = githubUrl.value.trim().replace(/\/$/, '');
    if (!/^https?:\/\//.test(url)) {
        hasGithubPermission.value = false;
        return;
    }
    chrome.permissions.contains({ origins: [url + '/*'] }, (result) => {
        hasGithubPermission.value = !!result;
    });
}
// 申请权限
function requestGithubPermission() {
    if (!githubUrl.value) {
        githubUrlAuthMsg.value = t('options.githubUrlRequired');
        githubUrlAuthMsgType.value = 'error';
        return;
    }
    let url = githubUrl.value.trim().replace(/\/$/, '');
    if (!/^https?:\/\//.test(url)) {
        githubUrlAuthMsg.value = t('options.githubUrlFormatError');
        githubUrlAuthMsgType.value = 'error';
        return;
    }
    chrome.permissions.request({ origins: [url + '/*'] }, (granted) => {
        if (granted) {
            githubUrlAuthMsg.value = t('options.githubAuthSuccess');
            githubUrlAuthMsgType.value = 'success';
            checkGithubPermission();
        }
        else {
            githubUrlAuthMsg.value = t('options.githubAuthDenied');
            githubUrlAuthMsgType.value = 'error';
        }
    });
}
// 检查 Jira 域名权限
const hasJiraPermission = ref(false);
function checkJiraPermission() {
    if (!jiraUrl.value) {
        hasJiraPermission.value = false;
        return;
    }
    let url = jiraUrl.value.trim().replace(/\/$/, '');
    if (!/^https?:\/\//.test(url)) {
        hasJiraPermission.value = false;
        return;
    }
    chrome.permissions.contains({ origins: [url + '/*'] }, (result) => {
        hasJiraPermission.value = !!result;
    });
}
function requestJiraPermission() {
    ('requestJiraPermission !!!');
    if (!jiraUrl.value) {
        jiraUrlAuthMsg.value = t('options.jiraUrlRequired');
        jiraUrlAuthMsgType.value = 'error';
        return;
    }
    let url = jiraUrl.value.trim().replace(/\/$/, '');
    if (!/^https?:\/\//.test(url)) {
        jiraUrlAuthMsg.value = t('options.jiraUrlFormatError');
        jiraUrlAuthMsgType.value = 'error';
        return;
    }
    chrome.permissions.request({ origins: [url + '/*'] }, (granted) => {
        if (granted) {
            jiraUrlAuthMsg.value = t('options.jiraAuthSuccess');
            jiraUrlAuthMsgType.value = 'success';
            checkJiraPermission();
        }
        else {
            jiraUrlAuthMsg.value = t('options.jiraAuthDenied');
            jiraUrlAuthMsgType.value = 'error';
        }
    });
}
const { t, locale } = useI18n();
const currentLocale = ref(locale.value);
// 初始化时读取 storage 里的 locale
onMounted(() => {
    checkGithubPermission();
    checkJiraPermission();
    chrome.storage.local.get(['locale',
        'githubUrl', 'githubToken', 'jiraUrl', 'jiraEmail', 'jiraToken',
        'dateMode', 'quickDays', 'customStartDate', 'customEndDate'
    ], (result) => {
        // 语言
        if (result.locale && (result.locale === 'en' || result.locale === 'zh')) {
            currentLocale.value = result.locale;
            locale.value = result.locale;
        }
        // GitHub 配置
        if (result.githubUrl) {
            githubUrl.value = result.githubUrl;
            initialGithubUrl.value = result.githubUrl;
        }
        if (result.githubToken) {
            githubToken.value = result.githubToken;
            initialGithubToken.value = result.githubToken;
        }
        // Jira 配置
        if (result.jiraUrl) {
            jiraUrl.value = result.jiraUrl;
            initialJiraUrl.value = result.jiraUrl;
        }
        if (result.jiraEmail) {
            jiraEmail.value = result.jiraEmail;
            initialJiraEmail.value = result.jiraEmail;
        }
        if (result.jiraToken) {
            jiraToken.value = result.jiraToken;
            initialJiraToken.value = result.jiraToken;
        }
        // 时间范围配置
        if (result.dateMode) {
            dateMode.value = result.dateMode;
            initialDateMode.value = result.dateMode;
        }
        if (result.quickDays !== undefined) {
            quickDays.value = result.quickDays;
            initialQuickDays.value = result.quickDays;
        }
        if (result.customStartDate) {
            customStartDate.value = result.customStartDate;
            initialCustomStartDate.value = result.customStartDate;
        }
        if (result.customEndDate) {
            customEndDate.value = result.customEndDate;
            initialCustomEndDate.value = result.customEndDate;
        }
    });
});
// 监听 storage 变化，实现多页面同步
chrome.storage.onChanged.addListener((changes) => {
    if (changes.locale && changes.locale.newValue) {
        currentLocale.value = changes.locale.newValue;
        locale.value = changes.locale.newValue;
    }
});
function viewProgress() {
    try {
        const reportUrl = chrome.runtime.getURL('report.html');
        chrome.tabs.create({ url: reportUrl });
    }
    catch (error) {
        showMessage(t('options.openReportFailed') + (error instanceof Error ? error.message : ''), 'error');
    }
}
const githubUrl = ref('https://github.com');
const githubToken = ref('');
const jiraUrl = ref('');
const jiraEmail = ref('');
const jiraToken = ref('');
const jiraFilterField = ref('fixVersions'); // 默认使用 fixVersions
const availableJiraFields = ref([
    { id: 'fixVersions', name: 'Fix Version (Enterprise Only)' },
    { id: 'labels', name: 'Labels' },
    { id: 'priority', name: 'Priority' },
    { id: 'status', name: 'Status' },
    { id: 'components', name: 'Components' }
]);
const isLoadingFields = ref(false);
const showGithub = ref(false);
const showJira = ref(false);
const message = ref('');
const messageType = ref('info');
const testResults = ref([]);
const isTestingConnection = ref(false);
const testResultsRef = ref();
// 时间范围设置
const dateMode = ref('quick');
const quickDays = ref(7);
const customStartDate = ref('');
const customEndDate = ref('');
// 字段验证状态
const fieldErrors = ref({
    githubUrl: false,
    githubToken: false,
    jiraUrl: false,
    jiraEmail: false,
    jiraToken: false
});
// 初始值，用于检测是否有变化
const initialGithubUrl = ref('https://github.com');
const initialGithubToken = ref('');
const initialJiraUrl = ref('');
const initialJiraEmail = ref('');
const initialJiraToken = ref('');
// 时间范围初始值
const initialDateMode = ref('quick');
const initialQuickDays = ref(7);
const initialCustomStartDate = ref('');
const initialCustomEndDate = ref('');
// 计算是否有变化
const hasChanges = computed(() => {
    return githubUrl.value !== initialGithubUrl.value ||
        githubToken.value !== initialGithubToken.value ||
        jiraUrl.value !== initialJiraUrl.value ||
        jiraEmail.value !== initialJiraEmail.value ||
        jiraToken.value !== initialJiraToken.value ||
        dateMode.value !== initialDateMode.value ||
        quickDays.value !== initialQuickDays.value ||
        customStartDate.value !== initialCustomStartDate.value ||
        customEndDate.value !== initialCustomEndDate.value;
});
// const recentDaysText = computed(() => t('options.recentDays', { pickDays: 7 }))
// ("recentDaysText ====> " + recentDaysText.value)
// 计算属性
const today = computed(() => {
    return new Date().toISOString().split('T')[0];
});
const quickStartDate = computed(() => {
    const date = new Date();
    date.setDate(date.getDate() - quickDays.value + 1);
    return date.toLocaleDateString('zh-CN');
});
const quickEndDate = computed(() => {
    return new Date().toLocaleDateString('zh-CN');
});
const customDaysDiff = computed(() => {
    if (!customStartDate.value || !customEndDate.value)
        return 0;
    const start = new Date(customStartDate.value);
    const end = new Date(customEndDate.value);
    const diffTime = Math.abs(end.getTime() - start.getTime());
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
});
// Github URL 授权局部提示
const githubUrlAuthMsg = ref('');
const githubUrlAuthMsgType = ref('info');
// 监听 githubUrl 变化自动检测权限
watch(githubUrl, () => {
    githubUrlAuthMsg.value = '';
    checkGithubPermission();
});
// Jira URL 授权局部提示
const jiraUrlAuthMsg = ref('');
const jiraUrlAuthMsgType = ref('info');
watch(jiraUrl, () => { jiraUrlAuthMsg.value = ''; });
// 自动读取已保存的配置
onMounted(() => {
    chrome.storage.local.get([
        'githubUrl', 'githubToken', 'jiraUrl', 'jiraEmail', 'jiraToken', 'jiraFilterField',
        'dateMode', 'quickDays', 'customStartDate', 'customEndDate'
    ], (result) => {
        // GitHub 配置
        if (result.githubUrl) {
            githubUrl.value = result.githubUrl;
            initialGithubUrl.value = result.githubUrl;
        }
        if (result.githubToken) {
            githubToken.value = result.githubToken;
            initialGithubToken.value = result.githubToken;
        }
        // Jira 配置
        if (result.jiraUrl) {
            jiraUrl.value = result.jiraUrl;
            initialJiraUrl.value = result.jiraUrl;
            checkJiraPermission();
        }
        // 监听 jiraUrl 变化，自动检测权限
        watch(jiraUrl, () => {
            checkJiraPermission();
        });
        if (result.jiraEmail) {
            jiraEmail.value = result.jiraEmail;
            initialJiraEmail.value = result.jiraEmail;
        }
        if (result.jiraToken) {
            jiraToken.value = result.jiraToken;
            initialJiraToken.value = result.jiraToken;
        }
        if (result.jiraFilterField) {
            jiraFilterField.value = result.jiraFilterField;
        }
        // 如果 Jira 配置完整，尝试加载字段列表
        if (result.jiraUrl && result.jiraEmail && result.jiraToken) {
            loadJiraFields();
        }
        // 时间范围配置
        if (result.dateMode) {
            dateMode.value = result.dateMode;
            initialDateMode.value = result.dateMode;
        }
        if (result.quickDays !== undefined) {
            quickDays.value = result.quickDays;
            initialQuickDays.value = result.quickDays;
        }
        if (result.customStartDate) {
            customStartDate.value = result.customStartDate;
            initialCustomStartDate.value = result.customStartDate;
        }
        if (result.customEndDate) {
            customEndDate.value = result.customEndDate;
            initialCustomEndDate.value = result.customEndDate;
        }
    });
});
// 显示消息
function showMessage(text, type = 'info') {
    message.value = text;
    messageType.value = type;
    setTimeout(() => {
        message.value = '';
    }, 3000);
}
// 清除特定字段的错误状态
function clearFieldError(field) {
    fieldErrors.value[field] = false;
}
// 保存 token
function save() {
    chrome.storage.local.set({
        githubUrl: githubUrl.value,
        githubToken: githubToken.value,
        jiraUrl: jiraUrl.value,
        jiraEmail: jiraEmail.value,
        jiraToken: jiraToken.value,
        jiraFilterField: jiraFilterField.value,
        dateMode: dateMode.value,
        quickDays: quickDays.value,
        customStartDate: customStartDate.value,
        customEndDate: customEndDate.value,
    }, () => {
        // 更新初始值
        initialGithubUrl.value = githubUrl.value;
        initialGithubToken.value = githubToken.value;
        initialJiraUrl.value = jiraUrl.value;
        initialJiraEmail.value = jiraEmail.value;
        initialJiraToken.value = jiraToken.value;
        initialDateMode.value = dateMode.value;
        initialQuickDays.value = quickDays.value;
        initialCustomStartDate.value = customStartDate.value;
        initialCustomEndDate.value = customEndDate.value;
        showMessage("✅ " + t("options.saveSettingsSuccess"), 'success');
    });
}
// 清除 token
function clear() {
    if (confirm(t("options.confirmClearAll"))) {
        chrome.storage.local.remove([
            'githubUrl', 'githubToken', 'jiraUrl', 'jiraEmail', 'jiraToken', 'jiraFilterField',
            'dateMode', 'quickDays', 'customStartDate', 'customEndDate'
        ], () => {
            // 重置为默认值
            githubUrl.value = 'https://github.com';
            githubToken.value = '';
            jiraUrl.value = '';
            jiraEmail.value = '';
            jiraToken.value = '';
            jiraFilterField.value = 'fixVersions';
            // 重置时间范围设置
            dateMode.value = 'quick';
            quickDays.value = 7;
            customStartDate.value = '';
            customEndDate.value = '';
            initialGithubUrl.value = 'https://github.com';
            initialGithubToken.value = '';
            initialJiraUrl.value = '';
            initialJiraEmail.value = '';
            initialJiraToken.value = '';
            initialDateMode.value = 'quick';
            initialQuickDays.value = 7;
            initialCustomStartDate.value = '';
            initialCustomEndDate.value = '';
            testResults.value = [];
            showMessage('🗑 ' + t('options.clearAllSuccess'), 'info');
        });
    }
}
// 加载 Jira 可用字段
async function loadJiraFields() {
    const { getJiraFields, jiraConfig } = useJira();
    // 检查配置是否完整
    if (!jiraConfig.value.domain || !jiraConfig.value.email || !jiraConfig.value.apiToken) {
        return;
    }
    isLoadingFields.value = true;
    try {
        const fields = await getJiraFields();
        if (fields && fields.length > 0) {
            // 构建字段列表
            availableJiraFields.value = fields.map(field => ({
                id: field.id,
                name: field.name
            }));
        }
    }
    catch (error) {
        console.error('[Options] 加载 Jira 字段失败:', error);
    }
    finally {
        isLoadingFields.value = false;
    }
}
// 粘贴 token
async function pasteFromClipboard(type) {
    try {
        const text = await navigator.clipboard.readText();
        if (text) {
            if (type === 'github') {
                githubToken.value = text;
                showMessage('📋 ' + t('options.pasteGithubTokenSuccess'), 'success');
            }
            else {
                jiraToken.value = text;
                showMessage('📋 ' + t('options.pasteJiraTokenSuccess'), 'success');
            }
        }
        else {
            showMessage('❌ ' + t('options.clipboardEmpty'), 'error');
        }
    }
    catch (e) {
        showMessage('❌ ' + t('options.clipboardReadError'), 'error');
    }
}
// 测试 token 连接
async function testTokens() {
    if (isTestingConnection.value)
        return; // 防止重复点击
    isTestingConnection.value = true;
    testResults.value = [];
    showMessage('🧪 ' + t('options.testConnection') + '...', 'info');
    // 重置所有错误状态
    fieldErrors.value = {
        githubUrl: false,
        githubToken: false,
        jiraUrl: false,
        jiraEmail: false,
        jiraToken: false
    };
    const results = [];
    // 测试 GitHub token
    if (githubToken.value && githubUrl.value) {
        try {
            // 构建API URL - 对于 GitHub Enterprise，API通常在 /api/v3 路径下
            let apiUrl = githubUrl.value.trim();
            if (apiUrl.endsWith('/')) {
                apiUrl = apiUrl.slice(0, -1);
            }
            // GitHub.com 使用 api.github.com，企业版使用 yourserver.com/api/v3
            if (apiUrl === 'https://github.com') {
                apiUrl = 'https://api.github.com';
            }
            else {
                apiUrl = `${apiUrl}/api/v3`;
            }
            const response = await fetch(`${apiUrl}/user`, {
                headers: {
                    'Authorization': `token ${githubToken.value}`,
                    'User-Agent': 'DevTracker-Extension'
                }
            });
            if (response.ok) {
                const user = await response.json();
                results.push({
                    service: 'GitHub',
                    success: true,
                    message: `${t("options.connectionSuccess")}! ${t("options.user")}: ${user.name}`
                });
            }
            else {
                // 设置错误字段高亮
                if (response.status === 401) {
                    fieldErrors.value.githubToken = true;
                }
                else if (response.status === 404) {
                    fieldErrors.value.githubUrl = true;
                }
                else {
                    fieldErrors.value.githubToken = true;
                    fieldErrors.value.githubUrl = true;
                }
                results.push({
                    service: 'GitHub',
                    success: false,
                    message: `${t("options.connectionFailed")}: ${response.status} ${response.statusText}`
                    // message: `连接失败: ${response.status} ${response.statusText}`
                });
            }
        }
        catch (error) {
            // 网络错误通常是URL问题
            fieldErrors.value.githubUrl = true;
            results.push({
                service: 'GitHub',
                success: false,
                message: `${t("options.connectionError")}: ${error instanceof Error ? error.message : t("options.connectionErrorUnknown")}`
                // message: `连接错误: ${error instanceof Error ? error.message : '未知错误'}`
            });
        }
    }
    else if (githubToken.value || githubUrl.value) {
        // 部分字段缺失
        if (!githubUrl.value)
            fieldErrors.value.githubUrl = true;
        if (!githubToken.value)
            fieldErrors.value.githubToken = true;
        results.push({
            service: 'GitHub',
            success: false,
            message: t('options.githubFieldsIncomplete')
        });
    }
    // 测试 Jira token
    if (jiraToken.value && jiraUrl.value && jiraEmail.value) {
        try {
            let apiUrl = jiraUrl.value.trim();
            if (apiUrl.endsWith('/')) {
                apiUrl = apiUrl.slice(0, -1);
            }
            // 基本认证：email:token 进行 base64 编码
            const auth = btoa(`${jiraEmail.value}:${jiraToken.value}`);
            // 通过 background.js 代理 fetch，解决 CORS
            const jiraFetchRes = await new Promise(resolve => {
                chrome.runtime.sendMessage({
                    type: 'jira-fetch',
                    url: `${apiUrl}/rest/api/3/myself`,
                    method: 'GET',
                    headers: {
                        'Authorization': `Basic ${auth}`,
                        'Accept': 'application/json',
                        'Content-Type': 'application/json'
                    }
                }, resolve);
            });
            if (jiraFetchRes && jiraFetchRes.success) {
                const user = jiraFetchRes.data;
                results.push({
                    service: 'Jira',
                    success: true,
                    message: `${t("options.connectionSuccess")}！${t("options.user")}: ${user.displayName || user.emailAddress} (${apiUrl})`
                });
            }
            else {
                // 使用 background.js 返回的详细错误信息
                const errorMsg = jiraFetchRes?.errorMessage ||
                    `${t("options.connectionFailed")}: ${jiraFetchRes?.status || ''} ${jiraFetchRes?.data || jiraFetchRes?.error || ''}`;
                // 设置错误字段高亮
                if (jiraFetchRes && jiraFetchRes.status === 401) {
                    fieldErrors.value.jiraEmail = true;
                    fieldErrors.value.jiraToken = true;
                }
                else if (jiraFetchRes && jiraFetchRes.status === 404) {
                    fieldErrors.value.jiraUrl = true;
                }
                else {
                    fieldErrors.value.jiraUrl = true;
                    fieldErrors.value.jiraEmail = true;
                    fieldErrors.value.jiraToken = true;
                }
                results.push({
                    service: 'Jira',
                    success: false,
                    message: errorMsg
                });
            }
        }
        catch (error) {
            // 网络错误通常是URL问题
            fieldErrors.value.jiraUrl = true;
            results.push({
                service: 'Jira',
                success: false,
                message: `${t("options.connectionError")}: ${error instanceof Error ? error.message : t("options.connectionErrorUnknown")}`
                // message: `连接错误: ${error instanceof Error ? error.message : '未知错误'}`
            });
        }
    }
    else if (jiraToken.value || jiraUrl.value || jiraEmail.value) {
        // 部分字段缺失，高亮未填写的字段
        if (!jiraUrl.value)
            fieldErrors.value.jiraUrl = true;
        if (!jiraEmail.value)
            fieldErrors.value.jiraEmail = true;
        if (!jiraToken.value)
            fieldErrors.value.jiraToken = true;
        results.push({
            service: 'Jira',
            success: false,
            message: t("options.connectionFieldsIncomplete4JIRA")
        });
    }
    testResults.value = results;
    const allSuccess = results.every(r => r.success);
    if (allSuccess && results.length > 0) {
        showMessage('🎉 ' + t('options.allConnectionsSuccess'), 'success');
    }
    else if (results.length > 0) {
        showMessage('⚠️ ' + t('options.someConnectionsFailed'), 'error');
    }
    else {
        showMessage('ℹ️ ' + t('options.pleaseConfigTokenFirst'), 'info');
    }
    // 重置加载状态
    isTestingConnection.value = false;
    // 滚动到测试结果
    if (results.length > 0) {
        scrollToResults();
    }
}
// 滚动到测试结果区域
function scrollToResults() {
    setTimeout(() => {
        if (testResultsRef.value) {
            testResultsRef.value.scrollIntoView({
                behavior: 'smooth',
                block: 'center', // 居中显示，而不是顶部对齐
                inline: 'nearest'
            });
        }
    }, 300); // 增加延迟，让动画完成后再滚动
}
debugger; /* PartiallyEnd: #3632/scriptSetup.vue */
const __VLS_ctx = {};
let __VLS_elements;
let __VLS_components;
let __VLS_directives;
/** @type {__VLS_StyleScopedClasses['authorize-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['authorize-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['form-group']} */ ;
/** @type {__VLS_StyleScopedClasses['url-input']} */ ;
/** @type {__VLS_StyleScopedClasses['url-input']} */ ;
/** @type {__VLS_StyleScopedClasses['url-input']} */ ;
/** @type {__VLS_StyleScopedClasses['error']} */ ;
/** @type {__VLS_StyleScopedClasses['token-input']} */ ;
/** @type {__VLS_StyleScopedClasses['token-input']} */ ;
/** @type {__VLS_StyleScopedClasses['error']} */ ;
/** @type {__VLS_StyleScopedClasses['token-input']} */ ;
/** @type {__VLS_StyleScopedClasses['error']} */ ;
/** @type {__VLS_StyleScopedClasses['toggle-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['link-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['link-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['clipboard-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['clipboard-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['save-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['test-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['clear-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['save-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['save-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['save-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['test-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['test-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['test-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['test-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['clear-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['view-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['view-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['clear-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['message']} */ ;
/** @type {__VLS_StyleScopedClasses['message']} */ ;
/** @type {__VLS_StyleScopedClasses['error']} */ ;
/** @type {__VLS_StyleScopedClasses['message']} */ ;
/** @type {__VLS_StyleScopedClasses['test-results']} */ ;
/** @type {__VLS_StyleScopedClasses['test-results']} */ ;
/** @type {__VLS_StyleScopedClasses['visible']} */ ;
/** @type {__VLS_StyleScopedClasses['test-results']} */ ;
/** @type {__VLS_StyleScopedClasses['test-results']} */ ;
/** @type {__VLS_StyleScopedClasses['test-results']} */ ;
/** @type {__VLS_StyleScopedClasses['test-results']} */ ;
/** @type {__VLS_StyleScopedClasses['success']} */ ;
/** @type {__VLS_StyleScopedClasses['test-results']} */ ;
/** @type {__VLS_StyleScopedClasses['error']} */ ;
/** @type {__VLS_StyleScopedClasses['toggle-option']} */ ;
/** @type {__VLS_StyleScopedClasses['day-slider']} */ ;
/** @type {__VLS_StyleScopedClasses['day-slider']} */ ;
/** @type {__VLS_StyleScopedClasses['date-input']} */ ;
/** @type {__VLS_StyleScopedClasses['loading-dots']} */ ;
/** @type {__VLS_StyleScopedClasses['loading-dots']} */ ;
/** @type {__VLS_StyleScopedClasses['loading-dots']} */ ;
/** @type {__VLS_StyleScopedClasses['loading-dots']} */ ;
/** @type {__VLS_StyleScopedClasses['test-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['testing']} */ ;
/** @type {__VLS_StyleScopedClasses['save-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['test-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['clear-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['options-container']} */ ;
/** @type {__VLS_StyleScopedClasses['actions']} */ ;
/** @type {__VLS_StyleScopedClasses['hint-actions']} */ ;
/** @type {__VLS_StyleScopedClasses['date-input-group']} */ ;
// CSS variable injection 
// CSS variable injection end 
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "options-container" },
});
__VLS_asFunctionalElement(__VLS_elements.header, __VLS_elements.header)({
    ...{ class: "header" },
});
__VLS_asFunctionalElement(__VLS_elements.h1, __VLS_elements.h1)({
    ...{ class: "title" },
});
(__VLS_ctx.$t('options.title'));
// @ts-ignore
[$t,];
__VLS_asFunctionalElement(__VLS_elements.p, __VLS_elements.p)({
    ...{ class: "subtitle" },
});
(__VLS_ctx.$t('options.subtitle'));
// @ts-ignore
[$t,];
__VLS_asFunctionalElement(__VLS_elements.main, __VLS_elements.main)({
    ...{ class: "main-content" },
});
__VLS_asFunctionalElement(__VLS_elements.section, __VLS_elements.section)({
    ...{ class: "section" },
});
__VLS_asFunctionalElement(__VLS_elements.h2, __VLS_elements.h2)({
    ...{ class: "section-title" },
});
(__VLS_ctx.$t('options.githubSettings'));
// @ts-ignore
[$t,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "form-group" },
});
__VLS_asFunctionalElement(__VLS_elements.label, __VLS_elements.label)({
    for: "github-url",
});
(__VLS_ctx.$t('options.githubUrl'));
// @ts-ignore
[$t,];
__VLS_asFunctionalElement(__VLS_elements.input)({
    ...{ onInput: (...[$event]) => {
            __VLS_ctx.clearFieldError('githubUrl');
            // @ts-ignore
            [clearFieldError,];
        } },
    id: "github-url",
    type: "url",
    placeholder: (__VLS_ctx.$t('options.githubUrlPlaceholder')),
    ...{ class: "url-input" },
    ...{ class: ({ 'error': __VLS_ctx.fieldErrors.githubUrl }) },
});
(__VLS_ctx.githubUrl);
// @ts-ignore
[$t, fieldErrors, githubUrl,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "hint" },
});
if (__VLS_ctx.githubUrlAuthMsg) {
    // @ts-ignore
    [githubUrlAuthMsg,];
    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
        ...{ class: (['auth-msg', __VLS_ctx.githubUrlAuthMsgType]) },
        ...{ style: ({
                marginTop: '4px',
                display: 'block',
                fontWeight: 'bold',
                color: __VLS_ctx.githubUrlAuthMsgType === 'error' ? '#c53030' : (__VLS_ctx.githubUrlAuthMsgType === 'success' ? '#22543d' : '#2a4365'),
                background: __VLS_ctx.githubUrlAuthMsgType === 'error' ? '#fff5f5' : (__VLS_ctx.githubUrlAuthMsgType === 'success' ? '#f0fff4' : '#ebf8ff'),
                border: '1px solid',
                borderColor: __VLS_ctx.githubUrlAuthMsgType === 'error' ? '#feb2b2' : (__VLS_ctx.githubUrlAuthMsgType === 'success' ? '#9ae6b4' : '#90cdf4'),
                borderRadius: '6px',
                padding: '6px 10px',
            }) },
    });
    // @ts-ignore
    [githubUrlAuthMsgType, githubUrlAuthMsgType, githubUrlAuthMsgType, githubUrlAuthMsgType, githubUrlAuthMsgType, githubUrlAuthMsgType, githubUrlAuthMsgType,];
    (__VLS_ctx.githubUrlAuthMsg);
    // @ts-ignore
    [githubUrlAuthMsg,];
}
__VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
    ...{ class: "hint-text" },
});
if (!__VLS_ctx.hasGithubPermission && __VLS_ctx.githubUrl) {
    // @ts-ignore
    [githubUrl, hasGithubPermission,];
    __VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
        ...{ onClick: (__VLS_ctx.requestGithubPermission) },
        ...{ class: "authorize-btn" },
        type: "button",
    });
    // @ts-ignore
    [requestGithubPermission,];
    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
        ...{ class: "icon-no-underline" },
    });
    (__VLS_ctx.$t('options.githubAuthorize') || 'Authorize access to this domain');
    // @ts-ignore
    [$t,];
}
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "form-group" },
});
__VLS_asFunctionalElement(__VLS_elements.label, __VLS_elements.label)({
    for: "github-token",
});
(__VLS_ctx.$t('options.githubToken'));
// @ts-ignore
[$t,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "input-wrapper" },
});
__VLS_asFunctionalElement(__VLS_elements.input)({
    ...{ onInput: (...[$event]) => {
            __VLS_ctx.clearFieldError('githubToken');
            // @ts-ignore
            [clearFieldError,];
        } },
    id: "github-token",
    type: (__VLS_ctx.showGithub ? 'text' : 'password'),
    placeholder: (__VLS_ctx.$t('options.githubTokenPlaceholder')),
    ...{ class: "token-input" },
    ...{ class: ({ 'error': __VLS_ctx.fieldErrors.githubToken }) },
});
(__VLS_ctx.githubToken);
// @ts-ignore
[$t, fieldErrors, showGithub, githubToken,];
__VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
    ...{ onClick: (...[$event]) => {
            __VLS_ctx.showGithub = !__VLS_ctx.showGithub;
            // @ts-ignore
            [showGithub, showGithub,];
        } },
    ...{ class: "toggle-btn" },
    type: "button",
});
(__VLS_ctx.showGithub ? '🙈' : '👁');
// @ts-ignore
[showGithub,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "hint" },
});
__VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
    ...{ class: "hint-text" },
});
(__VLS_ctx.$t('options.githubTokenHint1'));
// @ts-ignore
[$t,];
__VLS_asFunctionalElement(__VLS_elements.code, __VLS_elements.code)({});
(__VLS_ctx.$t('options.githubTokenHint2'));
// @ts-ignore
[$t,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "hint-actions" },
});
__VLS_asFunctionalElement(__VLS_elements.a, __VLS_elements.a)({
    href: "https://github.com/settings/tokens",
    target: "_blank",
    rel: "noopener noreferrer",
    ...{ class: "link-btn" },
});
(__VLS_ctx.$t('options.generateGithubToken'));
// @ts-ignore
[$t,];
__VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
    ...{ onClick: (...[$event]) => {
            __VLS_ctx.pasteFromClipboard('github');
            // @ts-ignore
            [pasteFromClipboard,];
        } },
    ...{ class: "clipboard-btn" },
    type: "button",
});
(__VLS_ctx.$t('options.pasteFromClipboard'));
// @ts-ignore
[$t,];
__VLS_asFunctionalElement(__VLS_elements.section, __VLS_elements.section)({
    ...{ class: "section" },
});
__VLS_asFunctionalElement(__VLS_elements.h2, __VLS_elements.h2)({
    ...{ class: "section-title" },
});
(__VLS_ctx.$t('options.jiraSettings'));
// @ts-ignore
[$t,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "form-group" },
});
__VLS_asFunctionalElement(__VLS_elements.label, __VLS_elements.label)({
    for: "jira-url",
});
(__VLS_ctx.$t('options.jiraUrl'));
// @ts-ignore
[$t,];
__VLS_asFunctionalElement(__VLS_elements.input)({
    ...{ onInput: (...[$event]) => {
            __VLS_ctx.clearFieldError('jiraUrl');
            // @ts-ignore
            [clearFieldError,];
        } },
    id: "jira-url",
    type: "url",
    placeholder: (__VLS_ctx.$t('options.jiraUrlPlaceholder')),
    ...{ class: "url-input" },
    ...{ class: ({ 'error': __VLS_ctx.fieldErrors.jiraUrl || __VLS_ctx.jiraUrlAuthMsgType === 'error' && __VLS_ctx.jiraUrlAuthMsg }) },
});
(__VLS_ctx.jiraUrl);
// @ts-ignore
[$t, fieldErrors, jiraUrlAuthMsgType, jiraUrlAuthMsg, jiraUrl,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "hint" },
});
if (__VLS_ctx.jiraUrlAuthMsg) {
    // @ts-ignore
    [jiraUrlAuthMsg,];
    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
        ...{ class: (['auth-msg', __VLS_ctx.jiraUrlAuthMsgType]) },
        ...{ style: ({
                marginTop: '4px',
                display: 'block',
                fontWeight: 'bold',
                color: __VLS_ctx.jiraUrlAuthMsgType === 'error' ? '#c53030' : (__VLS_ctx.jiraUrlAuthMsgType === 'success' ? '#22543d' : '#2a4365'),
                background: __VLS_ctx.jiraUrlAuthMsgType === 'error' ? '#fff5f5' : (__VLS_ctx.jiraUrlAuthMsgType === 'success' ? '#f0fff4' : '#ebf8ff'),
                border: '1px solid',
                borderColor: __VLS_ctx.jiraUrlAuthMsgType === 'error' ? '#feb2b2' : (__VLS_ctx.jiraUrlAuthMsgType === 'success' ? '#9ae6b4' : '#90cdf4'),
                borderRadius: '6px',
                padding: '6px 10px',
            }) },
    });
    // @ts-ignore
    [jiraUrlAuthMsgType, jiraUrlAuthMsgType, jiraUrlAuthMsgType, jiraUrlAuthMsgType, jiraUrlAuthMsgType, jiraUrlAuthMsgType, jiraUrlAuthMsgType,];
    (__VLS_ctx.jiraUrlAuthMsg);
    // @ts-ignore
    [jiraUrlAuthMsg,];
}
__VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
    ...{ class: "hint-text" },
});
if (!__VLS_ctx.hasJiraPermission && __VLS_ctx.jiraUrl) {
    // @ts-ignore
    [jiraUrl, hasJiraPermission,];
    __VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
        ...{ onClick: (__VLS_ctx.requestJiraPermission) },
        ...{ class: "authorize-btn" },
        type: "button",
    });
    // @ts-ignore
    [requestJiraPermission,];
    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
        ...{ class: "icon-no-underline" },
    });
    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
        ...{ class: "text-underline" },
    });
    (__VLS_ctx.$t('options.jiraAuthorize') || '授权访问该域名');
    // @ts-ignore
    [$t,];
}
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "form-group" },
});
__VLS_asFunctionalElement(__VLS_elements.label, __VLS_elements.label)({
    for: "jira-email",
});
(__VLS_ctx.$t('options.jiraEmail'));
// @ts-ignore
[$t,];
__VLS_asFunctionalElement(__VLS_elements.input)({
    ...{ onInput: (...[$event]) => {
            __VLS_ctx.clearFieldError('jiraEmail');
            // @ts-ignore
            [clearFieldError,];
        } },
    id: "jira-email",
    type: "email",
    placeholder: (__VLS_ctx.$t('options.jiraEmailPlaceholder')),
    ...{ class: "url-input" },
    ...{ class: ({ 'error': __VLS_ctx.fieldErrors.jiraEmail }) },
});
(__VLS_ctx.jiraEmail);
// @ts-ignore
[$t, fieldErrors, jiraEmail,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "hint" },
});
__VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
    ...{ class: "hint-text" },
});
(__VLS_ctx.$t('options.jiraEmailHint'));
// @ts-ignore
[$t,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "form-group" },
});
__VLS_asFunctionalElement(__VLS_elements.label, __VLS_elements.label)({
    for: "jira-token",
});
(__VLS_ctx.$t('options.jiraToken'));
// @ts-ignore
[$t,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "input-wrapper" },
});
__VLS_asFunctionalElement(__VLS_elements.input)({
    ...{ onInput: (...[$event]) => {
            __VLS_ctx.clearFieldError('jiraToken');
            // @ts-ignore
            [clearFieldError,];
        } },
    id: "jira-token",
    type: (__VLS_ctx.showJira ? 'text' : 'password'),
    placeholder: (__VLS_ctx.$t('options.jiraTokenPlaceholder')),
    ...{ class: "token-input" },
    ...{ class: ({ 'error': __VLS_ctx.fieldErrors.jiraToken }) },
});
(__VLS_ctx.jiraToken);
// @ts-ignore
[$t, fieldErrors, showJira, jiraToken,];
__VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
    ...{ onClick: (...[$event]) => {
            __VLS_ctx.showJira = !__VLS_ctx.showJira;
            // @ts-ignore
            [showJira, showJira,];
        } },
    ...{ class: "toggle-btn" },
    type: "button",
});
(__VLS_ctx.showJira ? '🙈' : '👁');
// @ts-ignore
[showJira,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "hint" },
});
__VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
    ...{ class: "hint-text" },
});
(__VLS_ctx.$t('options.jiraTokenHint'));
// @ts-ignore
[$t,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "hint-actions" },
});
__VLS_asFunctionalElement(__VLS_elements.a, __VLS_elements.a)({
    href: "https://id.atlassian.com/manage-profile/security/api-tokens",
    target: "_blank",
    rel: "noopener noreferrer",
    ...{ class: "link-btn" },
});
(__VLS_ctx.$t('options.generateJiraToken'));
// @ts-ignore
[$t,];
__VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
    ...{ onClick: (...[$event]) => {
            __VLS_ctx.pasteFromClipboard('jira');
            // @ts-ignore
            [pasteFromClipboard,];
        } },
    ...{ class: "clipboard-btn" },
    type: "button",
});
(__VLS_ctx.$t('options.pasteFromClipboard'));
// @ts-ignore
[$t,];
__VLS_asFunctionalElement(__VLS_elements.section, __VLS_elements.section)({
    ...{ class: "section" },
});
__VLS_asFunctionalElement(__VLS_elements.h2, __VLS_elements.h2)({
    ...{ class: "section-title" },
});
(__VLS_ctx.$t('options.reportTimeRange'));
// @ts-ignore
[$t,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "form-group" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "toggle-group" },
});
__VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
    ...{ onClick: (...[$event]) => {
            __VLS_ctx.dateMode = 'quick';
            // @ts-ignore
            [dateMode,];
        } },
    ...{ class: "toggle-option" },
    ...{ class: ({ active: __VLS_ctx.dateMode === 'quick' }) },
    type: "button",
});
// @ts-ignore
[dateMode,];
(__VLS_ctx.$t('options.quickSelect'));
// @ts-ignore
[$t,];
__VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
    ...{ onClick: (...[$event]) => {
            __VLS_ctx.dateMode = 'custom';
            // @ts-ignore
            [dateMode,];
        } },
    ...{ class: "toggle-option" },
    ...{ class: ({ active: __VLS_ctx.dateMode === 'custom' }) },
    type: "button",
});
// @ts-ignore
[dateMode,];
(__VLS_ctx.$t('options.customDate'));
// @ts-ignore
[$t,];
if (__VLS_ctx.dateMode === 'quick') {
    // @ts-ignore
    [dateMode,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "form-group" },
    });
    __VLS_asFunctionalElement(__VLS_elements.label, __VLS_elements.label)({});
    (__VLS_ctx.$t('options.recent'));
    // @ts-ignore
    [$t,];
    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
        ...{ class: "font-bold text-blue-600" },
    });
    (__VLS_ctx.quickDays);
    // @ts-ignore
    [quickDays,];
    (__VLS_ctx.$t('options.days'));
    // @ts-ignore
    [$t,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "slider-container" },
    });
    __VLS_asFunctionalElement(__VLS_elements.input)({
        type: "range",
        min: "1",
        max: "30",
        ...{ class: "day-slider" },
    });
    (__VLS_ctx.quickDays);
    // @ts-ignore
    [quickDays,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "slider-labels" },
    });
    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
    (__VLS_ctx.$t('options.day'));
    // @ts-ignore
    [$t,];
    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
    (__VLS_ctx.$t('options.day'));
    // @ts-ignore
    [$t,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "preview-dates" },
    });
    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
        ...{ class: "preview-text" },
    });
    (__VLS_ctx.$t('options.trackingProgressFrom'));
    // @ts-ignore
    [$t,];
    __VLS_asFunctionalElement(__VLS_elements.strong, __VLS_elements.strong)({});
    (__VLS_ctx.quickStartDate);
    // @ts-ignore
    [quickStartDate,];
    __VLS_asFunctionalElement(__VLS_elements.strong, __VLS_elements.strong)({});
    (__VLS_ctx.quickEndDate);
    // @ts-ignore
    [quickEndDate,];
}
if (__VLS_ctx.dateMode === 'custom') {
    // @ts-ignore
    [dateMode,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "date-range-container" },
    });
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "date-input-group" },
    });
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "form-group" },
    });
    __VLS_asFunctionalElement(__VLS_elements.label, __VLS_elements.label)({
        for: "start-date",
    });
    (__VLS_ctx.$t('options.startDate'));
    // @ts-ignore
    [$t,];
    __VLS_asFunctionalElement(__VLS_elements.input)({
        id: "start-date",
        type: "date",
        ...{ class: "date-input" },
        max: (__VLS_ctx.customEndDate || __VLS_ctx.today),
    });
    (__VLS_ctx.customStartDate);
    // @ts-ignore
    [customEndDate, today, customStartDate,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "form-group" },
    });
    __VLS_asFunctionalElement(__VLS_elements.label, __VLS_elements.label)({
        for: "end-date",
    });
    (__VLS_ctx.$t('options.endDate'));
    // @ts-ignore
    [$t,];
    __VLS_asFunctionalElement(__VLS_elements.input)({
        id: "end-date",
        type: "date",
        ...{ class: "date-input" },
        min: (__VLS_ctx.customStartDate),
        max: (__VLS_ctx.today),
    });
    (__VLS_ctx.customEndDate);
    // @ts-ignore
    [customEndDate, today, customStartDate,];
    if (__VLS_ctx.customStartDate && __VLS_ctx.customEndDate) {
        // @ts-ignore
        [customEndDate, customStartDate,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "preview-dates" },
        });
        __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
            ...{ class: "preview-text" },
        });
        (__VLS_ctx.$t('options.trackingProgressOver'));
        // @ts-ignore
        [$t,];
        __VLS_asFunctionalElement(__VLS_elements.strong, __VLS_elements.strong)({});
        (__VLS_ctx.customDaysDiff);
        // @ts-ignore
        [customDaysDiff,];
        (__VLS_ctx.$t('options.days'));
        // @ts-ignore
        [$t,];
    }
}
__VLS_asFunctionalElement(__VLS_elements.section, __VLS_elements.section)({
    ...{ class: "actions" },
});
__VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
    ...{ onClick: (__VLS_ctx.save) },
    ...{ class: "save-btn" },
    type: "button",
    disabled: (!__VLS_ctx.hasChanges),
});
// @ts-ignore
[save, hasChanges,];
(__VLS_ctx.$t('options.saveSettings'));
// @ts-ignore
[$t,];
__VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
    ...{ onClick: (__VLS_ctx.testTokens) },
    ...{ class: "test-btn" },
    ...{ class: ({ 'testing': __VLS_ctx.isTestingConnection }) },
    type: "button",
    disabled: ((!__VLS_ctx.githubToken && !__VLS_ctx.jiraToken) || __VLS_ctx.isTestingConnection),
});
// @ts-ignore
[githubToken, jiraToken, testTokens, isTestingConnection, isTestingConnection,];
if (__VLS_ctx.isTestingConnection) {
    // @ts-ignore
    [isTestingConnection,];
    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
        ...{ class: "loading-dots" },
    });
    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
}
else {
    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
}
(__VLS_ctx.$t('options.testConnection'));
// @ts-ignore
[$t,];
__VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
    ...{ onClick: (__VLS_ctx.clear) },
    ...{ class: "clear-btn" },
    type: "button",
});
// @ts-ignore
[clear,];
(__VLS_ctx.$t('options.clearAll'));
// @ts-ignore
[$t,];
__VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
    ...{ onClick: (__VLS_ctx.viewProgress) },
    ...{ class: "view-btn" },
    type: "button",
});
// @ts-ignore
[viewProgress,];
(__VLS_ctx.$t('options.viewProgress'));
// @ts-ignore
[$t,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "message-container" },
});
const __VLS_0 = {}.transition;
/** @type {[typeof __VLS_components.Transition, typeof __VLS_components.transition, typeof __VLS_components.Transition, typeof __VLS_components.transition, ]} */ ;
// @ts-ignore
Transition;
// @ts-ignore
const __VLS_1 = __VLS_asFunctionalComponent(__VLS_0, new __VLS_0({
    name: "message-fade",
}));
const __VLS_2 = __VLS_1({
    name: "message-fade",
}, ...__VLS_functionalComponentArgsRest(__VLS_1));
const { default: __VLS_4 } = __VLS_3.slots;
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
var __VLS_3;
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ref: "testResultsRef",
    ...{ class: "test-results" },
    ...{ class: ({ 'visible': __VLS_ctx.testResults.length > 0 }) },
});
/** @type {typeof __VLS_ctx.testResultsRef} */ ;
// @ts-ignore
[testResults, testResultsRef,];
const __VLS_5 = {}.transition;
/** @type {[typeof __VLS_components.Transition, typeof __VLS_components.transition, typeof __VLS_components.Transition, typeof __VLS_components.transition, ]} */ ;
// @ts-ignore
Transition;
// @ts-ignore
const __VLS_6 = __VLS_asFunctionalComponent(__VLS_5, new __VLS_5({
    name: "fade-slide",
}));
const __VLS_7 = __VLS_6({
    name: "fade-slide",
}, ...__VLS_functionalComponentArgsRest(__VLS_6));
const { default: __VLS_9 } = __VLS_8.slots;
if (__VLS_ctx.testResults.length > 0) {
    // @ts-ignore
    [testResults,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "test-results-content" },
    });
    __VLS_asFunctionalElement(__VLS_elements.h3, __VLS_elements.h3)({});
    (__VLS_ctx.$t('options.testResultsTitle'));
    // @ts-ignore
    [$t,];
    __VLS_asFunctionalElement(__VLS_elements.ul, __VLS_elements.ul)({});
    for (const [result] of __VLS_getVForSourceType((__VLS_ctx.testResults))) {
        // @ts-ignore
        [testResults,];
        __VLS_asFunctionalElement(__VLS_elements.li, __VLS_elements.li)({
            key: (result.service),
            ...{ class: (result.success ? 'success' : 'error') },
        });
        (result.service);
        (result.message);
    }
}
var __VLS_8;
/** @type {__VLS_StyleScopedClasses['options-container']} */ ;
/** @type {__VLS_StyleScopedClasses['header']} */ ;
/** @type {__VLS_StyleScopedClasses['title']} */ ;
/** @type {__VLS_StyleScopedClasses['subtitle']} */ ;
/** @type {__VLS_StyleScopedClasses['main-content']} */ ;
/** @type {__VLS_StyleScopedClasses['section']} */ ;
/** @type {__VLS_StyleScopedClasses['section-title']} */ ;
/** @type {__VLS_StyleScopedClasses['form-group']} */ ;
/** @type {__VLS_StyleScopedClasses['url-input']} */ ;
/** @type {__VLS_StyleScopedClasses['error']} */ ;
/** @type {__VLS_StyleScopedClasses['hint']} */ ;
/** @type {__VLS_StyleScopedClasses['auth-msg']} */ ;
/** @type {__VLS_StyleScopedClasses['hint-text']} */ ;
/** @type {__VLS_StyleScopedClasses['authorize-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['icon-no-underline']} */ ;
/** @type {__VLS_StyleScopedClasses['form-group']} */ ;
/** @type {__VLS_StyleScopedClasses['input-wrapper']} */ ;
/** @type {__VLS_StyleScopedClasses['token-input']} */ ;
/** @type {__VLS_StyleScopedClasses['error']} */ ;
/** @type {__VLS_StyleScopedClasses['toggle-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['hint']} */ ;
/** @type {__VLS_StyleScopedClasses['hint-text']} */ ;
/** @type {__VLS_StyleScopedClasses['hint-actions']} */ ;
/** @type {__VLS_StyleScopedClasses['link-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['clipboard-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['section']} */ ;
/** @type {__VLS_StyleScopedClasses['section-title']} */ ;
/** @type {__VLS_StyleScopedClasses['form-group']} */ ;
/** @type {__VLS_StyleScopedClasses['url-input']} */ ;
/** @type {__VLS_StyleScopedClasses['error']} */ ;
/** @type {__VLS_StyleScopedClasses['hint']} */ ;
/** @type {__VLS_StyleScopedClasses['auth-msg']} */ ;
/** @type {__VLS_StyleScopedClasses['hint-text']} */ ;
/** @type {__VLS_StyleScopedClasses['authorize-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['icon-no-underline']} */ ;
/** @type {__VLS_StyleScopedClasses['text-underline']} */ ;
/** @type {__VLS_StyleScopedClasses['form-group']} */ ;
/** @type {__VLS_StyleScopedClasses['url-input']} */ ;
/** @type {__VLS_StyleScopedClasses['error']} */ ;
/** @type {__VLS_StyleScopedClasses['hint']} */ ;
/** @type {__VLS_StyleScopedClasses['hint-text']} */ ;
/** @type {__VLS_StyleScopedClasses['form-group']} */ ;
/** @type {__VLS_StyleScopedClasses['input-wrapper']} */ ;
/** @type {__VLS_StyleScopedClasses['token-input']} */ ;
/** @type {__VLS_StyleScopedClasses['error']} */ ;
/** @type {__VLS_StyleScopedClasses['toggle-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['hint']} */ ;
/** @type {__VLS_StyleScopedClasses['hint-text']} */ ;
/** @type {__VLS_StyleScopedClasses['hint-actions']} */ ;
/** @type {__VLS_StyleScopedClasses['link-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['clipboard-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['section']} */ ;
/** @type {__VLS_StyleScopedClasses['section-title']} */ ;
/** @type {__VLS_StyleScopedClasses['form-group']} */ ;
/** @type {__VLS_StyleScopedClasses['toggle-group']} */ ;
/** @type {__VLS_StyleScopedClasses['toggle-option']} */ ;
/** @type {__VLS_StyleScopedClasses['active']} */ ;
/** @type {__VLS_StyleScopedClasses['toggle-option']} */ ;
/** @type {__VLS_StyleScopedClasses['active']} */ ;
/** @type {__VLS_StyleScopedClasses['form-group']} */ ;
/** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['slider-container']} */ ;
/** @type {__VLS_StyleScopedClasses['day-slider']} */ ;
/** @type {__VLS_StyleScopedClasses['slider-labels']} */ ;
/** @type {__VLS_StyleScopedClasses['preview-dates']} */ ;
/** @type {__VLS_StyleScopedClasses['preview-text']} */ ;
/** @type {__VLS_StyleScopedClasses['date-range-container']} */ ;
/** @type {__VLS_StyleScopedClasses['date-input-group']} */ ;
/** @type {__VLS_StyleScopedClasses['form-group']} */ ;
/** @type {__VLS_StyleScopedClasses['date-input']} */ ;
/** @type {__VLS_StyleScopedClasses['form-group']} */ ;
/** @type {__VLS_StyleScopedClasses['date-input']} */ ;
/** @type {__VLS_StyleScopedClasses['preview-dates']} */ ;
/** @type {__VLS_StyleScopedClasses['preview-text']} */ ;
/** @type {__VLS_StyleScopedClasses['actions']} */ ;
/** @type {__VLS_StyleScopedClasses['save-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['test-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['testing']} */ ;
/** @type {__VLS_StyleScopedClasses['loading-dots']} */ ;
/** @type {__VLS_StyleScopedClasses['clear-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['view-btn']} */ ;
/** @type {__VLS_StyleScopedClasses['message-container']} */ ;
/** @type {__VLS_StyleScopedClasses['message']} */ ;
/** @type {__VLS_StyleScopedClasses['test-results']} */ ;
/** @type {__VLS_StyleScopedClasses['visible']} */ ;
/** @type {__VLS_StyleScopedClasses['test-results-content']} */ ;
var __VLS_dollars;
const __VLS_self = (await import('vue')).defineComponent({
    setup: () => ({
        hasGithubPermission: hasGithubPermission,
        requestGithubPermission: requestGithubPermission,
        hasJiraPermission: hasJiraPermission,
        requestJiraPermission: requestJiraPermission,
        viewProgress: viewProgress,
        githubUrl: githubUrl,
        githubToken: githubToken,
        jiraUrl: jiraUrl,
        jiraEmail: jiraEmail,
        jiraToken: jiraToken,
        showGithub: showGithub,
        showJira: showJira,
        message: message,
        messageType: messageType,
        testResults: testResults,
        isTestingConnection: isTestingConnection,
        testResultsRef: testResultsRef,
        dateMode: dateMode,
        quickDays: quickDays,
        customStartDate: customStartDate,
        customEndDate: customEndDate,
        fieldErrors: fieldErrors,
        hasChanges: hasChanges,
        today: today,
        quickStartDate: quickStartDate,
        quickEndDate: quickEndDate,
        customDaysDiff: customDaysDiff,
        githubUrlAuthMsg: githubUrlAuthMsg,
        githubUrlAuthMsgType: githubUrlAuthMsgType,
        jiraUrlAuthMsg: jiraUrlAuthMsg,
        jiraUrlAuthMsgType: jiraUrlAuthMsgType,
        clearFieldError: clearFieldError,
        save: save,
        clear: clear,
        pasteFromClipboard: pasteFromClipboard,
        testTokens: testTokens,
    }),
});
export default (await import('vue')).defineComponent({});
; /* PartiallyEnd: #4569/main.vue */
//# sourceMappingURL=Options.vue.js.map