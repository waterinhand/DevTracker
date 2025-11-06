import { useI18n } from 'vue-i18n';
const { t } = useI18n();
import { computed, onMounted, ref } from 'vue';
import { useGitHub } from '../../composables/useGitHub';
import { useJira } from '../../composables/useJira';
const props = withDefaults(defineProps(), {
    isRefreshing: false
});
const emit = defineEmits();
const { githubConfig, loadGitHubConfig } = useGitHub();
const { jiraConfig } = useJira();
/* current user */
const currentUserEmail = ref('');
onMounted(async () => {
    await loadGitHubConfig();
    if (githubConfig.value.token) {
        try {
            const response = await fetch('https://api.github.com/user', {
                headers: {
                    Authorization: `token ${githubConfig.value.token}`,
                    Accept: 'application/vnd.github.v3+json'
                }
            });
            if (response.ok) {
                const user = await response.json();
                console.log('[TechnicalReportPreview] GitHub user API 响应:', user);
                // 优先使用 email，如果没有 email 则不设置 currentUserEmail
                // 这样就不会出现 "My Report" tab
                if (user.email && user.email.includes('@')) {
                    currentUserEmail.value = user.email;
                }
                else {
                    console.warn('[TechnicalReportPreview] GitHub 用户没有公开 email，不显示 "My Report" tab');
                    currentUserEmail.value = '';
                }
            }
        }
        catch (err) {
            console.error('获取当前用户邮箱出错:', err);
        }
    }
});
// 判断 issue 是否已合入 master/main 分支
const showMergedToMaster = (issue) => {
    const relatedCommits = (props.commits || []).filter(c => Array.isArray(c.relatedIssues) && c.relatedIssues.some(ri => ri.key === issue.key));
    return relatedCommits.some(c => {
        if ('branch' in c && c.branch && (c.branch === 'master' || c.branch === 'main'))
            return true;
        if ('message' in c && typeof c.message === 'string' && /master|main/i.test(c.message) && /merge/i.test(c.message))
            return true;
        return false;
    });
};
/* helper */
function normalizeEmail(email) {
    return email ? email.trim().toLowerCase().replace(/\+[^@]*/, '') : '';
}
function jiraUrl(key) {
    return `https://${jiraConfig.value.domain}/browse/${key}`;
}
function issueTitle(issue) {
    return issue.fields?.summary || issue.summary || '';
}
function issueStatus(issue) {
    return issue.fields?.status?.name || issue.status || '未开始';
}
function issueAssignee(issue) {
    return issue.fields?.assignee?.displayName || issue.fields?.assignee?.name || issue.fields?.assignee || t('unassigned');
}
function isDoneStatus(status) {
    if (!status)
        return false;
    return /done|完成|已完成|已关闭|closed|已解决|resolved|merged|qa|测试|release|上线|deployed|prod|发布|3\.5/i.test(status);
}
/* users derived from commits */
const allUsers = computed(() => {
    const merged = new Map();
    const nameSet = new Set(); // 用于检测重复的显示名称
    props.commits?.forEach(c => {
        if (c.author?.email) {
            const raw = c.author.email.trim();
            const norm = normalizeEmail(raw);
            const name = (c.author.name || raw).trim();
            console.log(`[TechnicalReportPreview] 处理 commit author - raw email: "${raw}", normalized: "${norm}", name: "${name}"`);
            if (!merged.has(norm)) {
                merged.set(norm, { email: raw, name, commitCount: 1 });
                nameSet.add(name.toLowerCase());
            }
            else {
                // 优先选择更长、更完整的名字，并累计 commit 数
                const existing = merged.get(norm);
                existing.commitCount++;
                const oldNameLower = existing.name.toLowerCase();
                const newNameLower = name.toLowerCase();
                if (name.length > existing.name.length ||
                    (name.includes(' ') && !existing.name.includes(' ')) ||
                    (name !== name.toLowerCase() && existing.name === existing.name.toLowerCase())) {
                    nameSet.delete(oldNameLower);
                    existing.name = name;
                    nameSet.add(newNameLower);
                }
                // 更新 email 为更完整的版本（优先有 @ 符号的）
                if (raw.includes('@') && !existing.email.includes('@')) {
                    existing.email = raw;
                }
            }
        }
    });
    if (currentUserEmail.value) {
        const myNorm = normalizeEmail(currentUserEmail.value);
        console.log(`[TechnicalReportPreview] 添加当前用户 - raw: "${currentUserEmail.value}", normalized: "${myNorm}"`);
        // 只有当 normalized email 包含 @ 符号时才添加（说明是有效的 email）
        // 并且只在不存在时添加（不覆盖已有的 commit 数据）
        if (myNorm.includes('@') && !merged.has(myNorm)) {
            // try to find name from commits
            let myName = currentUserEmail.value;
            for (const c of props.commits || []) {
                if (c.author?.email && normalizeEmail(c.author.email) === myNorm && c.author.name) {
                    myName = c.author.name;
                    break;
                }
            }
            merged.set(myNorm, { email: myNorm, name: myName, commitCount: 0 });
            nameSet.add(myName.toLowerCase());
        }
    }
    // 二次去重：如果有相同的显示名称但不同的 email，保留 commit 数更多的
    const result = Array.from(merged.values());
    console.log('[TechnicalReportPreview] 初始用户列表 (带 commit 数):', result);
    const nameCount = new Map();
    result.forEach(user => {
        const lower = user.name.toLowerCase();
        nameCount.set(lower, (nameCount.get(lower) || 0) + 1);
    });
    console.log('[TechnicalReportPreview] 名称计数:', Array.from(nameCount.entries()));
    // 如果有重复的名称，添加 email 前缀区分
    const seenNames = new Map();
    const finalResult = result.map(user => {
        const lower = user.name.toLowerCase();
        if (nameCount.get(lower) > 1) {
            const count = (seenNames.get(lower) || 0) + 1;
            seenNames.set(lower, count);
            console.log(`[TechnicalReportPreview] 检测到重复名称: ${user.name} (commits: ${user.commitCount}), 添加后缀`);
            return {
                email: user.email,
                name: `${user.name} (${user.email.split('@')[0]})`
            };
        }
        return {
            email: user.email,
            name: user.name
        };
    });
    console.log('[TechnicalReportPreview] 最终用户列表:', finalResult);
    return finalResult;
});
/* tabs */
const tabs = computed(() => {
    console.log('[TechnicalReportPreview] 生成 tabs, currentUserEmail:', currentUserEmail.value);
    console.log('[TechnicalReportPreview] allUsers:', allUsers.value);
    // 始终显示 All Users + 所有用户的个人 tab（不区分当前用户）
    const generatedTabs = [
        { key: 'all', label: t('allUsers') },
        ...allUsers.value.map(u => ({ key: normalizeEmail(u.email), label: u.name }))
    ];
    console.log('[TechnicalReportPreview] 最终 tabs:', generatedTabs);
    return generatedTabs;
});
const selectedTab = ref('all');
/* current user label for header */
const currentUserLabel = computed(() => {
    // 直接根据 selectedTab 查找用户名
    if (selectedTab.value === 'all')
        return t('allUsers');
    return findUserName(selectedTab.value);
});
/* time range formatting (short) */
function formatDateShort(d) {
    if (!d)
        return '';
    try {
        const date = d instanceof Date ? d : new Date(d);
        return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); // e.g. Mon Sep 15
    }
    catch {
        return String(d);
    }
}
const formattedTimeRange = computed(() => {
    if (props.timeRange?.startDate && props.timeRange?.endDate) {
        return `(${formatDateShort(props.timeRange.startDate)} ${t('toSeparator')} ${formatDateShort(props.timeRange.endDate)})`;
    }
    return '';
});
/* --------- ALL summary partition ---------- */
const allDone = computed(() => {
    return (props.jiraIssues || []).filter(i => isDoneStatus(issueStatus(i)));
});
const allDoing = computed(() => {
    return (props.jiraIssues || []).filter(i => !isDoneStatus(issueStatus(i)));
});
/* --------- per-user report helpers (based on commits -> relatedIssues) ---------- */
function getUserRelatedIssues(normUserEmail) {
    const userCommits = (props.commits || []).filter(c => c.author?.email && normalizeEmail(c.author.email) === normUserEmail);
    const relatedKeys = new Set();
    userCommits.forEach(c => {
        if (Array.isArray(c.relatedIssues)) {
            c.relatedIssues.forEach(ri => ri && ri.key && relatedKeys.add(ri.key));
        }
    });
    const issues = (props.jiraIssues || []).filter(i => relatedKeys.has(i.key));
    const done = issues.filter(i => isDoneStatus(issueStatus(i)));
    const doing = issues.filter(i => !isDoneStatus(issueStatus(i)));
    return { done, doing };
}
/* computed lists for current selections */
const userDone = computed(() => {
    if (selectedTab.value === 'all')
        return [];
    return getUserRelatedIssues(selectedTab.value).done;
});
const userDoing = computed(() => {
    if (selectedTab.value === 'all')
        return [];
    return getUserRelatedIssues(selectedTab.value).doing;
});
/* find user display name */
function findUserName(emailOrKey) {
    const norm = normalizeEmail(emailOrKey);
    return allUsers.value.find(u => normalizeEmail(u.email) === norm)?.name || emailOrKey;
}
/* ---------- copy logic & toast ---------- */
const showToast = ref(false);
const toastMessage = ref('');
function showCenteredToast(text, ms = 1800) {
    toastMessage.value = text;
    showToast.value = true;
    setTimeout(() => {
        showToast.value = false;
        toastMessage.value = '';
    }, ms);
}
/* build plain text for current view and copy */
function buildPlainTextForCurrentView() {
    let txt = '';
    if (selectedTab.value === 'all') {
        txt += t('allUsers') + ' ' + formattedTimeRange.value + '\n\n';
        if (allDone.value.length) {
            txt += t('completedTasks') + '\n';
            allDone.value.forEach(i => {
                txt += i.key + ' — ' + issueTitle(i) + ' (' + t('assigneeLabel') + ' ' + issueAssignee(i) + ', ' + t('statusLabel') + ' ' + issueStatus(i) + ')\n';
            });
            txt += '\n';
        }
        if (allDoing.value.length) {
            txt += t('inProgressTasks') + '\n';
            allDoing.value.forEach(i => {
                txt += i.key + ' — ' + issueTitle(i) + ' (' + t('assigneeLabel') + ' ' + issueAssignee(i) + ', ' + t('statusLabel') + ' ' + issueStatus(i) + ')\n';
            });
            txt += '\n';
        }
    }
    else {
        const userLabel = findUserName(selectedTab.value);
        txt += userLabel + ' ' + formattedTimeRange.value + '\n\n';
        const { done, doing } = getUserRelatedIssues(selectedTab.value);
        if (done.length) {
            txt += t('completedTasks') + '\n';
            done.forEach(i => (txt += i.key + ' — ' + issueTitle(i) + ' (' + t('statusLabel') + ' ' + issueStatus(i) + ')\n'));
            txt += '\n';
        }
        if (doing.length) {
            txt += t('inProgressTasks') + '\n';
            doing.forEach(i => (txt += i.key + ' — ' + issueTitle(i) + ' (' + t('statusLabel') + ' ' + issueStatus(i) + ')\n'));
            txt += '\n';
        }
        if (!done.length && !doing.length) {
            txt += t('noJiraTasksThisWeek') + '\n';
        }
    }
    return txt.trim();
}
function copyCurrentReport() {
    const txt = buildPlainTextForCurrentView();
    navigator.clipboard.writeText(txt).then(() => {
        showCenteredToast(t('copiedToClipboard'));
    }).catch(err => {
        console.error(t('copyFailed'), err);
        showCenteredToast(t('copyFailed'));
    });
}
/* refresh handler */
function handleRefresh() {
    console.log('[TechnicalReportPreview] 刷新按钮被点击');
    // 触发 emit 事件让父组件处理刷新
    emit('refresh');
    // 如果有 onRefresh prop，也调用它（向后兼容）
    if (props.onRefresh) {
        props.onRefresh();
    }
    else {
        // 如果没有传 onRefresh，尝试触发浏览器事件通知父组件
        console.warn('[TechnicalReportPreview] 没有提供 onRefresh 回调，请在父组件中监听 @refresh 事件');
    }
}
debugger; /* PartiallyEnd: #3632/scriptSetup.vue */
const __VLS_withDefaultsArg = (function (t) { return t; })({
    isRefreshing: false
});
const __VLS_ctx = {};
let __VLS_elements;
let __VLS_components;
let __VLS_directives;
// CSS variable injection 
// CSS variable injection end 
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "font-sans text-gray-900 bg-white rounded-xl border border-blue-100" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "px-8 py-5 border-b border-blue-100 flex items-center justify-between" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "flex items-center" },
});
__VLS_asFunctionalElement(__VLS_elements.h3, __VLS_elements.h3)({
    ...{ class: "text-xl font-bold text-gray-900 flex items-center gap-1 tracking-tight" },
});
(__VLS_ctx.$t('trackerView'));
// @ts-ignore
[$t,];
__VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
    ...{ onClick: (__VLS_ctx.copyCurrentReport) },
    ...{ class: "ml-4 px-3 py-1.5 text-sm rounded-lg transition-colors font-medium bg-blue-600 text-white hover:bg-blue-700 focus:ring-2 focus:ring-blue-200 focus:outline-none shadow-none" },
});
// @ts-ignore
[copyCurrentReport,];
(__VLS_ctx.$t('copyCurrentView'));
// @ts-ignore
[$t,];
__VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
    ...{ onClick: (__VLS_ctx.handleRefresh) },
    ...{ class: "text-sm text-blue-600 hover:text-blue-800 flex items-center gap-1" },
    type: "button",
});
// @ts-ignore
[handleRefresh,];
if (__VLS_ctx.isRefreshing) {
    // @ts-ignore
    [isRefreshing,];
    __VLS_asFunctionalElement(__VLS_elements.svg, __VLS_elements.svg)({
        ...{ class: "animate-spin h-4 w-4" },
        fill: "none",
        viewBox: "0 0 24 24",
    });
    __VLS_asFunctionalElement(__VLS_elements.circle)({
        ...{ class: "opacity-25" },
        cx: "12",
        cy: "12",
        r: "10",
        stroke: "currentColor",
        'stroke-width': "4",
    });
    __VLS_asFunctionalElement(__VLS_elements.path)({
        ...{ class: "opacity-75" },
        fill: "currentColor",
        d: "M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z",
    });
}
else {
    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
}
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "px-8 py-6" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "mb-6 flex flex-wrap gap-2 items-center border-b border-blue-100 pb-2" },
});
for (const [tab] of __VLS_getVForSourceType((__VLS_ctx.tabs))) {
    // @ts-ignore
    [tabs,];
    __VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
        ...{ onClick: (...[$event]) => {
                __VLS_ctx.selectedTab = tab.key;
                // @ts-ignore
                [selectedTab,];
            } },
        key: (tab.key),
        ...{ class: ([
                'px-4 py-1.5 text-sm font-medium transition-colors duration-150 border-none rounded-t-lg',
                __VLS_ctx.selectedTab === tab.key
                    ? 'text-blue-700 bg-white border-b-2 border-b-blue-600 shadow-none'
                    : 'text-gray-500 bg-white hover:text-blue-600'
            ]) },
        ...{ style: {} },
    });
    // @ts-ignore
    [selectedTab,];
    (__VLS_ctx.$t(tab.label));
    // @ts-ignore
    [$t,];
}
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    id: "trackerBox",
    ...{ class: "relative rounded-xl bg-white p-7" },
});
if (__VLS_ctx.selectedTab === 'all') {
    // @ts-ignore
    [selectedTab,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({});
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "flex items-start justify-between mb-6" },
    });
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "text-lg font-bold text-gray-900 tracking-tight" },
    });
    (__VLS_ctx.$t('allTrackingView'));
    (__VLS_ctx.formattedTimeRange);
    // @ts-ignore
    [$t, formattedTimeRange,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "space-y-8" },
    });
    if (__VLS_ctx.allDone.length) {
        // @ts-ignore
        [allDone,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({});
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-base font-semibold mb-3 text-gray-900" },
        });
        (__VLS_ctx.$t('completedItems'));
        // @ts-ignore
        [$t,];
        __VLS_asFunctionalElement(__VLS_elements.ul, __VLS_elements.ul)({});
        for (const [issue] of __VLS_getVForSourceType((__VLS_ctx.allDone))) {
            // @ts-ignore
            [allDone,];
            __VLS_asFunctionalElement(__VLS_elements.li, __VLS_elements.li)({
                key: (issue.key),
                ...{ class: "py-4 border-b border-gray-100 last:border-b-0" },
            });
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ class: "text-base font-medium text-gray-900 flex items-center gap-2" },
            });
            __VLS_asFunctionalElement(__VLS_elements.a, __VLS_elements.a)({
                href: (__VLS_ctx.jiraUrl(issue.key)),
                target: "_blank",
                ...{ class: "text-blue-600 underline font-mono" },
            });
            // @ts-ignore
            [jiraUrl,];
            (issue.key);
            __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
                ...{ class: "ml-2" },
            });
            (__VLS_ctx.issueTitle(issue));
            // @ts-ignore
            [issueTitle,];
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ class: "text-sm text-gray-500 mt-2" },
            });
            (__VLS_ctx.$t('assigneeLabel'));
            (__VLS_ctx.issueAssignee(issue));
            (__VLS_ctx.$t('statusLabel'));
            (__VLS_ctx.issueStatus(issue));
            // @ts-ignore
            [$t, $t, issueAssignee, issueStatus,];
            if (__VLS_ctx.showMergedToMaster(issue)) {
                // @ts-ignore
                [showMergedToMaster,];
                __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                    ...{ class: "text-xs text-blue-500 mt-1" },
                });
                (__VLS_ctx.$t('mergedToMaster'));
                // @ts-ignore
                [$t,];
            }
            else {
                __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                    ...{ class: "text-xs text-gray-400 mt-1" },
                });
                (__VLS_ctx.$t('notMergedToMaster'));
                // @ts-ignore
                [$t,];
            }
        }
    }
    if (__VLS_ctx.allDoing.length) {
        // @ts-ignore
        [allDoing,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({});
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-base font-semibold mb-3 text-gray-900" },
        });
        (__VLS_ctx.$t('inProgressTasks'));
        // @ts-ignore
        [$t,];
        __VLS_asFunctionalElement(__VLS_elements.ul, __VLS_elements.ul)({});
        for (const [issue] of __VLS_getVForSourceType((__VLS_ctx.allDoing))) {
            // @ts-ignore
            [allDoing,];
            __VLS_asFunctionalElement(__VLS_elements.li, __VLS_elements.li)({
                key: (issue.key),
                ...{ class: "py-4 border-b border-gray-100 last:border-b-0" },
            });
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ class: "text-base font-medium text-gray-900 flex items-center gap-2" },
            });
            __VLS_asFunctionalElement(__VLS_elements.a, __VLS_elements.a)({
                href: (__VLS_ctx.jiraUrl(issue.key)),
                target: "_blank",
                ...{ class: "text-blue-600 underline font-mono" },
            });
            // @ts-ignore
            [jiraUrl,];
            (issue.key);
            __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
                ...{ class: "ml-2" },
            });
            (__VLS_ctx.issueTitle(issue));
            // @ts-ignore
            [issueTitle,];
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ class: "text-sm text-gray-500 mt-2" },
            });
            (__VLS_ctx.$t('assigneeLabel'));
            (__VLS_ctx.issueAssignee(issue));
            (__VLS_ctx.$t('statusLabel'));
            (__VLS_ctx.issueStatus(issue));
            // @ts-ignore
            [$t, $t, issueAssignee, issueStatus,];
        }
    }
    if (!__VLS_ctx.allDone.length && !__VLS_ctx.allDoing.length) {
        // @ts-ignore
        [allDone, allDoing,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({});
        __VLS_asFunctionalElement(__VLS_elements.p, __VLS_elements.p)({
            ...{ class: "text-sm text-gray-400" },
        });
        (__VLS_ctx.$t('noTrackingTasks'));
        // @ts-ignore
        [$t,];
    }
}
else {
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({});
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "flex items-start justify-between mb-6" },
    });
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "text-lg font-bold text-gray-900 tracking-tight" },
    });
    (__VLS_ctx.currentUserLabel);
    (__VLS_ctx.formattedTimeRange);
    // @ts-ignore
    [formattedTimeRange, currentUserLabel,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "space-y-8" },
    });
    if (__VLS_ctx.userDone.length) {
        // @ts-ignore
        [userDone,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({});
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-base font-semibold mb-3 text-gray-900" },
        });
        (__VLS_ctx.$t('completedTasks'));
        // @ts-ignore
        [$t,];
        __VLS_asFunctionalElement(__VLS_elements.ul, __VLS_elements.ul)({});
        for (const [issue] of __VLS_getVForSourceType((__VLS_ctx.userDone))) {
            // @ts-ignore
            [userDone,];
            __VLS_asFunctionalElement(__VLS_elements.li, __VLS_elements.li)({
                key: (issue.key),
                ...{ class: "py-4 border-b border-gray-100 last:border-b-0" },
            });
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ class: "text-base font-medium text-gray-900 flex items-center gap-2" },
            });
            __VLS_asFunctionalElement(__VLS_elements.a, __VLS_elements.a)({
                href: (__VLS_ctx.jiraUrl(issue.key)),
                target: "_blank",
                ...{ class: "text-blue-600 underline font-mono" },
            });
            // @ts-ignore
            [jiraUrl,];
            (issue.key);
            __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
                ...{ class: "ml-2" },
            });
            (__VLS_ctx.issueTitle(issue));
            // @ts-ignore
            [issueTitle,];
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ class: "text-sm text-gray-500 mt-2" },
            });
            (__VLS_ctx.$t('assigneeLabel'));
            (__VLS_ctx.issueAssignee(issue));
            (__VLS_ctx.$t('statusLabel'));
            (__VLS_ctx.issueStatus(issue));
            // @ts-ignore
            [$t, $t, issueAssignee, issueStatus,];
            if (__VLS_ctx.showMergedToMaster(issue)) {
                // @ts-ignore
                [showMergedToMaster,];
                __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                    ...{ class: "text-xs text-blue-500 mt-1" },
                });
                (__VLS_ctx.$t('mergedToMaster'));
                // @ts-ignore
                [$t,];
            }
            else {
                __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                    ...{ class: "text-xs text-gray-400 mt-1" },
                });
                (__VLS_ctx.$t('notMergedToMaster'));
                // @ts-ignore
                [$t,];
            }
        }
    }
    if (__VLS_ctx.userDoing.length) {
        // @ts-ignore
        [userDoing,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({});
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-base font-semibold mb-3 text-gray-900" },
        });
        (__VLS_ctx.$t('inProgressTasks'));
        // @ts-ignore
        [$t,];
        __VLS_asFunctionalElement(__VLS_elements.ul, __VLS_elements.ul)({});
        for (const [issue] of __VLS_getVForSourceType((__VLS_ctx.userDoing))) {
            // @ts-ignore
            [userDoing,];
            __VLS_asFunctionalElement(__VLS_elements.li, __VLS_elements.li)({
                key: (issue.key),
                ...{ class: "py-4 border-b border-gray-100 last:border-b-0" },
            });
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ class: "text-base font-medium text-gray-900 flex items-center gap-2" },
            });
            __VLS_asFunctionalElement(__VLS_elements.a, __VLS_elements.a)({
                href: (__VLS_ctx.jiraUrl(issue.key)),
                target: "_blank",
                ...{ class: "text-blue-600 underline font-mono" },
            });
            // @ts-ignore
            [jiraUrl,];
            (issue.key);
            __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
                ...{ class: "ml-2" },
            });
            (__VLS_ctx.issueTitle(issue));
            // @ts-ignore
            [issueTitle,];
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ class: "text-sm text-gray-500 mt-2" },
            });
            (__VLS_ctx.$t('assigneeLabel'));
            (__VLS_ctx.issueAssignee(issue));
            (__VLS_ctx.$t('statusLabel'));
            (__VLS_ctx.issueStatus(issue));
            // @ts-ignore
            [$t, $t, issueAssignee, issueStatus,];
            if (__VLS_ctx.showMergedToMaster(issue)) {
                // @ts-ignore
                [showMergedToMaster,];
                __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                    ...{ class: "text-xs text-blue-500 mt-1" },
                });
                (__VLS_ctx.$t('mergedToMaster'));
                // @ts-ignore
                [$t,];
            }
            else {
                __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                    ...{ class: "text-xs text-gray-400 mt-1" },
                });
                (__VLS_ctx.$t('notMergedToMaster'));
                // @ts-ignore
                [$t,];
            }
        }
    }
    if (!__VLS_ctx.userDone.length && !__VLS_ctx.userDoing.length) {
        // @ts-ignore
        [userDone, userDoing,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({});
        __VLS_asFunctionalElement(__VLS_elements.p, __VLS_elements.p)({
            ...{ class: "text-sm text-gray-400" },
        });
        (__VLS_ctx.$t('noJiraTasksThisWeek'));
        // @ts-ignore
        [$t,];
    }
}
const __VLS_0 = {}.transition;
/** @type {[typeof __VLS_components.Transition, typeof __VLS_components.transition, typeof __VLS_components.Transition, typeof __VLS_components.transition, ]} */ ;
// @ts-ignore
Transition;
// @ts-ignore
const __VLS_1 = __VLS_asFunctionalComponent(__VLS_0, new __VLS_0({
    name: "fade",
}));
const __VLS_2 = __VLS_1({
    name: "fade",
}, ...__VLS_functionalComponentArgsRest(__VLS_1));
const { default: __VLS_4 } = __VLS_3.slots;
if (__VLS_ctx.showToast) {
    // @ts-ignore
    [showToast,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "\u0066\u0069\u0078\u0065\u0064\u0020\u0074\u006f\u0070\u002d\u0031\u002f\u0032\u0020\u006c\u0065\u0066\u0074\u002d\u0031\u002f\u0032\u0020\u0074\u0072\u0061\u006e\u0073\u0066\u006f\u0072\u006d\u0020\u002d\u0074\u0072\u0061\u006e\u0073\u006c\u0061\u0074\u0065\u002d\u0078\u002d\u0031\u002f\u0032\u0020\u002d\u0074\u0072\u0061\u006e\u0073\u006c\u0061\u0074\u0065\u002d\u0079\u002d\u0031\u002f\u0032\u0020\u000a\u0020\u0020\u0020\u0020\u0020\u0020\u0020\u0020\u0020\u0020\u0020\u0020\u0020\u0020\u0020\u0062\u0067\u002d\u0062\u006c\u0075\u0065\u002d\u0036\u0030\u0030\u0020\u0074\u0065\u0078\u0074\u002d\u0077\u0068\u0069\u0074\u0065\u0020\u0074\u0065\u0078\u0074\u002d\u0073\u006d\u0020\u0070\u0078\u002d\u0036\u0020\u0070\u0079\u002d\u0032\u002e\u0035\u0020\u0072\u006f\u0075\u006e\u0064\u0065\u0064\u002d\u006c\u0067\u0020\u0073\u0068\u0061\u0064\u006f\u0077\u002d\u006c\u0067\u0020\u007a\u002d\u0035\u0030\u0020\u0066\u006f\u006e\u0074\u002d\u006d\u0065\u0064\u0069\u0075\u006d" },
        ...{ style: {} },
    });
    (__VLS_ctx.toastMessage);
    // @ts-ignore
    [toastMessage,];
}
var __VLS_3;
/** @type {__VLS_StyleScopedClasses['font-sans']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-white']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-xl']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-blue-100']} */ ;
/** @type {__VLS_StyleScopedClasses['px-8']} */ ;
/** @type {__VLS_StyleScopedClasses['py-5']} */ ;
/** @type {__VLS_StyleScopedClasses['border-b']} */ ;
/** @type {__VLS_StyleScopedClasses['border-blue-100']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['justify-between']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xl']} */ ;
/** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-1']} */ ;
/** @type {__VLS_StyleScopedClasses['tracking-tight']} */ ;
/** @type {__VLS_StyleScopedClasses['ml-4']} */ ;
/** @type {__VLS_StyleScopedClasses['px-3']} */ ;
/** @type {__VLS_StyleScopedClasses['py-1.5']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-colors']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['text-white']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:bg-blue-700']} */ ;
/** @type {__VLS_StyleScopedClasses['focus:ring-2']} */ ;
/** @type {__VLS_StyleScopedClasses['focus:ring-blue-200']} */ ;
/** @type {__VLS_StyleScopedClasses['focus:outline-none']} */ ;
/** @type {__VLS_StyleScopedClasses['shadow-none']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:text-blue-800']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-1']} */ ;
/** @type {__VLS_StyleScopedClasses['animate-spin']} */ ;
/** @type {__VLS_StyleScopedClasses['h-4']} */ ;
/** @type {__VLS_StyleScopedClasses['w-4']} */ ;
/** @type {__VLS_StyleScopedClasses['opacity-25']} */ ;
/** @type {__VLS_StyleScopedClasses['opacity-75']} */ ;
/** @type {__VLS_StyleScopedClasses['px-8']} */ ;
/** @type {__VLS_StyleScopedClasses['py-6']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-6']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['flex-wrap']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['border-b']} */ ;
/** @type {__VLS_StyleScopedClasses['border-blue-100']} */ ;
/** @type {__VLS_StyleScopedClasses['pb-2']} */ ;
/** @type {__VLS_StyleScopedClasses['px-4']} */ ;
/** @type {__VLS_StyleScopedClasses['py-1.5']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-colors']} */ ;
/** @type {__VLS_StyleScopedClasses['duration-150']} */ ;
/** @type {__VLS_StyleScopedClasses['border-none']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-t-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['relative']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-xl']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-white']} */ ;
/** @type {__VLS_StyleScopedClasses['p-7']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-start']} */ ;
/** @type {__VLS_StyleScopedClasses['justify-between']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-6']} */ ;
/** @type {__VLS_StyleScopedClasses['text-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['tracking-tight']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-8']} */ ;
/** @type {__VLS_StyleScopedClasses['text-base']} */ ;
/** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-3']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['py-4']} */ ;
/** @type {__VLS_StyleScopedClasses['border-b']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-100']} */ ;
/** @type {__VLS_StyleScopedClasses['last:border-b-0']} */ ;
/** @type {__VLS_StyleScopedClasses['text-base']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['underline']} */ ;
/** @type {__VLS_StyleScopedClasses['font-mono']} */ ;
/** @type {__VLS_StyleScopedClasses['ml-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-500']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-400']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-base']} */ ;
/** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-3']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['py-4']} */ ;
/** @type {__VLS_StyleScopedClasses['border-b']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-100']} */ ;
/** @type {__VLS_StyleScopedClasses['last:border-b-0']} */ ;
/** @type {__VLS_StyleScopedClasses['text-base']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['underline']} */ ;
/** @type {__VLS_StyleScopedClasses['font-mono']} */ ;
/** @type {__VLS_StyleScopedClasses['ml-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-400']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-start']} */ ;
/** @type {__VLS_StyleScopedClasses['justify-between']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-6']} */ ;
/** @type {__VLS_StyleScopedClasses['text-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['tracking-tight']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-8']} */ ;
/** @type {__VLS_StyleScopedClasses['text-base']} */ ;
/** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-3']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['py-4']} */ ;
/** @type {__VLS_StyleScopedClasses['border-b']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-100']} */ ;
/** @type {__VLS_StyleScopedClasses['last:border-b-0']} */ ;
/** @type {__VLS_StyleScopedClasses['text-base']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['underline']} */ ;
/** @type {__VLS_StyleScopedClasses['font-mono']} */ ;
/** @type {__VLS_StyleScopedClasses['ml-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-500']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-400']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-base']} */ ;
/** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-3']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['py-4']} */ ;
/** @type {__VLS_StyleScopedClasses['border-b']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-100']} */ ;
/** @type {__VLS_StyleScopedClasses['last:border-b-0']} */ ;
/** @type {__VLS_StyleScopedClasses['text-base']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['underline']} */ ;
/** @type {__VLS_StyleScopedClasses['font-mono']} */ ;
/** @type {__VLS_StyleScopedClasses['ml-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-500']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-400']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-400']} */ ;
/** @type {__VLS_StyleScopedClasses['fixed']} */ ;
/** @type {__VLS_StyleScopedClasses['top-1/2']} */ ;
/** @type {__VLS_StyleScopedClasses['left-1/2']} */ ;
/** @type {__VLS_StyleScopedClasses['transform']} */ ;
/** @type {__VLS_StyleScopedClasses['-translate-x-1/2']} */ ;
/** @type {__VLS_StyleScopedClasses['-translate-y-1/2']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['text-white']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['px-6']} */ ;
/** @type {__VLS_StyleScopedClasses['py-2.5']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['shadow-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['z-50']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
var __VLS_dollars;
const __VLS_self = (await import('vue')).defineComponent({
    setup: () => ({
        showMergedToMaster: showMergedToMaster,
        jiraUrl: jiraUrl,
        issueTitle: issueTitle,
        issueStatus: issueStatus,
        issueAssignee: issueAssignee,
        tabs: tabs,
        selectedTab: selectedTab,
        currentUserLabel: currentUserLabel,
        formattedTimeRange: formattedTimeRange,
        allDone: allDone,
        allDoing: allDoing,
        userDone: userDone,
        userDoing: userDoing,
        showToast: showToast,
        toastMessage: toastMessage,
        copyCurrentReport: copyCurrentReport,
        handleRefresh: handleRefresh,
    }),
    __typeEmits: {},
    __typeProps: {},
    props: {},
});
export default (await import('vue')).defineComponent({
    __typeEmits: {},
    __typeProps: {},
    props: {},
});
; /* PartiallyEnd: #4569/main.vue */
//# sourceMappingURL=TechnicalReportPreview.vue.js.map