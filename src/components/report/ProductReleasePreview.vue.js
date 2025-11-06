import { computed, ref } from 'vue';
import { useJira } from '../../composables/useJira';
import { useI18n } from 'vue-i18n';
const { t } = useI18n();
const props = defineProps();
const copySuccess = ref(false);
// 使用 useJira composable 获取 Jira 配置
const { jiraConfig } = useJira();
// 检测项目中实际使用的主分支
const detectedMainBranches = computed(() => {
    const branches = new Set();
    props.commits.forEach(commit => {
        if (commit.branch === 'master')
            branches.add('master');
        if (commit.branch === 'main')
            branches.add('main');
    });
    return Array.from(branches);
});
// 获取主分支的显示名称
const getMainBranchName = () => {
    const branches = detectedMainBranches.value;
    if (branches.length === 0)
        return 'master'; // 默认
    if (branches.length === 1)
        return branches[0];
    // 如果两个分支都有，优先显示 main（更现代的命名）
    return branches.includes('main') ? 'main' : 'master';
};
// 为每个 issue 添加合并状态信息
const enrichedIssues = computed(() => {
    return props.jiraIssues.map(issue => {
        // 找到与此 issue 相关的所有 commits
        const relatedCommits = props.commits.filter(commit => commit.relatedIssues?.some(ri => ri.key === issue.key));
        // 判断 commit 是否已合并到 master/main，并记录合并到的分支
        const isCommitMerged = (commit) => {
            // 检查 branch 字段
            if (commit.branch && (commit.branch === 'master' || commit.branch === 'main')) {
                return { merged: true, branch: commit.branch };
            }
            // 检查 isMerged 字段（如果有的话）
            if (commit.isMerged === true) {
                return { merged: true, branch: commit.branch };
            }
            // 检查 commit message 是否包含 merge 到 master/main 的信息
            if (commit.message && /merge/i.test(commit.message)) {
                if (/\bmaster\b/i.test(commit.message)) {
                    return { merged: true, branch: 'master' };
                }
                if (/\bmain\b/i.test(commit.message)) {
                    return { merged: true, branch: 'main' };
                }
            }
            return { merged: false };
        };
        // 区分已合并和未合并的 commits，并记录合并到的分支
        const mergedCommitsWithBranch = relatedCommits.map(c => ({
            commit: c,
            mergeInfo: isCommitMerged(c)
        }));
        const mergedCommits = mergedCommitsWithBranch
            .filter(item => item.mergeInfo.merged)
            .map(item => item.commit);
        const unmergedCommits = mergedCommitsWithBranch
            .filter(item => !item.mergeInfo.merged)
            .map(item => item.commit);
        // 统计合并到的分支
        const mergedBranches = new Set();
        mergedCommitsWithBranch.forEach(item => {
            if (item.mergeInfo.merged && item.mergeInfo.branch) {
                mergedBranches.add(item.mergeInfo.branch);
            }
        });
        // 确定合并状态
        let mergeStatus;
        if (relatedCommits.length === 0) {
            // 没有找到任何相关 commit
            mergeStatus = 'no-commits';
        }
        else if (unmergedCommits.length === 0) {
            // 所有 commits 都已合并
            mergeStatus = 'merged';
        }
        else if (mergedCommits.length === 0) {
            // 有 commits 但全部未合并
            mergeStatus = 'not-merged';
        }
        else {
            // 部分已合并，部分未合并
            mergeStatus = 'partial';
        }
        return {
            ...issue,
            relatedCommits,
            mergedCommits,
            unmergedCommits,
            mergeStatus,
            mergedBranches: Array.from(mergedBranches)
        };
    });
});
// 统计
const mergedIssuesCount = computed(() => enrichedIssues.value.filter(i => i.mergeStatus === 'merged').length);
const partialMergedIssuesCount = computed(() => enrichedIssues.value.filter(i => i.mergeStatus === 'partial').length);
const notMergedIssuesCount = computed(() => enrichedIssues.value.filter(i => i.mergeStatus === 'not-merged').length);
const noCommitsIssuesCount = computed(() => enrichedIssues.value.filter(i => i.mergeStatus === 'no-commits').length);
const hasRisks = computed(() => partialMergedIssuesCount.value + notMergedIssuesCount.value + noCommitsIssuesCount.value > 0);
// 动态的卡片标题
const mergedCardTitle = computed(() => {
    const mainBranch = getMainBranchName();
    return `Merged to ${mainBranch}`;
});
const notMergedCardTitle = computed(() => {
    const mainBranch = getMainBranchName();
    return `Not fully merged to ${mainBranch}`;
});
// Jira 搜索 URL（用 issue keys 构建搜索链接）
const jiraSearchUrl = computed(() => {
    if (props.jiraIssues.length === 0)
        return '#';
    const issueKeys = props.jiraIssues.map(i => i.key).join(',');
    // 构建 JQL 查询：key in (ISSUE-1, ISSUE-2, ...)
    const jql = `key in (${issueKeys})`;
    const encodedJql = encodeURIComponent(jql);
    // 使用 jiraConfig.value.domain 获取真实域名
    const domain = jiraConfig.value.domain || 'your-domain.atlassian.net';
    return `https://${domain}/issues/?jql=${encodedJql}`;
});
// 已合并的 issues 搜索 URL
const mergedIssuesSearchUrl = computed(() => {
    const mergedIssues = enrichedIssues.value.filter(i => i.mergeStatus === 'merged');
    if (mergedIssues.length === 0)
        return '#';
    const issueKeys = mergedIssues.map(i => i.key).join(',');
    const jql = `key in (${issueKeys})`;
    const encodedJql = encodeURIComponent(jql);
    const domain = jiraConfig.value.domain || 'your-domain.atlassian.net';
    return `https://${domain}/issues/?jql=${encodedJql}`;
});
// 未完全合并的 issues 搜索 URL (包括 partial, not-merged, no-commits)
const notFullyMergedIssuesSearchUrl = computed(() => {
    const notFullyMergedIssues = enrichedIssues.value.filter(i => i.mergeStatus === 'partial' || i.mergeStatus === 'not-merged' || i.mergeStatus === 'no-commits');
    if (notFullyMergedIssues.length === 0)
        return '#';
    const issueKeys = notFullyMergedIssues.map(i => i.key).join(',');
    const jql = `key in (${issueKeys})`;
    const encodedJql = encodeURIComponent(jql);
    const domain = jiraConfig.value.domain || 'your-domain.atlassian.net';
    return `https://${domain}/issues/?jql=${encodedJql}`;
});
// 团队统计
const totalCommits = computed(() => props.commits.length);
const totalContributors = computed(() => {
    const contributors = new Set(props.commits.map(c => c.author.name));
    return contributors.size;
});
const topContributors = computed(() => {
    const commitsByAuthor = new Map();
    props.commits.forEach(commit => {
        const authorName = commit.author.name;
        const authorEmail = commit.author.email;
        if (!commitsByAuthor.has(authorName)) {
            commitsByAuthor.set(authorName, { name: authorName, email: authorEmail, count: 0 });
        }
        commitsByAuthor.get(authorName).count++;
    });
    return Array.from(commitsByAuthor.values())
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);
});
const topAssignees = computed(() => {
    const issuesByAssignee = new Map();
    props.jiraIssues.forEach(issue => {
        if (issue.assignee) {
            const count = issuesByAssignee.get(issue.assignee) || 0;
            issuesByAssignee.set(issue.assignee, count + 1);
        }
    });
    return Array.from(issuesByAssignee.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);
});
// 辅助函数
const getMergeStatusBadgeClass = (status) => {
    switch (status) {
        case 'merged':
            return 'bg-green-100 text-green-800';
        case 'partial':
            return 'bg-yellow-100 text-yellow-800';
        case 'not-merged':
            return 'bg-red-100 text-red-800';
        case 'no-commits':
            return 'bg-gray-100 text-gray-800';
        default:
            return 'bg-gray-100 text-gray-800';
    }
};
const getMergeStatusText = (status) => {
    switch (status) {
        case 'merged':
            return t('mergeStatusMerged');
        case 'partial':
            return t('mergeStatusPartial');
        case 'not-merged':
            return t('mergeStatusNotMerged');
        case 'no-commits':
            return t('mergeStatusNoCommits');
        default:
            return t('mergeStatusUnknown');
    }
};
const getJiraIssueUrl = (key) => {
    const domain = jiraConfig.value.domain || 'your-domain.atlassian.net';
    return `https://${domain}/browse/${key}`;
};
// 获取已合并文本（根据实际分支动态显示）
const getMergedText = (issue) => {
    const branches = issue.mergedBranches || [];
    if (branches.length === 0) {
        // 没有明确的分支信息，使用默认文本
        return t('mergedToMasterWithCount');
    }
    else if (branches.length === 1) {
        // 只合并到一个分支
        return `✓ Merged to ${branches[0]} (${issue.mergedCommits.length})`;
    }
    else {
        // 合并到多个分支
        return `✓ Merged to ${branches.join(' & ')} (${issue.mergedCommits.length})`;
    }
};
// 获取未合并文本（根据实际分支动态显示）
const getNotMergedText = (issue) => {
    const mainBranch = getMainBranchName();
    return `⚠ Not merged to ${mainBranch}`;
};
// 获取某个 issue 经手的工程师列表（去重并优先显示完整名字）
const getIssueContributors = (issue) => {
    const merged = new Map();
    issue.relatedCommits.forEach((commit) => {
        const authorEmail = commit.author.email.trim();
        const authorName = (commit.author.name || authorEmail).trim();
        const normEmail = authorEmail.toLowerCase();
        if (!merged.has(normEmail)) {
            merged.set(normEmail, { name: authorName, email: authorEmail, count: 0 });
        }
        else {
            const existing = merged.get(normEmail);
            // 优先选择更长、更完整的名字
            if (authorName.length > existing.name.length ||
                (authorName.includes(' ') && !existing.name.includes(' ')) ||
                (authorName !== authorName.toLowerCase() && existing.name === existing.name.toLowerCase())) {
                existing.name = authorName;
            }
        }
        merged.get(normEmail).count++;
    });
    return Array.from(merged.values())
        .sort((a, b) => b.count - a.count);
};
// Commit 展开/折叠状态
const expandedIssues = ref(new Set());
const toggleIssueCommits = (issueKey) => {
    if (expandedIssues.value.has(issueKey)) {
        expandedIssues.value.delete(issueKey);
    }
    else {
        expandedIssues.value.add(issueKey);
    }
};
const isIssueExpanded = (issueKey) => {
    return expandedIssues.value.has(issueKey);
};
// 复制报告
const copyReport = async () => {
    const report = generateTextReport();
    try {
        await navigator.clipboard.writeText(report);
        copySuccess.value = true;
        setTimeout(() => { copySuccess.value = false; }, 2000);
    }
    catch (err) {
        console.error(t('copyFailed'), err);
    }
};
const generateTextReport = () => {
    let report = `${t('productReleaseChecklist')}\n`;
    report += `${t('generatedAt')}: ${new Date().toLocaleString('zh-CN')}\n\n`;
    report += `📊 ${t('overview')}\n`;
    report += `- ${t('issuesTotal')}: ${props.jiraIssues.length}\n`;
    report += `- ${t('fullyMerged')}: ${mergedIssuesCount.value}\n`;
    report += `- ${t('partiallyMerged')}: ${partialMergedIssuesCount.value}\n`;
    report += `- ${t('notMerged')}: ${notMergedIssuesCount.value}\n`;
    report += `- ${t('mergeStatusNoCommits')}: ${noCommitsIssuesCount.value}\n\n`;
    if (hasRisks.value) {
        report += `⚠️ ${t('releaseRisk')}\n`;
        report += `${t('matching')} ${partialMergedIssuesCount.value + notMergedIssuesCount.value + noCommitsIssuesCount.value} ${t('issuesNotFullyMerged')}\n\n`;
    }
    report += `📋 ${t('issueDetails')}\n\n`;
    enrichedIssues.value.forEach(issue => {
        report += `${issue.key} - ${getMergeStatusText(issue.mergeStatus)}\n`;
        report += `${t('title')}: ${issue.summary}\n`;
        report += `${t('status')}: ${issue.status}\n`;
        if (issue.assignee)
            report += `${t('owner')}: ${issue.assignee}\n`;
        report += `${t('relatedCommitsCount')}: ${issue.relatedCommits.length} ${t('items')}\n`;
        if (issue.mergedCommits.length > 0) {
            report += `  - ${t('prMerged')}: ${issue.mergedCommits.length} ${t('items')}\n`;
        }
        if (issue.unmergedCommits.length > 0) {
            report += `  - ${t('notMerged')}: ${issue.unmergedCommits.length} ${t('items')}\n`;
        }
        report += `${t('link')}: ${getJiraIssueUrl(issue.key)}\n\n`;
    });
    return report;
};
// 导出 CSV
const exportToCSV = () => {
    const headers = ['Issue Key', 'Summary', 'Status', 'Assignee', 'Merge Status', 'Total Commits', 'Merged Commits', 'Unmerged Commits', 'URL'];
    const rows = enrichedIssues.value.map(issue => [
        issue.key,
        `"${issue.summary.replace(/"/g, '""')}"`,
        issue.status,
        issue.assignee || '',
        getMergeStatusText(issue.mergeStatus),
        issue.relatedCommits.length,
        issue.mergedCommits.length,
        issue.unmergedCommits.length,
        getJiraIssueUrl(issue.key)
    ]);
    const csv = [headers, ...rows].map(row => row.join(',')).join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `product-release-checklist-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
};
debugger; /* PartiallyEnd: #3632/scriptSetup.vue */
const __VLS_ctx = {};
let __VLS_elements;
let __VLS_components;
let __VLS_directives;
// CSS variable injection 
// CSS variable injection end 
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "bg-white rounded-lg shadow-sm border border-gray-200" },
});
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
if (__VLS_ctx.copySuccess) {
    // @ts-ignore
    [copySuccess,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "fixed top-6 left-1/2 z-50 -translate-x-1/2 px-6 py-2 bg-green-500 text-white rounded shadow-lg text-base" },
    });
    (__VLS_ctx.$t('copySuccess'));
    // @ts-ignore
    [$t,];
}
var __VLS_3;
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "p-6 border-b border-gray-200" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "flex items-center justify-between" },
});
__VLS_asFunctionalElement(__VLS_elements.h3, __VLS_elements.h3)({
    ...{ class: "text-lg font-semibold text-gray-900 flex items-center gap-2" },
});
(__VLS_ctx.$t('productReleaseChecklist'));
// @ts-ignore
[$t,];
if (__VLS_ctx.onRefresh) {
    // @ts-ignore
    [onRefresh,];
    __VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
        ...{ onClick: (__VLS_ctx.onRefresh) },
        disabled: (__VLS_ctx.isRefreshing),
        ...{ class: "text-sm text-blue-600 hover:text-blue-800 flex items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed" },
        type: "button",
    });
    // @ts-ignore
    [onRefresh, isRefreshing,];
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
}
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "p-6" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "grid grid-cols-3 gap-4 mb-6" },
});
__VLS_asFunctionalElement(__VLS_elements.a, __VLS_elements.a)({
    href: (__VLS_ctx.jiraSearchUrl),
    target: "_blank",
    ...{ class: "bg-blue-50 rounded-lg p-4 hover:bg-blue-100 transition-colors cursor-pointer" },
});
// @ts-ignore
[jiraSearchUrl,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "text-2xl font-bold text-blue-600" },
});
(__VLS_ctx.jiraIssues.length);
// @ts-ignore
[jiraIssues,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "text-sm text-gray-600" },
});
(__VLS_ctx.$t('issuesTotal'));
// @ts-ignore
[$t,];
__VLS_asFunctionalElement(__VLS_elements.a, __VLS_elements.a)({
    href: (__VLS_ctx.mergedIssuesSearchUrl),
    target: "_blank",
    ...{ class: "bg-green-50 rounded-lg p-4 hover:bg-green-100 transition-colors cursor-pointer" },
});
// @ts-ignore
[mergedIssuesSearchUrl,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "text-2xl font-bold text-green-600" },
});
(__VLS_ctx.mergedIssuesCount);
// @ts-ignore
[mergedIssuesCount,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "text-sm text-gray-600" },
});
(__VLS_ctx.mergedCardTitle);
// @ts-ignore
[mergedCardTitle,];
__VLS_asFunctionalElement(__VLS_elements.a, __VLS_elements.a)({
    href: (__VLS_ctx.notFullyMergedIssuesSearchUrl),
    target: "_blank",
    ...{ class: "bg-yellow-50 rounded-lg p-4 hover:bg-yellow-100 transition-colors cursor-pointer" },
});
// @ts-ignore
[notFullyMergedIssuesSearchUrl,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "text-2xl font-bold text-yellow-600" },
});
(__VLS_ctx.partialMergedIssuesCount + __VLS_ctx.notMergedIssuesCount + __VLS_ctx.noCommitsIssuesCount);
// @ts-ignore
[partialMergedIssuesCount, notMergedIssuesCount, noCommitsIssuesCount,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "text-sm text-gray-600" },
});
(__VLS_ctx.notMergedCardTitle);
// @ts-ignore
[notMergedCardTitle,];
if (__VLS_ctx.hasRisks) {
    // @ts-ignore
    [hasRisks,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "mb-6 p-4 bg-yellow-50 border-l-4 border-yellow-400 rounded" },
    });
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "flex items-start" },
    });
    __VLS_asFunctionalElement(__VLS_elements.svg, __VLS_elements.svg)({
        ...{ class: "w-5 h-5 text-yellow-400 mr-2 mt-0.5" },
        fill: "currentColor",
        viewBox: "0 0 20 20",
    });
    __VLS_asFunctionalElement(__VLS_elements.path, __VLS_elements.path)({
        'fill-rule': "evenodd",
        d: "M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z",
        'clip-rule': "evenodd",
    });
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({});
    __VLS_asFunctionalElement(__VLS_elements.h4, __VLS_elements.h4)({
        ...{ class: "text-sm font-semibold text-yellow-800" },
    });
    (__VLS_ctx.$t('releaseRisk'));
    // @ts-ignore
    [$t,];
    __VLS_asFunctionalElement(__VLS_elements.p, __VLS_elements.p)({
        ...{ class: "text-sm text-yellow-700 mt-1" },
    });
    (__VLS_ctx.$t('matching'));
    (__VLS_ctx.partialMergedIssuesCount + __VLS_ctx.notMergedIssuesCount + __VLS_ctx.noCommitsIssuesCount);
    (__VLS_ctx.$t('issuesNotFullyMerged'));
    // @ts-ignore
    [$t, $t, partialMergedIssuesCount, notMergedIssuesCount, noCommitsIssuesCount,];
}
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "space-y-4" },
});
for (const [issue] of __VLS_getVForSourceType((__VLS_ctx.enrichedIssues))) {
    // @ts-ignore
    [enrichedIssues,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        key: (issue.key),
        ...{ class: "border rounded-lg p-4 hover:shadow-md transition-shadow" },
    });
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "flex items-start justify-between mb-3" },
    });
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "flex-1" },
    });
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "flex items-center gap-2 mb-1" },
    });
    __VLS_asFunctionalElement(__VLS_elements.a, __VLS_elements.a)({
        href: (__VLS_ctx.getJiraIssueUrl(issue.key)),
        target: "_blank",
        ...{ class: "text-lg font-semibold text-blue-600 hover:underline" },
    });
    // @ts-ignore
    [getJiraIssueUrl,];
    (issue.key);
    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
        ...{ class: (__VLS_ctx.getMergeStatusBadgeClass(issue.mergeStatus)) },
        ...{ class: "px-2 py-1 text-xs font-medium rounded" },
    });
    // @ts-ignore
    [getMergeStatusBadgeClass,];
    (__VLS_ctx.getMergeStatusText(issue.mergeStatus));
    // @ts-ignore
    [getMergeStatusText,];
    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
        ...{ class: "px-2 py-1 text-xs font-medium rounded bg-gray-100 text-gray-700" },
    });
    (issue.status);
    __VLS_asFunctionalElement(__VLS_elements.p, __VLS_elements.p)({
        ...{ class: "text-gray-700" },
    });
    (issue.summary);
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "mt-3" },
    });
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "space-y-2" },
    });
    if (issue.mergedCommits.length > 0) {
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({});
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-xs font-semibold text-green-600 mb-1" },
        });
        (__VLS_ctx.getMergedText(issue));
        // @ts-ignore
        [getMergedText,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "space-y-1" },
        });
        for (const [commit] of __VLS_getVForSourceType((issue.mergedCommits.slice(0, 3)))) {
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                key: (commit.sha),
                ...{ class: "text-xs text-gray-600 pl-3 border-l-2 border-green-300" },
            });
            __VLS_asFunctionalElement(__VLS_elements.code, __VLS_elements.code)({
                ...{ class: "text-blue-600" },
            });
            (commit.sha.substring(0, 7));
            (commit.message.split('\n')[0]);
        }
        if (issue.mergedCommits.length > 3) {
            __VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
                ...{ onClick: (...[$event]) => {
                        if (!(issue.mergedCommits.length > 0))
                            return;
                        if (!(issue.mergedCommits.length > 3))
                            return;
                        __VLS_ctx.toggleIssueCommits(issue.key);
                        // @ts-ignore
                        [toggleIssueCommits,];
                    } },
                ...{ class: "text-xs text-blue-600 hover:text-blue-800 pl-3 flex items-center gap-1" },
            });
            __VLS_asFunctionalElement(__VLS_elements.svg, __VLS_elements.svg)({
                ...{ class: (['w-3 h-3 transition-transform', __VLS_ctx.isIssueExpanded(issue.key) ? 'rotate-90' : '']) },
                fill: "none",
                stroke: "currentColor",
                viewBox: "0 0 24 24",
            });
            // @ts-ignore
            [isIssueExpanded,];
            __VLS_asFunctionalElement(__VLS_elements.path, __VLS_elements.path)({
                'stroke-linecap': "round",
                'stroke-linejoin': "round",
                'stroke-width': "2",
                d: "M9 5l7 7-7 7",
            });
            (__VLS_ctx.isIssueExpanded(issue.key) ? __VLS_ctx.$t('collapse') : `${__VLS_ctx.$t('moreItems')} ${issue.mergedCommits.length - 3} ${__VLS_ctx.$t('items')}`);
            // @ts-ignore
            [$t, $t, $t, isIssueExpanded,];
        }
        if (__VLS_ctx.isIssueExpanded(issue.key)) {
            // @ts-ignore
            [isIssueExpanded,];
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ class: "space-y-1" },
            });
            for (const [commit] of __VLS_getVForSourceType((issue.mergedCommits.slice(3)))) {
                __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                    key: (commit.sha),
                    ...{ class: "text-xs text-gray-600 pl-3 border-l-2 border-green-300" },
                });
                __VLS_asFunctionalElement(__VLS_elements.code, __VLS_elements.code)({
                    ...{ class: "text-blue-600" },
                });
                (commit.sha.substring(0, 7));
                (commit.message.split('\n')[0]);
            }
        }
    }
    if (issue.unmergedCommits.length > 0) {
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({});
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-xs font-semibold text-orange-600 mb-1" },
        });
        (__VLS_ctx.getNotMergedText(issue));
        (issue.unmergedCommits.length);
        // @ts-ignore
        [getNotMergedText,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "space-y-1" },
        });
        for (const [commit] of __VLS_getVForSourceType((issue.unmergedCommits.slice(0, 3)))) {
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                key: (commit.sha),
                ...{ class: "text-xs text-gray-600 pl-3 border-l-2 border-orange-300" },
            });
            __VLS_asFunctionalElement(__VLS_elements.code, __VLS_elements.code)({
                ...{ class: "text-blue-600" },
            });
            (commit.sha.substring(0, 7));
            (commit.message.split('\n')[0]);
            __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
                ...{ class: "inline-flex items-center ml-2 px-1.5 py-0.5 rounded text-xs font-medium bg-orange-100 text-orange-800" },
            });
            (__VLS_ctx.$t('notMerged'));
            // @ts-ignore
            [$t,];
            if (commit.branch) {
                __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
                    ...{ class: "ml-1" },
                });
                (commit.branch);
            }
        }
        if (issue.unmergedCommits.length > 3) {
            __VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
                ...{ onClick: (...[$event]) => {
                        if (!(issue.unmergedCommits.length > 0))
                            return;
                        if (!(issue.unmergedCommits.length > 3))
                            return;
                        __VLS_ctx.toggleIssueCommits(issue.key + '-unmerged');
                        // @ts-ignore
                        [toggleIssueCommits,];
                    } },
                ...{ class: "text-xs text-orange-600 hover:text-orange-800 pl-3 flex items-center gap-1" },
            });
            __VLS_asFunctionalElement(__VLS_elements.svg, __VLS_elements.svg)({
                ...{ class: (['w-3 h-3 transition-transform', __VLS_ctx.isIssueExpanded(issue.key + '-unmerged') ? 'rotate-90' : '']) },
                fill: "none",
                stroke: "currentColor",
                viewBox: "0 0 24 24",
            });
            // @ts-ignore
            [isIssueExpanded,];
            __VLS_asFunctionalElement(__VLS_elements.path, __VLS_elements.path)({
                'stroke-linecap': "round",
                'stroke-linejoin': "round",
                'stroke-width': "2",
                d: "M9 5l7 7-7 7",
            });
            (__VLS_ctx.isIssueExpanded(issue.key + '-unmerged') ? __VLS_ctx.$t('collapse') : `${__VLS_ctx.$t('moreItems')} ${issue.unmergedCommits.length - 3} ${__VLS_ctx.$t('items')}`);
            // @ts-ignore
            [$t, $t, $t, isIssueExpanded,];
        }
        if (__VLS_ctx.isIssueExpanded(issue.key + '-unmerged')) {
            // @ts-ignore
            [isIssueExpanded,];
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ class: "space-y-1" },
            });
            for (const [commit] of __VLS_getVForSourceType((issue.unmergedCommits.slice(3)))) {
                __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                    key: (commit.sha),
                    ...{ class: "text-xs text-gray-600 pl-3 border-l-2 border-orange-300" },
                });
                __VLS_asFunctionalElement(__VLS_elements.code, __VLS_elements.code)({
                    ...{ class: "text-blue-600" },
                });
                (commit.sha.substring(0, 7));
                (commit.message.split('\n')[0]);
                __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
                    ...{ class: "inline-flex items-center ml-2 px-1.5 py-0.5 rounded text-xs font-medium bg-orange-100 text-orange-800" },
                });
                (__VLS_ctx.$t('notMerged'));
                // @ts-ignore
                [$t,];
                if (commit.branch) {
                    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
                        ...{ class: "ml-1" },
                    });
                    (commit.branch);
                }
            }
        }
    }
    if (issue.pullRequests && issue.pullRequests.length > 0) {
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "mt-2" },
        });
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-xs font-semibold text-purple-600 mb-1" },
        });
        (issue.pullRequests.length);
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "space-y-1" },
        });
        for (const [pr] of __VLS_getVForSourceType((issue.pullRequests))) {
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                key: (pr.number),
                ...{ class: "text-xs text-gray-600 pl-3 border-l-2 border-purple-300" },
            });
            __VLS_asFunctionalElement(__VLS_elements.a, __VLS_elements.a)({
                href: (pr.url),
                target: "_blank",
                ...{ class: "text-blue-600 hover:underline" },
            });
            (pr.number);
            __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
                ...{ class: (pr.merged ? 'text-green-600' : 'text-orange-600') },
                ...{ class: "ml-1" },
            });
            (pr.merged ? `✓ ${__VLS_ctx.$t('prMerged')}` : `⚠ ${__VLS_ctx.$t('notMerged')}`);
            // @ts-ignore
            [$t, $t,];
        }
    }
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "mt-3 pt-3 border-t border-gray-200" },
    });
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "flex flex-wrap gap-x-4 gap-y-1 text-sm" },
    });
    if (__VLS_ctx.getIssueContributors(issue).length > 0) {
        // @ts-ignore
        [getIssueContributors,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "flex items-center gap-1" },
        });
        __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
            ...{ class: "text-gray-500" },
        });
        (__VLS_ctx.$t('engineer'));
        // @ts-ignore
        [$t,];
        __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
            ...{ class: "text-gray-900" },
        });
        (__VLS_ctx.getIssueContributors(issue).map(c => c.name).join(', '));
        // @ts-ignore
        [getIssueContributors,];
    }
    if (issue.reporter) {
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "flex items-center gap-1" },
        });
        __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
            ...{ class: "text-gray-500" },
        });
        (__VLS_ctx.$t('reporter'));
        // @ts-ignore
        [$t,];
        __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
            ...{ class: "text-gray-900" },
        });
        (issue.reporter);
    }
    if (issue.assignee) {
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "flex items-center gap-1" },
        });
        __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
            ...{ class: "text-gray-500" },
        });
        (__VLS_ctx.$t('owner'));
        // @ts-ignore
        [$t,];
        __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
            ...{ class: "text-gray-900" },
        });
        (issue.assignee);
    }
    if (issue.fixVersions && issue.fixVersions.length > 0) {
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "flex items-center gap-1" },
        });
        __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
            ...{ class: "text-gray-500" },
        });
        (__VLS_ctx.$t('version'));
        // @ts-ignore
        [$t,];
        __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
            ...{ class: "text-gray-900" },
        });
        (issue.fixVersions.join(', '));
    }
}
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "mt-6 flex gap-3" },
});
__VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
    ...{ onClick: (__VLS_ctx.copyReport) },
    ...{ class: "px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600 transition-colors" },
});
// @ts-ignore
[copyReport,];
(__VLS_ctx.$t('copyReport'));
// @ts-ignore
[$t,];
__VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
    ...{ onClick: (__VLS_ctx.exportToCSV) },
    ...{ class: "px-4 py-2 bg-green-500 text-white rounded-md hover:bg-green-600 transition-colors" },
});
// @ts-ignore
[exportToCSV,];
(__VLS_ctx.$t('exportCSV'));
// @ts-ignore
[$t,];
/** @type {__VLS_StyleScopedClasses['bg-white']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['shadow-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-200']} */ ;
/** @type {__VLS_StyleScopedClasses['fixed']} */ ;
/** @type {__VLS_StyleScopedClasses['top-6']} */ ;
/** @type {__VLS_StyleScopedClasses['left-1/2']} */ ;
/** @type {__VLS_StyleScopedClasses['z-50']} */ ;
/** @type {__VLS_StyleScopedClasses['-translate-x-1/2']} */ ;
/** @type {__VLS_StyleScopedClasses['px-6']} */ ;
/** @type {__VLS_StyleScopedClasses['py-2']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-green-500']} */ ;
/** @type {__VLS_StyleScopedClasses['text-white']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded']} */ ;
/** @type {__VLS_StyleScopedClasses['shadow-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['text-base']} */ ;
/** @type {__VLS_StyleScopedClasses['p-6']} */ ;
/** @type {__VLS_StyleScopedClasses['border-b']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-200']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['justify-between']} */ ;
/** @type {__VLS_StyleScopedClasses['text-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:text-blue-800']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-1']} */ ;
/** @type {__VLS_StyleScopedClasses['disabled:opacity-50']} */ ;
/** @type {__VLS_StyleScopedClasses['disabled:cursor-not-allowed']} */ ;
/** @type {__VLS_StyleScopedClasses['animate-spin']} */ ;
/** @type {__VLS_StyleScopedClasses['h-4']} */ ;
/** @type {__VLS_StyleScopedClasses['w-4']} */ ;
/** @type {__VLS_StyleScopedClasses['opacity-25']} */ ;
/** @type {__VLS_StyleScopedClasses['opacity-75']} */ ;
/** @type {__VLS_StyleScopedClasses['p-6']} */ ;
/** @type {__VLS_StyleScopedClasses['grid']} */ ;
/** @type {__VLS_StyleScopedClasses['grid-cols-3']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-4']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-6']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-blue-50']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['p-4']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:bg-blue-100']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-colors']} */ ;
/** @type {__VLS_StyleScopedClasses['cursor-pointer']} */ ;
/** @type {__VLS_StyleScopedClasses['text-2xl']} */ ;
/** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-600']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-green-50']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['p-4']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:bg-green-100']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-colors']} */ ;
/** @type {__VLS_StyleScopedClasses['cursor-pointer']} */ ;
/** @type {__VLS_StyleScopedClasses['text-2xl']} */ ;
/** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-green-600']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-600']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-yellow-50']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['p-4']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:bg-yellow-100']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-colors']} */ ;
/** @type {__VLS_StyleScopedClasses['cursor-pointer']} */ ;
/** @type {__VLS_StyleScopedClasses['text-2xl']} */ ;
/** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-yellow-600']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-600']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-6']} */ ;
/** @type {__VLS_StyleScopedClasses['p-4']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-yellow-50']} */ ;
/** @type {__VLS_StyleScopedClasses['border-l-4']} */ ;
/** @type {__VLS_StyleScopedClasses['border-yellow-400']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-start']} */ ;
/** @type {__VLS_StyleScopedClasses['w-5']} */ ;
/** @type {__VLS_StyleScopedClasses['h-5']} */ ;
/** @type {__VLS_StyleScopedClasses['text-yellow-400']} */ ;
/** @type {__VLS_StyleScopedClasses['mr-2']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-0.5']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-yellow-800']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-yellow-700']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-1']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-4']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['p-4']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:shadow-md']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-shadow']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-start']} */ ;
/** @type {__VLS_StyleScopedClasses['justify-between']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-3']} */ ;
/** @type {__VLS_StyleScopedClasses['flex-1']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:underline']} */ ;
/** @type {__VLS_StyleScopedClasses['px-2']} */ ;
/** @type {__VLS_StyleScopedClasses['py-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded']} */ ;
/** @type {__VLS_StyleScopedClasses['px-2']} */ ;
/** @type {__VLS_StyleScopedClasses['py-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-gray-100']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-700']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-700']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-3']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-green-600']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-1']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-600']} */ ;
/** @type {__VLS_StyleScopedClasses['pl-3']} */ ;
/** @type {__VLS_StyleScopedClasses['border-l-2']} */ ;
/** @type {__VLS_StyleScopedClasses['border-green-300']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:text-blue-800']} */ ;
/** @type {__VLS_StyleScopedClasses['pl-3']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-1']} */ ;
/** @type {__VLS_StyleScopedClasses['w-3']} */ ;
/** @type {__VLS_StyleScopedClasses['h-3']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-transform']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-600']} */ ;
/** @type {__VLS_StyleScopedClasses['pl-3']} */ ;
/** @type {__VLS_StyleScopedClasses['border-l-2']} */ ;
/** @type {__VLS_StyleScopedClasses['border-green-300']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-orange-600']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-1']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-600']} */ ;
/** @type {__VLS_StyleScopedClasses['pl-3']} */ ;
/** @type {__VLS_StyleScopedClasses['border-l-2']} */ ;
/** @type {__VLS_StyleScopedClasses['border-orange-300']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['inline-flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['ml-2']} */ ;
/** @type {__VLS_StyleScopedClasses['px-1.5']} */ ;
/** @type {__VLS_StyleScopedClasses['py-0.5']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-orange-100']} */ ;
/** @type {__VLS_StyleScopedClasses['text-orange-800']} */ ;
/** @type {__VLS_StyleScopedClasses['ml-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-orange-600']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:text-orange-800']} */ ;
/** @type {__VLS_StyleScopedClasses['pl-3']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-1']} */ ;
/** @type {__VLS_StyleScopedClasses['w-3']} */ ;
/** @type {__VLS_StyleScopedClasses['h-3']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-transform']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-600']} */ ;
/** @type {__VLS_StyleScopedClasses['pl-3']} */ ;
/** @type {__VLS_StyleScopedClasses['border-l-2']} */ ;
/** @type {__VLS_StyleScopedClasses['border-orange-300']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['inline-flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['ml-2']} */ ;
/** @type {__VLS_StyleScopedClasses['px-1.5']} */ ;
/** @type {__VLS_StyleScopedClasses['py-0.5']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-orange-100']} */ ;
/** @type {__VLS_StyleScopedClasses['text-orange-800']} */ ;
/** @type {__VLS_StyleScopedClasses['ml-1']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-purple-600']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-1']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-600']} */ ;
/** @type {__VLS_StyleScopedClasses['pl-3']} */ ;
/** @type {__VLS_StyleScopedClasses['border-l-2']} */ ;
/** @type {__VLS_StyleScopedClasses['border-purple-300']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:underline']} */ ;
/** @type {__VLS_StyleScopedClasses['ml-1']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-3']} */ ;
/** @type {__VLS_StyleScopedClasses['pt-3']} */ ;
/** @type {__VLS_StyleScopedClasses['border-t']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-200']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['flex-wrap']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-x-4']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-y-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-6']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-3']} */ ;
/** @type {__VLS_StyleScopedClasses['px-4']} */ ;
/** @type {__VLS_StyleScopedClasses['py-2']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-blue-500']} */ ;
/** @type {__VLS_StyleScopedClasses['text-white']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-md']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:bg-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-colors']} */ ;
/** @type {__VLS_StyleScopedClasses['px-4']} */ ;
/** @type {__VLS_StyleScopedClasses['py-2']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-green-500']} */ ;
/** @type {__VLS_StyleScopedClasses['text-white']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-md']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:bg-green-600']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-colors']} */ ;
var __VLS_dollars;
const __VLS_self = (await import('vue')).defineComponent({
    setup: () => ({
        copySuccess: copySuccess,
        enrichedIssues: enrichedIssues,
        mergedIssuesCount: mergedIssuesCount,
        partialMergedIssuesCount: partialMergedIssuesCount,
        notMergedIssuesCount: notMergedIssuesCount,
        noCommitsIssuesCount: noCommitsIssuesCount,
        hasRisks: hasRisks,
        mergedCardTitle: mergedCardTitle,
        notMergedCardTitle: notMergedCardTitle,
        jiraSearchUrl: jiraSearchUrl,
        mergedIssuesSearchUrl: mergedIssuesSearchUrl,
        notFullyMergedIssuesSearchUrl: notFullyMergedIssuesSearchUrl,
        getMergeStatusBadgeClass: getMergeStatusBadgeClass,
        getMergeStatusText: getMergeStatusText,
        getJiraIssueUrl: getJiraIssueUrl,
        getMergedText: getMergedText,
        getNotMergedText: getNotMergedText,
        getIssueContributors: getIssueContributors,
        toggleIssueCommits: toggleIssueCommits,
        isIssueExpanded: isIssueExpanded,
        copyReport: copyReport,
        exportToCSV: exportToCSV,
    }),
    __typeProps: {},
});
export default (await import('vue')).defineComponent({
    __typeProps: {},
});
; /* PartiallyEnd: #4569/main.vue */
//# sourceMappingURL=ProductReleasePreview.vue.js.map