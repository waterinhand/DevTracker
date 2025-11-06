import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
const { t, locale } = useI18n();
const props = defineProps();
const title = computed(() => t('weeklyReleaseReport'));
const date = computed(() => {
    if (!props.timeRange)
        return '';
    const d = props.timeRange.endDate || new Date();
    return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
});
// 归一化 email（忽略大小写和 + 后缀）
function normalizeEmail(email) {
    return email ? email.trim().toLowerCase().replace(/\+[^@]*/, '') : '';
}
// 状态分组
const statusGroups = [
    {
        key: 'ready',
        label: computed(() => {
            if (!props.timeRange)
                return t('readyForRelease');
            const d = props.timeRange.endDate || new Date();
            const month = d.getMonth() + 1;
            const day = d.getDate();
            // 根据语言环境拼接字符串
            if (locale.value === 'zh') {
                return `准备 ${month}/${day} 发布`;
            }
            else {
                return `Ready for ${month}/${day} release`;
            }
        }),
        match: (issue) => /ready|integrated|done|closed/i.test(issue.status)
    },
    { key: 'ongoing', label: computed(() => t('ongoing')), match: (issue) => /in progress|doing|ongoing|finalized|analysis/i.test(issue.status) },
    { key: 'upcoming', label: computed(() => t('upcoming')), match: (issue) => /upcoming|not started|pending|tbd|spike/i.test(issue.status) },
];
// 所有用户（通过 email 归一化去重）
const allUsers = computed(() => {
    const merged = new Map();
    const nameSet = new Set(); // 用于检测重复的显示名称
    props.commits?.forEach(c => {
        if (c.author?.email) {
            const raw = c.author.email.trim();
            const norm = normalizeEmail(raw);
            const name = (c.author.name || raw).trim();
            if (!merged.has(norm)) {
                merged.set(norm, { email: raw, name });
                nameSet.add(name.toLowerCase());
            }
            else {
                // 如果新名字更长、更完整（包含空格或混合大小写），则更新
                const existing = merged.get(norm);
                const oldNameLower = existing.name.toLowerCase();
                const newNameLower = name.toLowerCase();
                if (name.length > existing.name.length ||
                    (name.includes(' ') && !existing.name.includes(' ')) ||
                    (name !== name.toLowerCase() && existing.name === existing.name.toLowerCase())) {
                    nameSet.delete(oldNameLower);
                    existing.name = name;
                    nameSet.add(newNameLower);
                }
            }
        }
    });
    // 二次去重：如果有相同的显示名称但不同的 email，添加后缀区分
    const result = Array.from(merged.values());
    const nameCount = new Map();
    result.forEach(user => {
        const lower = user.name.toLowerCase();
        nameCount.set(lower, (nameCount.get(lower) || 0) + 1);
    });
    // 如果有重复的名称，添加 email 前缀区分
    const seenNames = new Map();
    return result.map(user => {
        const lower = user.name.toLowerCase();
        if (nameCount.get(lower) > 1) {
            const count = (seenNames.get(lower) || 0) + 1;
            seenNames.set(lower, count);
            return {
                ...user,
                name: `${user.name} (${user.email.split('@')[0]})`
            };
        }
        return user;
    });
});
// tabs
const tabs = computed(() => {
    return [
        { key: 'all', label: t('allMembers') },
        ...allUsers.value.map(u => ({ key: normalizeEmail(u.email), label: u.name }))
    ];
});
const selectedTab = ref('all');
// 查找用户名
const findUserName = (normEmail) => {
    const user = allUsers.value.find(u => normalizeEmail(u.email) === normEmail);
    return user?.name || normEmail;
};
// 全部成员汇总（按状态分组）
const allStatusGroups = computed(() => {
    const groups = statusGroups.map(sg => ({ key: sg.key, label: sg.label, issues: [] }));
    const issueKeySet = new Set();
    // 收集所有 commit 关联的 issue
    props.commits?.forEach(c => {
        if (c.relatedIssues && Array.isArray(c.relatedIssues)) {
            c.relatedIssues.forEach((issue) => {
                if (issue.key)
                    issueKeySet.add(issue.key);
            });
        }
    });
    // 找到这些 issue 的详细信息
    const allIssues = Array.from(issueKeySet).map(key => props.jiraIssues.find((i) => i.key === key)).filter(Boolean);
    // 按状态分组
    allIssues.forEach((issue) => {
        for (const sg of statusGroups) {
            if (sg.match(issue)) {
                const g = groups.find(g => g.key === sg.key);
                if (g)
                    g.issues.push(issue);
                return;
            }
        }
    });
    return groups;
});
// 当前用户的状态分组
const currentUserStatusGroups = computed(() => {
    if (selectedTab.value === 'all')
        return [];
    const groups = statusGroups.map(sg => ({ key: sg.key, label: sg.label, issues: [] }));
    const issueKeySet = new Set();
    // 收集该用户所有 commit 关联的 issue
    props.commits?.forEach(c => {
        if (c.author?.email && normalizeEmail(c.author.email) === selectedTab.value && c.relatedIssues && Array.isArray(c.relatedIssues)) {
            c.relatedIssues.forEach((issue) => {
                if (issue.key)
                    issueKeySet.add(issue.key);
            });
        }
    });
    // 找到这些 issue 的详细信息
    const userIssues = Array.from(issueKeySet).map(key => props.jiraIssues.find((i) => i.key === key)).filter(Boolean);
    // 按状态分组
    userIssues.forEach((issue) => {
        for (const sg of statusGroups) {
            if (sg.match(issue)) {
                const g = groups.find(g => g.key === sg.key);
                if (g)
                    g.issues.push(issue);
                return;
            }
        }
    });
    return groups;
});
// 获取某个 issue 的所有参与人员
const getIssueContributors = (issue) => {
    const contributors = new Set();
    props.commits?.forEach(c => {
        if (c.relatedIssues && Array.isArray(c.relatedIssues)) {
            const hasThisIssue = c.relatedIssues.some((i) => i.key === issue.key);
            if (hasThisIssue && c.author?.name) {
                contributors.add(c.author.name);
            }
        }
    });
    return Array.from(contributors);
};
// 全员工作总结
const allWorkSummary = computed(() => {
    const readyCount = allStatusGroups.value.find(g => g.key === 'ready')?.issues.length || 0;
    const ongoingCount = allStatusGroups.value.find(g => g.key === 'ongoing')?.issues.length || 0;
    const upcomingCount = allStatusGroups.value.find(g => g.key === 'upcoming')?.issues.length || 0;
    const parts = [];
    if (readyCount > 0) {
        parts.push(locale.value === 'zh'
            ? `已完成 ${readyCount} 项任务，准备发布`
            : `Completed ${readyCount} task${readyCount > 1 ? 's' : ''}, ready for release`);
    }
    if (ongoingCount > 0) {
        parts.push(locale.value === 'zh'
            ? `${ongoingCount} 项任务进行中`
            : `${ongoingCount} task${ongoingCount > 1 ? 's' : ''} in progress`);
    }
    if (upcomingCount > 0) {
        parts.push(locale.value === 'zh'
            ? `${upcomingCount} 项任务即将开始`
            : `${upcomingCount} upcoming task${upcomingCount > 1 ? 's' : ''}`);
    }
    if (parts.length === 0) {
        return locale.value === 'zh' ? '本周暂无工作记录。' : 'No work recorded this week.';
    }
    const summary = parts.join(locale.value === 'zh' ? '；' : '; ');
    return locale.value === 'zh'
        ? `本周团队${summary}。`
        : `This week, the team ${summary}.`;
});
// 当前用户工作总结
const currentUserWorkSummary = computed(() => {
    const readyCount = currentUserStatusGroups.value.find(g => g.key === 'ready')?.issues.length || 0;
    const ongoingCount = currentUserStatusGroups.value.find(g => g.key === 'ongoing')?.issues.length || 0;
    const upcomingCount = currentUserStatusGroups.value.find(g => g.key === 'upcoming')?.issues.length || 0;
    const parts = [];
    if (readyCount > 0) {
        parts.push(locale.value === 'zh'
            ? `完成了 ${readyCount} 项任务`
            : `completed ${readyCount} task${readyCount > 1 ? 's' : ''}`);
    }
    if (ongoingCount > 0) {
        parts.push(locale.value === 'zh'
            ? `${ongoingCount} 项任务进行中`
            : `${ongoingCount} task${ongoingCount > 1 ? 's' : ''} in progress`);
    }
    if (upcomingCount > 0) {
        parts.push(locale.value === 'zh'
            ? `计划开始 ${upcomingCount} 项新任务`
            : `planning to start ${upcomingCount} new task${upcomingCount > 1 ? 's' : ''}`);
    }
    if (parts.length === 0) {
        return locale.value === 'zh' ? '本周暂无工作记录。' : 'No work recorded this week.';
    }
    const summary = parts.join(locale.value === 'zh' ? '，' : ', ');
    return locale.value === 'zh'
        ? `本周${summary}。`
        : `This week, ${summary}.`;
});
debugger; /* PartiallyEnd: #3632/scriptSetup.vue */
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
    ...{ class: "px-8 py-5 border-b border-blue-100 flex items-center" },
});
__VLS_asFunctionalElement(__VLS_elements.h3, __VLS_elements.h3)({
    ...{ class: "text-xl font-bold text-gray-900 flex items-center gap-1 tracking-tight" },
});
(__VLS_ctx.title);
// @ts-ignore
[title,];
if (__VLS_ctx.date) {
    // @ts-ignore
    [date,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "text-gray-500 ml-4" },
    });
    (__VLS_ctx.date);
    // @ts-ignore
    [date,];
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
    (tab.label);
}
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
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
    (__VLS_ctx.t('allMembersSummary'));
    // @ts-ignore
    [t,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "mb-8 p-5 bg-blue-50 rounded-lg border border-blue-100" },
    });
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "text-base font-semibold text-gray-900 mb-2" },
    });
    (__VLS_ctx.t('weekSummary'));
    // @ts-ignore
    [t,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "text-sm text-gray-700 leading-relaxed" },
    });
    (__VLS_ctx.allWorkSummary);
    // @ts-ignore
    [allWorkSummary,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "space-y-8" },
    });
    if (__VLS_ctx.allStatusGroups.find(g => g.key === 'ready')?.issues.length) {
        // @ts-ignore
        [allStatusGroups,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({});
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-lg font-bold mb-4 text-gray-900 flex items-center gap-2" },
        });
        __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
        __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
        (__VLS_ctx.locale === 'zh' ? '已完成' : 'Completed');
        // @ts-ignore
        [locale,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "space-y-4" },
        });
        for (const [issue, index] of __VLS_getVForSourceType((__VLS_ctx.allStatusGroups.find(g => g.key === 'ready')?.issues))) {
            // @ts-ignore
            [allStatusGroups,];
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                key: (issue.key),
                ...{ class: "pl-4 border-l-4 border-green-400" },
            });
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ class: "mb-3" },
            });
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ class: "text-base text-gray-900 leading-relaxed mb-2" },
            });
            __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
                ...{ class: "font-semibold" },
            });
            (index + 1);
            __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
                ...{ class: "ml-2" },
            });
            (issue.summary);
            __VLS_asFunctionalElement(__VLS_elements.a, __VLS_elements.a)({
                href: (`https://jira.com/browse/${issue.key}`),
                target: "_blank",
                ...{ class: "ml-2 text-xs text-blue-600 hover:underline font-mono" },
            });
            (issue.key);
            if (issue.description || issue.timeline || __VLS_ctx.getIssueContributors(issue).length) {
                // @ts-ignore
                [getIssueContributors,];
                __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                    ...{ class: "text-sm text-gray-600 leading-relaxed ml-6 space-y-2" },
                });
                if (issue.timeline) {
                    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                        ...{ class: "bg-white p-2 rounded border border-gray-200" },
                    });
                    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
                        ...{ class: "font-medium text-gray-700" },
                    });
                    (__VLS_ctx.t('timeline'));
                    // @ts-ignore
                    [t,];
                    (issue.timeline);
                }
                if (issue.description) {
                    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                        ...{ class: "whitespace-pre-line" },
                    });
                    (issue.description);
                }
                if (__VLS_ctx.getIssueContributors(issue).length) {
                    // @ts-ignore
                    [getIssueContributors,];
                    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                        ...{ class: "text-xs text-gray-500 flex items-center gap-1" },
                    });
                    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
                    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
                    (__VLS_ctx.t('contributors'));
                    // @ts-ignore
                    [t,];
                    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
                    (__VLS_ctx.getIssueContributors(issue).join(', '));
                    // @ts-ignore
                    [getIssueContributors,];
                }
            }
        }
    }
    if (__VLS_ctx.allStatusGroups.find(g => g.key === 'ongoing')?.issues.length) {
        // @ts-ignore
        [allStatusGroups,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({});
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-lg font-bold mb-4 text-gray-900 flex items-center gap-2" },
        });
        __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
        __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
        (__VLS_ctx.locale === 'zh' ? '进行中' : 'In Progress');
        // @ts-ignore
        [locale,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "space-y-4" },
        });
        for (const [issue, index] of __VLS_getVForSourceType((__VLS_ctx.allStatusGroups.find(g => g.key === 'ongoing')?.issues))) {
            // @ts-ignore
            [allStatusGroups,];
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                key: (issue.key),
                ...{ class: "pl-4 border-l-4 border-blue-400" },
            });
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ class: "mb-3" },
            });
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ class: "text-base text-gray-900 leading-relaxed mb-2" },
            });
            __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
                ...{ class: "font-semibold" },
            });
            (index + 1);
            __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
                ...{ class: "ml-2" },
            });
            (issue.summary);
            __VLS_asFunctionalElement(__VLS_elements.a, __VLS_elements.a)({
                href: (`https://jira.com/browse/${issue.key}`),
                target: "_blank",
                ...{ class: "ml-2 text-xs text-blue-600 hover:underline font-mono" },
            });
            (issue.key);
            if (issue.description || issue.timeline || __VLS_ctx.getIssueContributors(issue).length) {
                // @ts-ignore
                [getIssueContributors,];
                __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                    ...{ class: "text-sm text-gray-600 leading-relaxed ml-6 space-y-2" },
                });
                if (issue.timeline) {
                    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                        ...{ class: "bg-white p-2 rounded border border-gray-200" },
                    });
                    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
                        ...{ class: "font-medium text-gray-700" },
                    });
                    (__VLS_ctx.t('timeline'));
                    // @ts-ignore
                    [t,];
                    (issue.timeline);
                }
                if (issue.description) {
                    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                        ...{ class: "whitespace-pre-line" },
                    });
                    (issue.description);
                }
                if (__VLS_ctx.getIssueContributors(issue).length) {
                    // @ts-ignore
                    [getIssueContributors,];
                    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                        ...{ class: "text-xs text-gray-500 flex items-center gap-1" },
                    });
                    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
                    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
                    (__VLS_ctx.t('contributors'));
                    // @ts-ignore
                    [t,];
                    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
                    (__VLS_ctx.getIssueContributors(issue).join(', '));
                    // @ts-ignore
                    [getIssueContributors,];
                }
            }
        }
    }
    if (__VLS_ctx.allStatusGroups.find(g => g.key === 'upcoming')?.issues.length) {
        // @ts-ignore
        [allStatusGroups,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({});
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-lg font-bold mb-4 text-gray-900 flex items-center gap-2" },
        });
        __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
        __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
        (__VLS_ctx.locale === 'zh' ? '计划中' : 'Upcoming');
        // @ts-ignore
        [locale,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "space-y-4" },
        });
        for (const [issue, index] of __VLS_getVForSourceType((__VLS_ctx.allStatusGroups.find(g => g.key === 'upcoming')?.issues))) {
            // @ts-ignore
            [allStatusGroups,];
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                key: (issue.key),
                ...{ class: "pl-4 border-l-4 border-gray-400" },
            });
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ class: "mb-3" },
            });
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ class: "text-base text-gray-900 leading-relaxed mb-2" },
            });
            __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
                ...{ class: "font-semibold" },
            });
            (index + 1);
            __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
                ...{ class: "ml-2" },
            });
            (issue.summary);
            __VLS_asFunctionalElement(__VLS_elements.a, __VLS_elements.a)({
                href: (`https://jira.com/browse/${issue.key}`),
                target: "_blank",
                ...{ class: "ml-2 text-xs text-blue-600 hover:underline font-mono" },
            });
            (issue.key);
            if (issue.description || issue.timeline || __VLS_ctx.getIssueContributors(issue).length) {
                // @ts-ignore
                [getIssueContributors,];
                __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                    ...{ class: "text-sm text-gray-600 leading-relaxed ml-6 space-y-2" },
                });
                if (issue.timeline) {
                    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                        ...{ class: "bg-white p-2 rounded border border-gray-200" },
                    });
                    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
                        ...{ class: "font-medium text-gray-700" },
                    });
                    (__VLS_ctx.t('timeline'));
                    // @ts-ignore
                    [t,];
                    (issue.timeline);
                }
                if (issue.description) {
                    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                        ...{ class: "whitespace-pre-line" },
                    });
                    (issue.description);
                }
                if (__VLS_ctx.getIssueContributors(issue).length) {
                    // @ts-ignore
                    [getIssueContributors,];
                    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                        ...{ class: "text-xs text-gray-500 flex items-center gap-1" },
                    });
                    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
                    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
                    (__VLS_ctx.t('contributors'));
                    // @ts-ignore
                    [t,];
                    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
                    (__VLS_ctx.getIssueContributors(issue).join(', '));
                    // @ts-ignore
                    [getIssueContributors,];
                }
            }
        }
    }
}
else {
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({});
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "space-y-8" },
    });
    if (__VLS_ctx.currentUserStatusGroups.find(g => g.key === 'ready')?.issues.length) {
        // @ts-ignore
        [currentUserStatusGroups,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({});
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-lg font-bold mb-4 text-gray-900" },
        });
        (__VLS_ctx.locale === 'zh' ? '已完成' : 'Completed');
        // @ts-ignore
        [locale,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "space-y-4" },
        });
        for (const [issue, index] of __VLS_getVForSourceType((__VLS_ctx.currentUserStatusGroups.find(g => g.key === 'ready')?.issues))) {
            // @ts-ignore
            [currentUserStatusGroups,];
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                key: (issue.key),
            });
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ class: "mb-3" },
            });
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ class: "text-base text-gray-900 leading-relaxed mb-2" },
            });
            __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
                ...{ class: "font-semibold" },
            });
            (index + 1);
            __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
                ...{ class: "ml-2" },
            });
            (issue.summary);
            __VLS_asFunctionalElement(__VLS_elements.a, __VLS_elements.a)({
                href: (`https://jira.com/browse/${issue.key}`),
                target: "_blank",
                ...{ class: "ml-2 text-xs text-blue-600 hover:underline font-mono" },
            });
            (issue.key);
            if (issue.description || issue.timeline) {
                __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                    ...{ class: "text-sm text-gray-600 leading-relaxed ml-6 space-y-2" },
                });
                if (issue.timeline) {
                    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({});
                    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
                        ...{ class: "font-medium text-gray-700" },
                    });
                    (__VLS_ctx.t('timeline'));
                    // @ts-ignore
                    [t,];
                    (issue.timeline);
                }
                if (issue.description) {
                    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                        ...{ class: "whitespace-pre-line" },
                    });
                    (issue.description);
                }
            }
        }
    }
    if (__VLS_ctx.currentUserStatusGroups.find(g => g.key === 'ongoing')?.issues.length) {
        // @ts-ignore
        [currentUserStatusGroups,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({});
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-lg font-bold mb-4 text-gray-900" },
        });
        (__VLS_ctx.locale === 'zh' ? '进行中' : 'In Progress');
        // @ts-ignore
        [locale,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "space-y-4" },
        });
        for (const [issue, index] of __VLS_getVForSourceType((__VLS_ctx.currentUserStatusGroups.find(g => g.key === 'ongoing')?.issues))) {
            // @ts-ignore
            [currentUserStatusGroups,];
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                key: (issue.key),
            });
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ class: "mb-3" },
            });
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ class: "text-base text-gray-900 leading-relaxed mb-2" },
            });
            __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
                ...{ class: "font-semibold" },
            });
            (index + 1);
            __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
                ...{ class: "ml-2" },
            });
            (issue.summary);
            __VLS_asFunctionalElement(__VLS_elements.a, __VLS_elements.a)({
                href: (`https://jira.com/browse/${issue.key}`),
                target: "_blank",
                ...{ class: "ml-2 text-xs text-blue-600 hover:underline font-mono" },
            });
            (issue.key);
            if (issue.description || issue.timeline) {
                __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                    ...{ class: "text-sm text-gray-600 leading-relaxed ml-6 space-y-2" },
                });
                if (issue.timeline) {
                    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({});
                    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
                        ...{ class: "font-medium text-gray-700" },
                    });
                    (__VLS_ctx.t('timeline'));
                    // @ts-ignore
                    [t,];
                    (issue.timeline);
                }
                if (issue.description) {
                    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                        ...{ class: "whitespace-pre-line" },
                    });
                    (issue.description);
                }
            }
        }
    }
    if (__VLS_ctx.currentUserStatusGroups.find(g => g.key === 'upcoming')?.issues.length) {
        // @ts-ignore
        [currentUserStatusGroups,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({});
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-lg font-bold mb-4 text-gray-900" },
        });
        (__VLS_ctx.locale === 'zh' ? '计划中' : 'Upcoming');
        // @ts-ignore
        [locale,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "space-y-4" },
        });
        for (const [issue, index] of __VLS_getVForSourceType((__VLS_ctx.currentUserStatusGroups.find(g => g.key === 'upcoming')?.issues))) {
            // @ts-ignore
            [currentUserStatusGroups,];
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                key: (issue.key),
            });
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ class: "mb-3" },
            });
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ class: "text-base text-gray-900 leading-relaxed mb-2" },
            });
            __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
                ...{ class: "font-semibold" },
            });
            (index + 1);
            __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
                ...{ class: "ml-2" },
            });
            (issue.summary);
            __VLS_asFunctionalElement(__VLS_elements.a, __VLS_elements.a)({
                href: (`https://jira.com/browse/${issue.key}`),
                target: "_blank",
                ...{ class: "ml-2 text-xs text-blue-600 hover:underline font-mono" },
            });
            (issue.key);
            if (issue.description || issue.timeline) {
                __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                    ...{ class: "text-sm text-gray-600 leading-relaxed ml-6 space-y-2" },
                });
                if (issue.timeline) {
                    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({});
                    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
                        ...{ class: "font-medium text-gray-700" },
                    });
                    (__VLS_ctx.t('timeline'));
                    // @ts-ignore
                    [t,];
                    (issue.timeline);
                }
                if (issue.description) {
                    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                        ...{ class: "whitespace-pre-line" },
                    });
                    (issue.description);
                }
            }
        }
    }
    if (__VLS_ctx.currentUserStatusGroups.every(g => !g.issues.length)) {
        // @ts-ignore
        [currentUserStatusGroups,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({});
        __VLS_asFunctionalElement(__VLS_elements.p, __VLS_elements.p)({
            ...{ class: "text-sm text-gray-400" },
        });
        (__VLS_ctx.t('noWorkThisWeek'));
        // @ts-ignore
        [t,];
    }
}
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
/** @type {__VLS_StyleScopedClasses['text-xl']} */ ;
/** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-1']} */ ;
/** @type {__VLS_StyleScopedClasses['tracking-tight']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
/** @type {__VLS_StyleScopedClasses['ml-4']} */ ;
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
/** @type {__VLS_StyleScopedClasses['mb-8']} */ ;
/** @type {__VLS_StyleScopedClasses['p-5']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-blue-50']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-blue-100']} */ ;
/** @type {__VLS_StyleScopedClasses['text-base']} */ ;
/** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-700']} */ ;
/** @type {__VLS_StyleScopedClasses['leading-relaxed']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-8']} */ ;
/** @type {__VLS_StyleScopedClasses['text-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-4']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-4']} */ ;
/** @type {__VLS_StyleScopedClasses['pl-4']} */ ;
/** @type {__VLS_StyleScopedClasses['border-l-4']} */ ;
/** @type {__VLS_StyleScopedClasses['border-green-400']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-3']} */ ;
/** @type {__VLS_StyleScopedClasses['text-base']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['leading-relaxed']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-2']} */ ;
/** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
/** @type {__VLS_StyleScopedClasses['ml-2']} */ ;
/** @type {__VLS_StyleScopedClasses['ml-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:underline']} */ ;
/** @type {__VLS_StyleScopedClasses['font-mono']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-600']} */ ;
/** @type {__VLS_StyleScopedClasses['leading-relaxed']} */ ;
/** @type {__VLS_StyleScopedClasses['ml-6']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-2']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-white']} */ ;
/** @type {__VLS_StyleScopedClasses['p-2']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-200']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-700']} */ ;
/** @type {__VLS_StyleScopedClasses['whitespace-pre-line']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-4']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-4']} */ ;
/** @type {__VLS_StyleScopedClasses['pl-4']} */ ;
/** @type {__VLS_StyleScopedClasses['border-l-4']} */ ;
/** @type {__VLS_StyleScopedClasses['border-blue-400']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-3']} */ ;
/** @type {__VLS_StyleScopedClasses['text-base']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['leading-relaxed']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-2']} */ ;
/** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
/** @type {__VLS_StyleScopedClasses['ml-2']} */ ;
/** @type {__VLS_StyleScopedClasses['ml-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:underline']} */ ;
/** @type {__VLS_StyleScopedClasses['font-mono']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-600']} */ ;
/** @type {__VLS_StyleScopedClasses['leading-relaxed']} */ ;
/** @type {__VLS_StyleScopedClasses['ml-6']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-2']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-white']} */ ;
/** @type {__VLS_StyleScopedClasses['p-2']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-200']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-700']} */ ;
/** @type {__VLS_StyleScopedClasses['whitespace-pre-line']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-4']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-4']} */ ;
/** @type {__VLS_StyleScopedClasses['pl-4']} */ ;
/** @type {__VLS_StyleScopedClasses['border-l-4']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-400']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-3']} */ ;
/** @type {__VLS_StyleScopedClasses['text-base']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['leading-relaxed']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-2']} */ ;
/** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
/** @type {__VLS_StyleScopedClasses['ml-2']} */ ;
/** @type {__VLS_StyleScopedClasses['ml-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:underline']} */ ;
/** @type {__VLS_StyleScopedClasses['font-mono']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-600']} */ ;
/** @type {__VLS_StyleScopedClasses['leading-relaxed']} */ ;
/** @type {__VLS_StyleScopedClasses['ml-6']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-2']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-white']} */ ;
/** @type {__VLS_StyleScopedClasses['p-2']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-200']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-700']} */ ;
/** @type {__VLS_StyleScopedClasses['whitespace-pre-line']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-1']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-8']} */ ;
/** @type {__VLS_StyleScopedClasses['text-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-4']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-4']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-3']} */ ;
/** @type {__VLS_StyleScopedClasses['text-base']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['leading-relaxed']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-2']} */ ;
/** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
/** @type {__VLS_StyleScopedClasses['ml-2']} */ ;
/** @type {__VLS_StyleScopedClasses['ml-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:underline']} */ ;
/** @type {__VLS_StyleScopedClasses['font-mono']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-600']} */ ;
/** @type {__VLS_StyleScopedClasses['leading-relaxed']} */ ;
/** @type {__VLS_StyleScopedClasses['ml-6']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-2']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-700']} */ ;
/** @type {__VLS_StyleScopedClasses['whitespace-pre-line']} */ ;
/** @type {__VLS_StyleScopedClasses['text-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-4']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-4']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-3']} */ ;
/** @type {__VLS_StyleScopedClasses['text-base']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['leading-relaxed']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-2']} */ ;
/** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
/** @type {__VLS_StyleScopedClasses['ml-2']} */ ;
/** @type {__VLS_StyleScopedClasses['ml-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:underline']} */ ;
/** @type {__VLS_StyleScopedClasses['font-mono']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-600']} */ ;
/** @type {__VLS_StyleScopedClasses['leading-relaxed']} */ ;
/** @type {__VLS_StyleScopedClasses['ml-6']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-2']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-700']} */ ;
/** @type {__VLS_StyleScopedClasses['whitespace-pre-line']} */ ;
/** @type {__VLS_StyleScopedClasses['text-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-4']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-4']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-3']} */ ;
/** @type {__VLS_StyleScopedClasses['text-base']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['leading-relaxed']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-2']} */ ;
/** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
/** @type {__VLS_StyleScopedClasses['ml-2']} */ ;
/** @type {__VLS_StyleScopedClasses['ml-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:underline']} */ ;
/** @type {__VLS_StyleScopedClasses['font-mono']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-600']} */ ;
/** @type {__VLS_StyleScopedClasses['leading-relaxed']} */ ;
/** @type {__VLS_StyleScopedClasses['ml-6']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-2']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-700']} */ ;
/** @type {__VLS_StyleScopedClasses['whitespace-pre-line']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-400']} */ ;
var __VLS_dollars;
const __VLS_self = (await import('vue')).defineComponent({
    setup: () => ({
        t: t,
        locale: locale,
        title: title,
        date: date,
        tabs: tabs,
        selectedTab: selectedTab,
        allStatusGroups: allStatusGroups,
        currentUserStatusGroups: currentUserStatusGroups,
        getIssueContributors: getIssueContributors,
        allWorkSummary: allWorkSummary,
    }),
    __typeProps: {},
});
export default (await import('vue')).defineComponent({
    __typeProps: {},
});
; /* PartiallyEnd: #4569/main.vue */
//# sourceMappingURL=UserActivityReportPreview.vue.js.map