import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useJira } from '../../composables/useJira';
const { t } = useI18n();
const { jiraConfig } = useJira();
// 弹窗状态
const showDialog = ref(false);
const dialogTitle = ref('');
const dialogIssues = ref([]);
const props = defineProps();
// 基础统计
const totalIssues = computed(() => props.jiraIssues.length);
const closedIssues = computed(() => props.jiraIssues.filter(issue => issue.status?.toLowerCase().includes('done') ||
    issue.status?.toLowerCase().includes('closed') ||
    issue.status?.toLowerCase().includes('resolved')));
const openIssues = computed(() => props.jiraIssues.filter(issue => !closedIssues.value.includes(issue)));
const blockedIssues = computed(() => props.jiraIssues.filter(issue => issue.status?.toLowerCase().includes('blocked') ||
    issue.status?.toLowerCase().includes('阻塞')));
// 判断版本是否已完成（所有 issues 都关闭）
const isVersionCompleted = computed(() => {
    if (totalIssues.value === 0)
        return false;
    return closedIssues.value.length === totalIssues.value;
});
// 完成率
const completionRate = computed(() => {
    if (totalIssues.value === 0)
        return 0;
    return Math.round((closedIssues.value.length / totalIssues.value) * 100);
});
// 状态分布
const statusDistribution = computed(() => {
    const distribution = {};
    props.jiraIssues.forEach(issue => {
        const status = issue.status || 'Unknown';
        distribution[status] = (distribution[status] || 0) + 1;
    });
    // 按数量排序
    return Object.fromEntries(Object.entries(distribution).sort(([, a], [, b]) => b - a));
});
// 获取状态条颜色
function getStatusBarColor(status) {
    const statusLower = status.toLowerCase();
    if (statusLower.includes('done') || statusLower.includes('closed') || statusLower.includes('resolved')) {
        return 'bg-green-500';
    }
    if (statusLower.includes('progress') || statusLower.includes('review')) {
        return 'bg-blue-500';
    }
    if (statusLower.includes('blocked') || statusLower.includes('阻塞')) {
        return 'bg-red-500';
    }
    if (statusLower.includes('todo') || statusLower.includes('open')) {
        return 'bg-gray-500';
    }
    return 'bg-purple-500';
}
// 可能卡住的任务（超过7天未更新）
const stuckIssues = computed(() => {
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    return props.jiraIssues
        .filter(issue => {
        // 排除已关闭的
        if (closedIssues.value.includes(issue))
            return false;
        // 检查最后更新时间
        if (!issue.updated)
            return false;
        const updated = new Date(issue.updated);
        return updated < sevenDaysAgo;
    })
        .sort((a, b) => {
        const aDate = new Date(a.updated || 0);
        const bDate = new Date(b.updated || 0);
        return aDate.getTime() - bDate.getTime();
    });
});
// 获取卡住天数
function getDaysStuck(issue) {
    if (!issue.updated)
        return 0;
    const now = new Date();
    const updated = new Date(issue.updated);
    return Math.floor((now.getTime() - updated.getTime()) / (24 * 60 * 60 * 1000));
}
// 每日提交数据（基于实际commits的日期范围，最多显示30天）
const dailyCommitData = computed(() => {
    if (props.commits.length === 0) {
        // 没有 commits，显示最近14天
        const days = 14;
        const result = [];
        const end = new Date();
        for (let i = days - 1; i >= 0; i--) {
            const date = new Date(end);
            date.setDate(date.getDate() - i);
            date.setHours(0, 0, 0, 0);
            result.push({ date, count: 0 });
        }
        return result;
    }
    // 找出所有 commits 的日期范围
    const commitDates = props.commits
        .filter(c => c.author?.date)
        .map(c => new Date(c.author.date));
    const minDate = new Date(Math.min(...commitDates.map(d => d.getTime())));
    const maxDate = new Date(Math.max(...commitDates.map(d => d.getTime())));
    // 设置开始和结束日期（包含边界）
    const start = new Date(minDate);
    start.setHours(0, 0, 0, 0);
    const end = new Date(maxDate);
    end.setHours(0, 0, 0, 0);
    // 计算天数差
    const daysDiff = Math.floor((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)) + 1;
    // 如果范围太大（超过30天），只显示最后30天
    const days = Math.min(daysDiff, 30);
    const displayStart = new Date(end);
    displayStart.setDate(displayStart.getDate() - days + 1);
    const result = [];
    for (let i = 0; i < days; i++) {
        const date = new Date(displayStart);
        date.setDate(date.getDate() + i);
        const nextDate = new Date(date);
        nextDate.setDate(nextDate.getDate() + 1);
        const count = props.commits.filter(commit => {
            if (!commit.author?.date)
                return false;
            const commitDate = new Date(commit.author.date);
            return commitDate >= date && commitDate < nextDate;
        }).length;
        result.push({ date, count });
    }
    return result;
});
// 提交趋势健康度分析
const commitHealthAnalysis = computed(() => {
    const data = dailyCommitData.value;
    const counts = data.map(d => d.count);
    const totalCommits = counts.reduce((sum, c) => sum + c, 0);
    const avgCommits = totalCommits / data.length;
    const activeDays = counts.filter(c => c > 0).length;
    // 检测长期无提交（连续3天以上）
    let maxGap = 0;
    let currentGap = 0;
    counts.forEach(count => {
        if (count === 0) {
            currentGap++;
            maxGap = Math.max(maxGap, currentGap);
        }
        else {
            currentGap = 0;
        }
    });
    // 检测末期爆发（最后3天提交量 > 前期平均的2倍）
    const lastThreeDays = counts.slice(-3);
    const firstPart = counts.slice(0, -3);
    const avgFirst = firstPart.reduce((sum, c) => sum + c, 0) / firstPart.length;
    const avgLast = lastThreeDays.reduce((sum, c) => sum + c, 0) / 3;
    const hasLateBurst = avgLast > avgFirst * 2 && avgFirst > 0;
    // 节奏稳定性（标准差）
    const variance = counts.reduce((sum, c) => sum + Math.pow(c - avgCommits, 2), 0) / counts.length;
    const stdDev = Math.sqrt(variance);
    const isStable = stdDev < avgCommits * 0.8; // 标准差小于平均值的80%认为稳定
    return {
        totalCommits,
        avgCommits: avgCommits.toFixed(1),
        activeDays,
        maxGap,
        hasLateBurst,
        isStable,
        hasLongGap: maxGap >= 3
    };
});
const totalCommitsInPeriod = computed(() => commitHealthAnalysis.value.totalCommits);
const avgCommitsPerDay = computed(() => commitHealthAnalysis.value.avgCommits);
const activeDays = computed(() => commitHealthAnalysis.value.activeDays);
// 提交健康度样式
const commitHealthClass = computed(() => {
    const analysis = commitHealthAnalysis.value;
    if (analysis.hasLongGap || analysis.totalCommits < 5) {
        return 'bg-red-50 border border-red-200';
    }
    if (analysis.hasLateBurst || !analysis.isStable) {
        return 'bg-yellow-50 border border-yellow-200';
    }
    return 'bg-green-50 border border-green-200';
});
const commitHealthIconClass = computed(() => {
    const analysis = commitHealthAnalysis.value;
    if (analysis.hasLongGap || analysis.totalCommits < 5) {
        return 'text-red-600';
    }
    if (analysis.hasLateBurst || !analysis.isStable) {
        return 'text-yellow-600';
    }
    return 'text-green-600';
});
const commitHealthIcon = computed(() => {
    const analysis = commitHealthAnalysis.value;
    if (analysis.hasLongGap || analysis.totalCommits < 5) {
        return 'M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z';
    }
    if (analysis.hasLateBurst || !analysis.isStable) {
        return 'M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z';
    }
    return 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z';
});
const commitHealthTextClass = computed(() => {
    const analysis = commitHealthAnalysis.value;
    if (analysis.hasLongGap || analysis.totalCommits < 5) {
        return 'text-red-700';
    }
    if (analysis.hasLateBurst || !analysis.isStable) {
        return 'text-yellow-700';
    }
    return 'text-green-700';
});
const commitHealthTitle = computed(() => {
    const analysis = commitHealthAnalysis.value;
    if (analysis.hasLongGap) {
        return t('productTrend.health.longGap') || '⚠️ 存在长期停滞';
    }
    if (analysis.totalCommits < 5) {
        return t('productTrend.health.lowActivity') || '⚠️ 提交活跃度低';
    }
    if (analysis.hasLateBurst) {
        return t('productTrend.health.lateBurst') || '⚠️ 末期爆发式提交';
    }
    if (!analysis.isStable) {
        return t('productTrend.health.unstable') || '⚠️ 节奏不够稳定';
    }
    return t('productTrend.health.healthy') || '✅ 节奏健康';
});
const commitHealthMessage = computed(() => {
    const analysis = commitHealthAnalysis.value;
    if (analysis.hasLongGap) {
        return t('productTrend.health.longGapMsg') || `连续 ${analysis.maxGap} 天无提交，可能开发停滞或等待需求`;
    }
    if (analysis.totalCommits < 5) {
        return t('productTrend.health.lowActivityMsg') || '近期提交量较少，建议关注开发进度';
    }
    if (analysis.hasLateBurst) {
        return t('productTrend.health.lateBurstMsg') || '最后几天提交量激增，可能存在赶工情况';
    }
    if (!analysis.isStable) {
        return t('productTrend.health.unstableMsg') || '提交节奏波动较大，建议优化任务分配';
    }
    return t('productTrend.health.healthyMsg') || '提交节奏稳定，开发进度良好';
});
// 提交柱状图宽度
function getCommitBarWidth(count) {
    const max = Math.max(...dailyCommitData.value.map(d => d.count), 1);
    return (count / max) * 100;
}
// 提交柱状图颜色
function getCommitBarColor(count) {
    if (count === 0)
        return 'bg-gray-300';
    if (count >= 10)
        return 'bg-green-500';
    if (count >= 5)
        return 'bg-blue-500';
    return 'bg-yellow-500';
}
// 折线图 X 坐标
function getPointX(index) {
    const totalPoints = dailyCommitData.value.length;
    if (totalPoints <= 1)
        return 400;
    return (index / (totalPoints - 1)) * 800;
}
// 折线图 Y 坐标（反转，因为 SVG Y 轴向下）
function getPointY(count) {
    const maxCount = Math.max(...dailyCommitData.value.map(d => d.count), 1);
    return 120 - (count / maxCount) * 100; // 留20px边距
}
// 折线图路径点
const lineChartPoints = computed(() => {
    return dailyCommitData.value
        .map((point, index) => `${getPointX(index)},${getPointY(point.count)}`)
        .join(' ');
});
// 填充区域路径点（包含底部）
const areaChartPoints = computed(() => {
    const points = dailyCommitData.value
        .map((point, index) => `${getPointX(index)},${getPointY(point.count)}`)
        .join(' ');
    // 添加底部的点来闭合路径
    const lastIndex = dailyCommitData.value.length - 1;
    const bottomRight = `${getPointX(lastIndex)},120`;
    const bottomLeft = `${getPointX(0)},120`;
    return `${points} ${bottomRight} ${bottomLeft}`;
});
// 解析 Jira 日期字符串（处理 -0700 格式的时区）
function parseJiraDate(dateStr) {
    if (!dateStr)
        return new Date();
    // 替换 Z 为 +00:00
    let fixedStr = dateStr.replace('Z', '+00:00');
    // 修复时区格式：-0700 -> -07:00
    // 检查最后5个字符是否是时区格式（+/-HHMM）
    if (fixedStr.length >= 5) {
        const lastFive = fixedStr.slice(-5);
        const hasColon = lastFive.includes(':');
        const firstChar = lastFive[0];
        if (!hasColon && (firstChar === '+' || firstChar === '-')) {
            // 是 +/-HHMM 格式，需要转换为 +/-HH:MM
            fixedStr = fixedStr.slice(0, -2) + ':' + fixedStr.slice(-2);
        }
    }
    return new Date(fixedStr);
}
// Issue 完成周期分析
const cycleTimeAnalysis = computed(() => {
    const closedWithDates = closedIssues.value.filter(issue => issue.resolutionDate && (issue.inProgressDate || issue.created));
    const cycleTimes = closedWithDates.map(issue => {
        // 优先使用 inProgressDate（状态变为 "2.0" 的时间），如果没有则使用 created
        const startDate = issue.inProgressDate || issue.created;
        const start = parseJiraDate(startDate);
        const resolved = parseJiraDate(issue.resolutionDate);
        const days = Math.floor((resolved.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));
        // 过滤掉负数（可能是数据异常）
        return days >= 0 ? days : 0;
    }).filter(days => days >= 0);
    if (cycleTimes.length === 0) {
        return {
            fastest: 0,
            average: 0,
            slowest: 0,
            byType: []
        };
    }
    const fastest = Math.min(...cycleTimes);
    const slowest = Math.max(...cycleTimes);
    const average = Math.round(cycleTimes.reduce((sum, time) => sum + time, 0) / cycleTimes.length);
    // 按类型统计
    const byType = {};
    closedWithDates.forEach((issue, index) => {
        const type = issue.issueType || issue.type || 'Unknown';
        if (!byType[type]) {
            byType[type] = { total: 0, count: 0 };
        }
        byType[type].total += cycleTimes[index];
        byType[type].count++;
    });
    const byTypeArray = Object.entries(byType).map(([type, data]) => ({
        type,
        avgDays: Math.round(data.total / data.count),
        count: data.count
    })).sort((a, b) => b.avgDays - a.avgDays);
    return {
        fastest,
        average,
        slowest,
        byType: byTypeArray
    };
});
const fastestCycleTime = computed(() => cycleTimeAnalysis.value.fastest !== undefined && cycleTimeAnalysis.value.fastest >= 0
    ? `${cycleTimeAnalysis.value.fastest}${t('productTrend.days') || '天'}`
    : '-');
const avgCycleTime = computed(() => cycleTimeAnalysis.value.average !== undefined && cycleTimeAnalysis.value.average >= 0
    ? `${cycleTimeAnalysis.value.average}${t('productTrend.days') || '天'}`
    : '-');
const slowestCycleTime = computed(() => cycleTimeAnalysis.value.slowest !== undefined && cycleTimeAnalysis.value.slowest >= 0
    ? `${cycleTimeAnalysis.value.slowest}${t('productTrend.days') || '天'}`
    : '-');
const cycleTimeByType = computed(() => cycleTimeAnalysis.value.byType);
// 计算各个周期时间范围的 issue 数量
const fastestIssueCount = computed(() => {
    const closedWithDates = closedIssues.value.filter(issue => issue.resolutionDate && (issue.inProgressDate || issue.created));
    if (closedWithDates.length === 0)
        return 0;
    const fastest = cycleTimeAnalysis.value.fastest;
    return closedWithDates.filter(issue => {
        const startDate = issue.inProgressDate || issue.created;
        const start = parseJiraDate(startDate);
        const resolved = parseJiraDate(issue.resolutionDate);
        const days = Math.floor((resolved.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));
        return days === fastest;
    }).length;
});
const averageIssueCount = computed(() => {
    const closedWithDates = closedIssues.value.filter(issue => issue.resolutionDate && (issue.inProgressDate || issue.created));
    return closedWithDates.length;
});
const slowestIssueCount = computed(() => {
    const closedWithDates = closedIssues.value.filter(issue => issue.resolutionDate && (issue.inProgressDate || issue.created));
    if (closedWithDates.length === 0)
        return 0;
    const slowest = cycleTimeAnalysis.value.slowest;
    return closedWithDates.filter(issue => {
        const startDate = issue.inProgressDate || issue.created;
        const start = parseJiraDate(startDate);
        const resolved = parseJiraDate(issue.resolutionDate);
        const days = Math.floor((resolved.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));
        return days === slowest;
    }).length;
});
// 格式化短日期
function formatShortDate(date) {
    return `${date.getMonth() + 1}/${date.getDate()}`;
}
// 获取 Jira Issue URL
function getJiraIssueUrl(issueKey) {
    return `https://${jiraConfig.value.domain}/browse/${issueKey}`;
}
// 显示周期时间详情
function showCycleTimeDetails(type) {
    const closedWithDates = closedIssues.value.filter(issue => issue.resolutionDate && (issue.inProgressDate || issue.created));
    // 计算每个 issue 的周期时间（与 cycleTimeAnalysis 保持一致）
    const issuesWithCycleTime = closedWithDates.map(issue => {
        // 优先使用 inProgressDate（状态变为 "2.0" 的时间），如果没有则使用 created
        const startDate = issue.inProgressDate || issue.created;
        const start = parseJiraDate(startDate);
        const resolved = parseJiraDate(issue.resolutionDate);
        const cycleTime = Math.floor((resolved.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));
        return {
            ...issue,
            cycleTime
        };
    }).filter(issue => issue.cycleTime >= 0); // 过滤掉无效的周期时间
    if (issuesWithCycleTime.length === 0) {
        return;
    }
    // 根据类型过滤和排序
    if (type === 'fastest') {
        dialogTitle.value = t('productTrend.fastestIssues') || '最快完成的 Issues';
        const fastest = Math.min(...issuesWithCycleTime.map(issue => issue.cycleTime));
        dialogIssues.value = issuesWithCycleTime.filter(issue => issue.cycleTime === fastest);
    }
    else if (type === 'slowest') {
        dialogTitle.value = t('productTrend.slowestIssues') || '最慢完成的 Issues';
        const slowest = Math.max(...issuesWithCycleTime.map(issue => issue.cycleTime));
        dialogIssues.value = issuesWithCycleTime.filter(issue => issue.cycleTime === slowest);
    }
    else {
        dialogTitle.value = t('productTrend.allIssues') || '所有已完成的 Issues';
        dialogIssues.value = issuesWithCycleTime.sort((a, b) => a.cycleTime - b.cycleTime);
    }
    showDialog.value = true;
}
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
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "p-6 border-b border-gray-200" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "flex items-center justify-between" },
});
__VLS_asFunctionalElement(__VLS_elements.h3, __VLS_elements.h3)({
    ...{ class: "text-lg font-semibold text-gray-900 flex items-center gap-2" },
});
(__VLS_ctx.t('productTrend.title') || '产品交付趋势');
// @ts-ignore
[t,];
__VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
    ...{ class: "text-sm font-normal text-gray-500" },
});
(__VLS_ctx.t('productTrend.subtitle') || '关注交付进度与节奏');
// @ts-ignore
[t,];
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
    ...{ class: "p-6 space-y-6" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "grid grid-cols-1 md:grid-cols-4 gap-4" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "bg-gradient-to-br from-green-50 to-green-100 rounded-lg p-4 border border-green-200" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "flex items-center justify-between mb-2" },
});
__VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
    ...{ class: "text-sm font-medium text-green-700" },
});
(__VLS_ctx.t('productTrend.completionRate') || '完成率');
// @ts-ignore
[t,];
__VLS_asFunctionalElement(__VLS_elements.svg, __VLS_elements.svg)({
    ...{ class: "w-5 h-5 text-green-600" },
    fill: "none",
    stroke: "currentColor",
    viewBox: "0 0 24 24",
});
__VLS_asFunctionalElement(__VLS_elements.path, __VLS_elements.path)({
    'stroke-linecap': "round",
    'stroke-linejoin': "round",
    'stroke-width': "2",
    d: "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z",
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "text-3xl font-bold text-green-600" },
});
(__VLS_ctx.completionRate);
// @ts-ignore
[completionRate,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "text-xs text-green-600 mt-1" },
});
(__VLS_ctx.closedIssues.length);
(__VLS_ctx.totalIssues);
(__VLS_ctx.t('productTrend.completed') || '已完成');
// @ts-ignore
[t, closedIssues, totalIssues,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "bg-gradient-to-br from-orange-50 to-orange-100 rounded-lg p-4 border border-orange-200" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "flex items-center justify-between mb-2" },
});
__VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
    ...{ class: "text-sm font-medium text-orange-700" },
});
(__VLS_ctx.t('productTrend.remaining') || '剩余任务');
// @ts-ignore
[t,];
__VLS_asFunctionalElement(__VLS_elements.svg, __VLS_elements.svg)({
    ...{ class: "w-5 h-5 text-orange-600" },
    fill: "none",
    stroke: "currentColor",
    viewBox: "0 0 24 24",
});
__VLS_asFunctionalElement(__VLS_elements.path, __VLS_elements.path)({
    'stroke-linecap': "round",
    'stroke-linejoin': "round",
    'stroke-width': "2",
    d: "M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z",
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "text-3xl font-bold text-orange-600" },
});
(__VLS_ctx.openIssues.length);
// @ts-ignore
[openIssues,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "text-xs text-orange-600 mt-1" },
});
(__VLS_ctx.t('productTrend.needsAttention') || '需要关注');
// @ts-ignore
[t,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: ([
            'rounded-lg p-4 border',
            __VLS_ctx.blockedIssues.length > 0
                ? 'bg-gradient-to-br from-red-50 to-red-100 border-red-200'
                : 'bg-gradient-to-br from-gray-50 to-gray-100 border-gray-200'
        ]) },
});
// @ts-ignore
[blockedIssues,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "flex items-center justify-between mb-2" },
});
__VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
    ...{ class: ([
            'text-sm font-medium',
            __VLS_ctx.blockedIssues.length > 0 ? 'text-red-700' : 'text-gray-700'
        ]) },
});
// @ts-ignore
[blockedIssues,];
(__VLS_ctx.t('productTrend.blocked') || '阻塞任务');
// @ts-ignore
[t,];
if (__VLS_ctx.blockedIssues.length > 0) {
    // @ts-ignore
    [blockedIssues,];
    __VLS_asFunctionalElement(__VLS_elements.svg, __VLS_elements.svg)({
        ...{ class: "w-5 h-5 text-red-600" },
        fill: "none",
        stroke: "currentColor",
        viewBox: "0 0 24 24",
    });
    __VLS_asFunctionalElement(__VLS_elements.path, __VLS_elements.path)({
        'stroke-linecap': "round",
        'stroke-linejoin': "round",
        'stroke-width': "2",
        d: "M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z",
    });
}
else {
    __VLS_asFunctionalElement(__VLS_elements.svg, __VLS_elements.svg)({
        ...{ class: "w-5 h-5 text-gray-600" },
        fill: "none",
        stroke: "currentColor",
        viewBox: "0 0 24 24",
    });
    __VLS_asFunctionalElement(__VLS_elements.path, __VLS_elements.path)({
        'stroke-linecap': "round",
        'stroke-linejoin': "round",
        'stroke-width': "2",
        d: "M5 13l4 4L19 7",
    });
}
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: ([
            'text-3xl font-bold',
            __VLS_ctx.blockedIssues.length > 0 ? 'text-red-600' : 'text-gray-600'
        ]) },
});
// @ts-ignore
[blockedIssues,];
(__VLS_ctx.blockedIssues.length);
// @ts-ignore
[blockedIssues,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: ([
            'text-xs mt-1',
            __VLS_ctx.blockedIssues.length > 0 ? 'text-red-600' : 'text-gray-600'
        ]) },
});
// @ts-ignore
[blockedIssues,];
(__VLS_ctx.blockedIssues.length > 0 ? __VLS_ctx.t('productTrend.urgentAction') : __VLS_ctx.t('productTrend.noBlocked') || '需紧急处理');
// @ts-ignore
[t, t, blockedIssues,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg p-4 border border-blue-200" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "flex items-center justify-between mb-2" },
});
__VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
    ...{ class: "text-sm font-medium text-blue-700" },
});
(__VLS_ctx.t('productTrend.avgCycleTime') || '平均周期');
// @ts-ignore
[t,];
__VLS_asFunctionalElement(__VLS_elements.svg, __VLS_elements.svg)({
    ...{ class: "w-5 h-5 text-blue-600" },
    fill: "none",
    stroke: "currentColor",
    viewBox: "0 0 24 24",
});
__VLS_asFunctionalElement(__VLS_elements.path, __VLS_elements.path)({
    'stroke-linecap': "round",
    'stroke-linejoin': "round",
    'stroke-width': "2",
    d: "M13 7h8m0 0v8m0-8l-8 8-4-4-6 6",
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "text-3xl font-bold text-blue-600" },
});
(__VLS_ctx.avgCycleTime);
// @ts-ignore
[avgCycleTime,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "grid grid-cols-1 lg:grid-cols-2 gap-6" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "border border-gray-200 rounded-lg p-4" },
});
__VLS_asFunctionalElement(__VLS_elements.h4, __VLS_elements.h4)({
    ...{ class: "text-sm font-semibold text-gray-900 mb-4 flex items-center gap-2" },
});
(__VLS_ctx.t('productTrend.statusDistribution') || '状态分布');
// @ts-ignore
[t,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "space-y-3" },
});
for (const [count, status] of __VLS_getVForSourceType((__VLS_ctx.statusDistribution))) {
    // @ts-ignore
    [statusDistribution,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        key: (status),
        ...{ class: "flex items-center gap-3" },
    });
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "flex-1" },
    });
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "flex items-center justify-between mb-1" },
    });
    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
        ...{ class: "text-sm font-medium text-gray-700" },
    });
    (status);
    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
        ...{ class: "text-sm text-gray-600" },
    });
    (count);
    (Math.round(count / __VLS_ctx.totalIssues * 100));
    // @ts-ignore
    [totalIssues,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "w-full bg-gray-200 rounded-full h-2" },
    });
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: (__VLS_ctx.getStatusBarColor(String(status))) },
        ...{ class: "h-2 rounded-full transition-all duration-500" },
        ...{ style: ({ width: `${(count / __VLS_ctx.totalIssues * 100)}%` }) },
    });
    // @ts-ignore
    [totalIssues, getStatusBarColor,];
}
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "border border-gray-200 rounded-lg p-4" },
});
__VLS_asFunctionalElement(__VLS_elements.h4, __VLS_elements.h4)({
    ...{ class: "text-sm font-semibold text-gray-900 mb-4 flex items-center gap-2" },
});
(__VLS_ctx.t('productTrend.stuckIssues') || '可能卡住的任务');
// @ts-ignore
[t,];
__VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
    ...{ class: "text-xs font-normal text-gray-500" },
});
(__VLS_ctx.t('productTrend.over7Days') || '超过7天未更新');
// @ts-ignore
[t,];
if (__VLS_ctx.stuckIssues.length === 0) {
    // @ts-ignore
    [stuckIssues,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "text-center py-6 text-gray-400" },
    });
    __VLS_asFunctionalElement(__VLS_elements.svg, __VLS_elements.svg)({
        ...{ class: "w-12 h-12 mx-auto mb-2 text-green-400" },
        fill: "none",
        stroke: "currentColor",
        viewBox: "0 0 24 24",
    });
    __VLS_asFunctionalElement(__VLS_elements.path, __VLS_elements.path)({
        'stroke-linecap': "round",
        'stroke-linejoin': "round",
        'stroke-width': "2",
        d: "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z",
    });
    __VLS_asFunctionalElement(__VLS_elements.p, __VLS_elements.p)({
        ...{ class: "text-sm" },
    });
    (__VLS_ctx.t('productTrend.noStuckIssues') || '无卡住的任务');
    // @ts-ignore
    [t,];
}
else {
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "space-y-2 max-h-64 overflow-y-auto" },
    });
    for (const [issue] of __VLS_getVForSourceType((__VLS_ctx.stuckIssues.slice(0, 5)))) {
        // @ts-ignore
        [stuckIssues,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            key: (issue.key),
            ...{ class: "p-3 bg-yellow-50 border border-yellow-200 rounded-lg hover:bg-yellow-100 transition-colors" },
        });
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "flex items-start justify-between gap-2" },
        });
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "flex-1 min-w-0" },
        });
        __VLS_asFunctionalElement(__VLS_elements.a, __VLS_elements.a)({
            href: (__VLS_ctx.getJiraIssueUrl(issue.key)),
            target: "_blank",
            ...{ class: "text-sm font-medium text-blue-600 hover:underline" },
        });
        // @ts-ignore
        [getJiraIssueUrl,];
        (issue.key);
        __VLS_asFunctionalElement(__VLS_elements.p, __VLS_elements.p)({
            ...{ class: "text-xs text-gray-600 mt-1 line-clamp-2" },
        });
        (issue.summary);
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "flex items-center gap-2 mt-2" },
        });
        __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
            ...{ class: "px-2 py-0.5 bg-yellow-200 text-yellow-800 text-xs rounded" },
        });
        (issue.status);
        __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
            ...{ class: "text-xs text-gray-500" },
        });
        (__VLS_ctx.getDaysStuck(issue));
        (__VLS_ctx.t('productTrend.daysStuck') || '天未更新');
        // @ts-ignore
        [t, getDaysStuck,];
    }
    if (__VLS_ctx.stuckIssues.length > 5) {
        // @ts-ignore
        [stuckIssues,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-center pt-2" },
        });
        __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
            ...{ class: "text-xs text-gray-500" },
        });
        (__VLS_ctx.t('productTrend.andMore') || '还有');
        (__VLS_ctx.stuckIssues.length - 5);
        (__VLS_ctx.t('productTrend.moreIssues') || '个');
        // @ts-ignore
        [t, t, stuckIssues,];
    }
}
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "border border-gray-200 rounded-lg p-4" },
});
__VLS_asFunctionalElement(__VLS_elements.h4, __VLS_elements.h4)({
    ...{ class: "text-sm font-semibold text-gray-900 mb-4 flex items-center gap-2" },
});
(__VLS_ctx.t('productTrend.dailyCommitTrend') || '每日提交趋势');
// @ts-ignore
[t,];
__VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
    ...{ class: "text-xs font-normal text-gray-500" },
});
(__VLS_ctx.t('productTrend.healthCheck') || '开发节奏健康度检查');
// @ts-ignore
[t,];
if (!__VLS_ctx.isVersionCompleted) {
    // @ts-ignore
    [isVersionCompleted,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "mb-4 p-3 rounded-lg" },
        ...{ class: (__VLS_ctx.commitHealthClass) },
    });
    // @ts-ignore
    [commitHealthClass,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "flex items-start gap-2" },
    });
    __VLS_asFunctionalElement(__VLS_elements.svg, __VLS_elements.svg)({
        ...{ class: "w-5 h-5 flex-shrink-0 mt-0.5" },
        ...{ class: (__VLS_ctx.commitHealthIconClass) },
        fill: "none",
        stroke: "currentColor",
        viewBox: "0 0 24 24",
    });
    // @ts-ignore
    [commitHealthIconClass,];
    __VLS_asFunctionalElement(__VLS_elements.path, __VLS_elements.path)({
        'stroke-linecap': "round",
        'stroke-linejoin': "round",
        'stroke-width': "2",
        d: (__VLS_ctx.commitHealthIcon),
    });
    // @ts-ignore
    [commitHealthIcon,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "flex-1" },
    });
    __VLS_asFunctionalElement(__VLS_elements.p, __VLS_elements.p)({
        ...{ class: "text-sm font-medium" },
        ...{ class: (__VLS_ctx.commitHealthTextClass) },
    });
    // @ts-ignore
    [commitHealthTextClass,];
    (__VLS_ctx.commitHealthTitle);
    // @ts-ignore
    [commitHealthTitle,];
    __VLS_asFunctionalElement(__VLS_elements.p, __VLS_elements.p)({
        ...{ class: "text-xs mt-1" },
        ...{ class: (__VLS_ctx.commitHealthTextClass) },
    });
    // @ts-ignore
    [commitHealthTextClass,];
    (__VLS_ctx.commitHealthMessage);
    // @ts-ignore
    [commitHealthMessage,];
}
if (__VLS_ctx.isVersionCompleted) {
    // @ts-ignore
    [isVersionCompleted,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "mb-4 p-3 rounded-lg bg-gray-50 border border-gray-200" },
    });
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "flex items-start gap-2" },
    });
    __VLS_asFunctionalElement(__VLS_elements.svg, __VLS_elements.svg)({
        ...{ class: "w-5 h-5 flex-shrink-0 mt-0.5 text-gray-600" },
        fill: "none",
        stroke: "currentColor",
        viewBox: "0 0 24 24",
    });
    __VLS_asFunctionalElement(__VLS_elements.path, __VLS_elements.path)({
        'stroke-linecap': "round",
        'stroke-linejoin': "round",
        'stroke-width': "2",
        d: "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z",
    });
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "flex-1" },
    });
    __VLS_asFunctionalElement(__VLS_elements.p, __VLS_elements.p)({
        ...{ class: "text-sm font-medium text-gray-700" },
    });
    (__VLS_ctx.t('productTrend.versionCompleted') || '✅ 版本已完成');
    // @ts-ignore
    [t,];
    __VLS_asFunctionalElement(__VLS_elements.p, __VLS_elements.p)({
        ...{ class: "text-xs mt-1 text-gray-600" },
    });
    (__VLS_ctx.t('productTrend.versionCompletedMsg') || '所有 issues 已关闭，以下为历史提交记录');
    // @ts-ignore
    [t,];
}
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "space-y-2" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "w-full h-32 relative" },
});
__VLS_asFunctionalElement(__VLS_elements.svg, __VLS_elements.svg)({
    ...{ class: "w-full h-full" },
    viewBox: "0 0 800 120",
    preserveAspectRatio: "none",
});
for (const [i] of __VLS_getVForSourceType((5))) {
    __VLS_asFunctionalElement(__VLS_elements.line)({
        key: (`grid-${i}`),
        x1: "0",
        y1: (i * 24),
        x2: "800",
        y2: (i * 24),
        stroke: "#e5e7eb",
        'stroke-width': "0.5",
    });
}
__VLS_asFunctionalElement(__VLS_elements.polyline)({
    points: (__VLS_ctx.lineChartPoints),
    fill: "none",
    stroke: "#3b82f6",
    'stroke-width': "2",
    'stroke-linejoin': "round",
});
// @ts-ignore
[lineChartPoints,];
__VLS_asFunctionalElement(__VLS_elements.polygon)({
    points: (__VLS_ctx.areaChartPoints),
    fill: "url(#gradient)",
    opacity: "0.3",
});
// @ts-ignore
[areaChartPoints,];
for (const [point, index] of __VLS_getVForSourceType((__VLS_ctx.dailyCommitData))) {
    // @ts-ignore
    [dailyCommitData,];
    __VLS_asFunctionalElement(__VLS_elements.circle, __VLS_elements.circle)({
        key: (index),
        cx: (__VLS_ctx.getPointX(index)),
        cy: (__VLS_ctx.getPointY(point.count)),
        r: "3",
        fill: (point.count > 0 ? '#3b82f6' : '#d1d5db'),
        ...{ class: "cursor-pointer" },
    });
    // @ts-ignore
    [getPointX, getPointY,];
    __VLS_asFunctionalElement(__VLS_elements.title, __VLS_elements.title)({});
    (__VLS_ctx.formatShortDate(point.date));
    (point.count);
    // @ts-ignore
    [formatShortDate,];
}
__VLS_asFunctionalElement(__VLS_elements.defs, __VLS_elements.defs)({});
__VLS_asFunctionalElement(__VLS_elements.linearGradient, __VLS_elements.linearGradient)({
    id: "gradient",
    x1: "0%",
    y1: "0%",
    x2: "0%",
    y2: "100%",
});
__VLS_asFunctionalElement(__VLS_elements.stop)({
    offset: "0%",
    ...{ style: {} },
});
__VLS_asFunctionalElement(__VLS_elements.stop)({
    offset: "100%",
    ...{ style: {} },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "flex justify-between text-xs text-gray-500 px-1" },
});
__VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
(__VLS_ctx.dailyCommitData.length > 0 ? __VLS_ctx.formatShortDate(__VLS_ctx.dailyCommitData[0].date) : '');
// @ts-ignore
[dailyCommitData, dailyCommitData, formatShortDate,];
if (__VLS_ctx.dailyCommitData.length > 7) {
    // @ts-ignore
    [dailyCommitData,];
    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
    (__VLS_ctx.dailyCommitData.length > 7 ? __VLS_ctx.formatShortDate(__VLS_ctx.dailyCommitData[Math.floor(__VLS_ctx.dailyCommitData.length / 2)].date) : '');
    // @ts-ignore
    [dailyCommitData, dailyCommitData, dailyCommitData, formatShortDate,];
}
__VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
(__VLS_ctx.dailyCommitData.length > 0 ? __VLS_ctx.formatShortDate(__VLS_ctx.dailyCommitData[__VLS_ctx.dailyCommitData.length - 1].date) : '');
// @ts-ignore
[dailyCommitData, dailyCommitData, dailyCommitData, formatShortDate,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "mt-4 pt-4 border-t border-gray-200 grid grid-cols-3 gap-4 text-center" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "text-lg font-bold text-gray-900" },
});
(__VLS_ctx.totalCommitsInPeriod);
// @ts-ignore
[totalCommitsInPeriod,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "text-xs text-gray-500" },
});
(__VLS_ctx.t('productTrend.totalCommits') || '总提交数');
// @ts-ignore
[t,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "text-lg font-bold text-gray-900" },
});
(__VLS_ctx.avgCommitsPerDay);
// @ts-ignore
[avgCommitsPerDay,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "text-xs text-gray-500" },
});
(__VLS_ctx.t('productTrend.avgPerDay') || '日均提交');
// @ts-ignore
[t,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "text-lg font-bold text-gray-900" },
});
(__VLS_ctx.activeDays);
// @ts-ignore
[activeDays,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "text-xs text-gray-500" },
});
(__VLS_ctx.t('productTrend.activeDays') || '活跃天数');
// @ts-ignore
[t,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "border border-gray-200 rounded-lg p-4" },
});
__VLS_asFunctionalElement(__VLS_elements.h4, __VLS_elements.h4)({
    ...{ class: "text-sm font-semibold text-gray-900 mb-4 flex items-center gap-2" },
});
(__VLS_ctx.t('productTrend.cycleTimeAnalysis') || 'Issue 完成周期分析');
// @ts-ignore
[t,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "grid grid-cols-1 md:grid-cols-3 gap-4 mb-4" },
});
__VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
    ...{ onClick: (...[$event]) => {
            __VLS_ctx.showCycleTimeDetails('fastest');
            // @ts-ignore
            [showCycleTimeDetails,];
        } },
    ...{ class: "text-center p-3 bg-green-50 rounded-lg border border-green-200 hover:bg-green-100 transition-colors cursor-pointer" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "text-2xl font-bold text-green-600" },
});
(__VLS_ctx.fastestCycleTime);
// @ts-ignore
[fastestCycleTime,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "text-xs text-green-700 mt-1" },
});
(__VLS_ctx.t('productTrend.fastest') || '最快');
// @ts-ignore
[t,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "text-xs text-green-600 mt-1 font-medium" },
});
(__VLS_ctx.fastestIssueCount);
(__VLS_ctx.t('productTrend.issues') || 'issues');
// @ts-ignore
[t, fastestIssueCount,];
__VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
    ...{ onClick: (...[$event]) => {
            __VLS_ctx.showCycleTimeDetails('average');
            // @ts-ignore
            [showCycleTimeDetails,];
        } },
    ...{ class: "text-center p-3 bg-blue-50 rounded-lg border border-blue-200 hover:bg-blue-100 transition-colors cursor-pointer" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "text-2xl font-bold text-blue-600" },
});
(__VLS_ctx.avgCycleTime);
// @ts-ignore
[avgCycleTime,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "text-xs text-blue-700 mt-1" },
});
(__VLS_ctx.t('productTrend.average') || '平均');
// @ts-ignore
[t,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "text-xs text-blue-600 mt-1 font-medium" },
});
(__VLS_ctx.averageIssueCount);
(__VLS_ctx.t('productTrend.issues') || 'issues');
// @ts-ignore
[t, averageIssueCount,];
__VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
    ...{ onClick: (...[$event]) => {
            __VLS_ctx.showCycleTimeDetails('slowest');
            // @ts-ignore
            [showCycleTimeDetails,];
        } },
    ...{ class: "text-center p-3 bg-orange-50 rounded-lg border border-orange-200 hover:bg-orange-100 transition-colors cursor-pointer" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "text-2xl font-bold text-orange-600" },
});
(__VLS_ctx.slowestCycleTime);
// @ts-ignore
[slowestCycleTime,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "text-xs text-orange-700 mt-1" },
});
(__VLS_ctx.t('productTrend.slowest') || '最慢');
// @ts-ignore
[t,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "text-xs text-orange-600 mt-1 font-medium" },
});
(__VLS_ctx.slowestIssueCount);
(__VLS_ctx.t('productTrend.issues') || 'issues');
// @ts-ignore
[t, slowestIssueCount,];
if (__VLS_ctx.cycleTimeByType.length > 0) {
    // @ts-ignore
    [cycleTimeByType,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "space-y-3" },
    });
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "text-xs font-medium text-gray-700 mb-2" },
    });
    (__VLS_ctx.t('productTrend.byIssueType') || '按 Issue 类型');
    // @ts-ignore
    [t,];
    for (const [item] of __VLS_getVForSourceType((__VLS_ctx.cycleTimeByType))) {
        // @ts-ignore
        [cycleTimeByType,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            key: (item.type),
            ...{ class: "flex items-center justify-between p-2 bg-gray-50 rounded" },
        });
        __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
            ...{ class: "text-sm text-gray-700" },
        });
        (item.type);
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "flex items-center gap-2" },
        });
        __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
            ...{ class: "text-sm font-medium text-gray-900" },
        });
        (item.avgDays);
        (__VLS_ctx.t('productTrend.days') || '天');
        // @ts-ignore
        [t,];
        __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
            ...{ class: "text-xs text-gray-500" },
        });
        (item.count);
    }
}
if (__VLS_ctx.showDialog) {
    // @ts-ignore
    [showDialog,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ onClick: (...[$event]) => {
                if (!(__VLS_ctx.showDialog))
                    return;
                __VLS_ctx.showDialog = false;
                // @ts-ignore
                [showDialog,];
            } },
        ...{ class: "fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" },
    });
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ onClick: () => { } },
        ...{ class: "bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[80vh] overflow-hidden" },
    });
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "p-4 border-b border-gray-200 flex items-center justify-between" },
    });
    __VLS_asFunctionalElement(__VLS_elements.h3, __VLS_elements.h3)({
        ...{ class: "text-lg font-semibold text-gray-900" },
    });
    (__VLS_ctx.dialogTitle);
    // @ts-ignore
    [dialogTitle,];
    __VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
        ...{ onClick: (...[$event]) => {
                if (!(__VLS_ctx.showDialog))
                    return;
                __VLS_ctx.showDialog = false;
                // @ts-ignore
                [showDialog,];
            } },
        ...{ class: "text-gray-400 hover:text-gray-600" },
    });
    __VLS_asFunctionalElement(__VLS_elements.svg, __VLS_elements.svg)({
        ...{ class: "w-6 h-6" },
        fill: "none",
        stroke: "currentColor",
        viewBox: "0 0 24 24",
    });
    __VLS_asFunctionalElement(__VLS_elements.path, __VLS_elements.path)({
        'stroke-linecap': "round",
        'stroke-linejoin': "round",
        'stroke-width': "2",
        d: "M6 18L18 6M6 6l12 12",
    });
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "p-4 overflow-y-auto max-h-[calc(80vh-80px)]" },
    });
    if (__VLS_ctx.dialogIssues.length === 0) {
        // @ts-ignore
        [dialogIssues,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-center py-8 text-gray-500" },
        });
    }
    else {
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "space-y-2" },
        });
        for (const [issue] of __VLS_getVForSourceType((__VLS_ctx.dialogIssues))) {
            // @ts-ignore
            [dialogIssues,];
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                key: (issue.key),
                ...{ class: "p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors" },
            });
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ class: "flex items-start justify-between gap-3" },
            });
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ class: "flex-1" },
            });
            __VLS_asFunctionalElement(__VLS_elements.a, __VLS_elements.a)({
                href: (__VLS_ctx.getJiraIssueUrl(issue.key)),
                target: "_blank",
                ...{ class: "text-sm font-medium text-blue-600 hover:text-blue-800 hover:underline" },
            });
            // @ts-ignore
            [getJiraIssueUrl,];
            (issue.key);
            __VLS_asFunctionalElement(__VLS_elements.p, __VLS_elements.p)({
                ...{ class: "text-sm text-gray-700 mt-1" },
            });
            (issue.summary);
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ class: "flex items-center gap-2 mt-2" },
            });
            __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
                ...{ class: "px-2 py-0.5 bg-green-200 text-green-800 text-xs rounded" },
            });
            (issue.status);
            __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
                ...{ class: "text-xs text-gray-500" },
            });
            (issue.cycleTime);
            (__VLS_ctx.t('productTrend.days') || '天');
            // @ts-ignore
            [t,];
        }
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
/** @type {__VLS_StyleScopedClasses['font-normal']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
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
/** @type {__VLS_StyleScopedClasses['space-y-6']} */ ;
/** @type {__VLS_StyleScopedClasses['grid']} */ ;
/** @type {__VLS_StyleScopedClasses['grid-cols-1']} */ ;
/** @type {__VLS_StyleScopedClasses['md:grid-cols-4']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-4']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-gradient-to-br']} */ ;
/** @type {__VLS_StyleScopedClasses['from-green-50']} */ ;
/** @type {__VLS_StyleScopedClasses['to-green-100']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['p-4']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-green-200']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['justify-between']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['text-green-700']} */ ;
/** @type {__VLS_StyleScopedClasses['w-5']} */ ;
/** @type {__VLS_StyleScopedClasses['h-5']} */ ;
/** @type {__VLS_StyleScopedClasses['text-green-600']} */ ;
/** @type {__VLS_StyleScopedClasses['text-3xl']} */ ;
/** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-green-600']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-green-600']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-1']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-gradient-to-br']} */ ;
/** @type {__VLS_StyleScopedClasses['from-orange-50']} */ ;
/** @type {__VLS_StyleScopedClasses['to-orange-100']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['p-4']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-orange-200']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['justify-between']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['text-orange-700']} */ ;
/** @type {__VLS_StyleScopedClasses['w-5']} */ ;
/** @type {__VLS_StyleScopedClasses['h-5']} */ ;
/** @type {__VLS_StyleScopedClasses['text-orange-600']} */ ;
/** @type {__VLS_StyleScopedClasses['text-3xl']} */ ;
/** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-orange-600']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-orange-600']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-1']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['p-4']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['justify-between']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['w-5']} */ ;
/** @type {__VLS_StyleScopedClasses['h-5']} */ ;
/** @type {__VLS_StyleScopedClasses['text-red-600']} */ ;
/** @type {__VLS_StyleScopedClasses['w-5']} */ ;
/** @type {__VLS_StyleScopedClasses['h-5']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-600']} */ ;
/** @type {__VLS_StyleScopedClasses['text-3xl']} */ ;
/** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-1']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-gradient-to-br']} */ ;
/** @type {__VLS_StyleScopedClasses['from-blue-50']} */ ;
/** @type {__VLS_StyleScopedClasses['to-blue-100']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['p-4']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-blue-200']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['justify-between']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-700']} */ ;
/** @type {__VLS_StyleScopedClasses['w-5']} */ ;
/** @type {__VLS_StyleScopedClasses['h-5']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['text-3xl']} */ ;
/** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['grid']} */ ;
/** @type {__VLS_StyleScopedClasses['grid-cols-1']} */ ;
/** @type {__VLS_StyleScopedClasses['lg:grid-cols-2']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-6']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-200']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['p-4']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-4']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-3']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-3']} */ ;
/** @type {__VLS_StyleScopedClasses['flex-1']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['justify-between']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-700']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-600']} */ ;
/** @type {__VLS_StyleScopedClasses['w-full']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-gray-200']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-full']} */ ;
/** @type {__VLS_StyleScopedClasses['h-2']} */ ;
/** @type {__VLS_StyleScopedClasses['h-2']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-full']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-all']} */ ;
/** @type {__VLS_StyleScopedClasses['duration-500']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-200']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['p-4']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-4']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['font-normal']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
/** @type {__VLS_StyleScopedClasses['text-center']} */ ;
/** @type {__VLS_StyleScopedClasses['py-6']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-400']} */ ;
/** @type {__VLS_StyleScopedClasses['w-12']} */ ;
/** @type {__VLS_StyleScopedClasses['h-12']} */ ;
/** @type {__VLS_StyleScopedClasses['mx-auto']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-green-400']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-2']} */ ;
/** @type {__VLS_StyleScopedClasses['max-h-64']} */ ;
/** @type {__VLS_StyleScopedClasses['overflow-y-auto']} */ ;
/** @type {__VLS_StyleScopedClasses['p-3']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-yellow-50']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-yellow-200']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:bg-yellow-100']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-colors']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-start']} */ ;
/** @type {__VLS_StyleScopedClasses['justify-between']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
/** @type {__VLS_StyleScopedClasses['flex-1']} */ ;
/** @type {__VLS_StyleScopedClasses['min-w-0']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:underline']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-600']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-1']} */ ;
/** @type {__VLS_StyleScopedClasses['line-clamp-2']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-2']} */ ;
/** @type {__VLS_StyleScopedClasses['px-2']} */ ;
/** @type {__VLS_StyleScopedClasses['py-0.5']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-yellow-200']} */ ;
/** @type {__VLS_StyleScopedClasses['text-yellow-800']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
/** @type {__VLS_StyleScopedClasses['text-center']} */ ;
/** @type {__VLS_StyleScopedClasses['pt-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-200']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['p-4']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-4']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['font-normal']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-4']} */ ;
/** @type {__VLS_StyleScopedClasses['p-3']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-start']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
/** @type {__VLS_StyleScopedClasses['w-5']} */ ;
/** @type {__VLS_StyleScopedClasses['h-5']} */ ;
/** @type {__VLS_StyleScopedClasses['flex-shrink-0']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-0.5']} */ ;
/** @type {__VLS_StyleScopedClasses['flex-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-1']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-4']} */ ;
/** @type {__VLS_StyleScopedClasses['p-3']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-gray-50']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-200']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-start']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
/** @type {__VLS_StyleScopedClasses['w-5']} */ ;
/** @type {__VLS_StyleScopedClasses['h-5']} */ ;
/** @type {__VLS_StyleScopedClasses['flex-shrink-0']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-0.5']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-600']} */ ;
/** @type {__VLS_StyleScopedClasses['flex-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-700']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-600']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-2']} */ ;
/** @type {__VLS_StyleScopedClasses['w-full']} */ ;
/** @type {__VLS_StyleScopedClasses['h-32']} */ ;
/** @type {__VLS_StyleScopedClasses['relative']} */ ;
/** @type {__VLS_StyleScopedClasses['w-full']} */ ;
/** @type {__VLS_StyleScopedClasses['h-full']} */ ;
/** @type {__VLS_StyleScopedClasses['cursor-pointer']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['justify-between']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
/** @type {__VLS_StyleScopedClasses['px-1']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-4']} */ ;
/** @type {__VLS_StyleScopedClasses['pt-4']} */ ;
/** @type {__VLS_StyleScopedClasses['border-t']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-200']} */ ;
/** @type {__VLS_StyleScopedClasses['grid']} */ ;
/** @type {__VLS_StyleScopedClasses['grid-cols-3']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-4']} */ ;
/** @type {__VLS_StyleScopedClasses['text-center']} */ ;
/** @type {__VLS_StyleScopedClasses['text-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
/** @type {__VLS_StyleScopedClasses['text-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
/** @type {__VLS_StyleScopedClasses['text-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-200']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['p-4']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-4']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
/** @type {__VLS_StyleScopedClasses['grid']} */ ;
/** @type {__VLS_StyleScopedClasses['grid-cols-1']} */ ;
/** @type {__VLS_StyleScopedClasses['md:grid-cols-3']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-4']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-4']} */ ;
/** @type {__VLS_StyleScopedClasses['text-center']} */ ;
/** @type {__VLS_StyleScopedClasses['p-3']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-green-50']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-green-200']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:bg-green-100']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-colors']} */ ;
/** @type {__VLS_StyleScopedClasses['cursor-pointer']} */ ;
/** @type {__VLS_StyleScopedClasses['text-2xl']} */ ;
/** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-green-600']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-green-700']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-green-600']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-1']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['text-center']} */ ;
/** @type {__VLS_StyleScopedClasses['p-3']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-blue-50']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-blue-200']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:bg-blue-100']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-colors']} */ ;
/** @type {__VLS_StyleScopedClasses['cursor-pointer']} */ ;
/** @type {__VLS_StyleScopedClasses['text-2xl']} */ ;
/** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-700']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-1']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['text-center']} */ ;
/** @type {__VLS_StyleScopedClasses['p-3']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-orange-50']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-orange-200']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:bg-orange-100']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-colors']} */ ;
/** @type {__VLS_StyleScopedClasses['cursor-pointer']} */ ;
/** @type {__VLS_StyleScopedClasses['text-2xl']} */ ;
/** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-orange-600']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-orange-700']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-orange-600']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-1']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-3']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-700']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-2']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['justify-between']} */ ;
/** @type {__VLS_StyleScopedClasses['p-2']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-gray-50']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-700']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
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
/** @type {__VLS_StyleScopedClasses['max-w-2xl']} */ ;
/** @type {__VLS_StyleScopedClasses['w-full']} */ ;
/** @type {__VLS_StyleScopedClasses['mx-4']} */ ;
/** @type {__VLS_StyleScopedClasses['max-h-[80vh]']} */ ;
/** @type {__VLS_StyleScopedClasses['overflow-hidden']} */ ;
/** @type {__VLS_StyleScopedClasses['p-4']} */ ;
/** @type {__VLS_StyleScopedClasses['border-b']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-200']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['justify-between']} */ ;
/** @type {__VLS_StyleScopedClasses['text-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-400']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:text-gray-600']} */ ;
/** @type {__VLS_StyleScopedClasses['w-6']} */ ;
/** @type {__VLS_StyleScopedClasses['h-6']} */ ;
/** @type {__VLS_StyleScopedClasses['p-4']} */ ;
/** @type {__VLS_StyleScopedClasses['overflow-y-auto']} */ ;
/** @type {__VLS_StyleScopedClasses['max-h-[calc(80vh-80px)]']} */ ;
/** @type {__VLS_StyleScopedClasses['text-center']} */ ;
/** @type {__VLS_StyleScopedClasses['py-8']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-2']} */ ;
/** @type {__VLS_StyleScopedClasses['p-3']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-gray-50']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:bg-gray-100']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-colors']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-start']} */ ;
/** @type {__VLS_StyleScopedClasses['justify-between']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-3']} */ ;
/** @type {__VLS_StyleScopedClasses['flex-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:text-blue-800']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:underline']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-700']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-1']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-2']} */ ;
/** @type {__VLS_StyleScopedClasses['px-2']} */ ;
/** @type {__VLS_StyleScopedClasses['py-0.5']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-green-200']} */ ;
/** @type {__VLS_StyleScopedClasses['text-green-800']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
var __VLS_dollars;
const __VLS_self = (await import('vue')).defineComponent({
    setup: () => ({
        t: t,
        showDialog: showDialog,
        dialogTitle: dialogTitle,
        dialogIssues: dialogIssues,
        totalIssues: totalIssues,
        closedIssues: closedIssues,
        openIssues: openIssues,
        blockedIssues: blockedIssues,
        isVersionCompleted: isVersionCompleted,
        completionRate: completionRate,
        statusDistribution: statusDistribution,
        getStatusBarColor: getStatusBarColor,
        stuckIssues: stuckIssues,
        getDaysStuck: getDaysStuck,
        dailyCommitData: dailyCommitData,
        totalCommitsInPeriod: totalCommitsInPeriod,
        avgCommitsPerDay: avgCommitsPerDay,
        activeDays: activeDays,
        commitHealthClass: commitHealthClass,
        commitHealthIconClass: commitHealthIconClass,
        commitHealthIcon: commitHealthIcon,
        commitHealthTextClass: commitHealthTextClass,
        commitHealthTitle: commitHealthTitle,
        commitHealthMessage: commitHealthMessage,
        getPointX: getPointX,
        getPointY: getPointY,
        lineChartPoints: lineChartPoints,
        areaChartPoints: areaChartPoints,
        fastestCycleTime: fastestCycleTime,
        avgCycleTime: avgCycleTime,
        slowestCycleTime: slowestCycleTime,
        cycleTimeByType: cycleTimeByType,
        fastestIssueCount: fastestIssueCount,
        averageIssueCount: averageIssueCount,
        slowestIssueCount: slowestIssueCount,
        formatShortDate: formatShortDate,
        getJiraIssueUrl: getJiraIssueUrl,
        showCycleTimeDetails: showCycleTimeDetails,
    }),
    __typeProps: {},
});
export default (await import('vue')).defineComponent({
    __typeProps: {},
});
; /* PartiallyEnd: #4569/main.vue */
//# sourceMappingURL=ProductTrendPreview.vue.js.map