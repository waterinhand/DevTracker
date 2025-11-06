// 是否允许生成报告（至少选中一个仓库）
import { nextTick, onMounted, ref, watch, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import RepositoryManager from '../components/report/RepositoryManager.vue';
import TechnicalReportPreview from '../components/report/TechnicalReportPreview.vue';
import TrendPreview from '../components/report/TrendPreview.vue';
import { useGitHub } from '../composables/useGitHub';
import { useJira } from '../composables/useJira';
import { useMatching } from '../composables/useMatching';
import { useRepositoryStorage } from '../composables/useRepositoryStorage';
const { t, locale } = useI18n();
// 独立缓存相关变量声明
const filterMode = ref('time');
const fixVersion = ref('');
// 监听 chrome.storage.local 的 locale 变化，实现多页面语言同步
if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get(['locale'], (result) => {
        if (result.locale && (result.locale === 'en' || result.locale === 'zh')) {
            locale.value = result.locale;
        }
    });
    chrome.storage.onChanged?.addListener(async (changes) => {
        if (changes.locale && changes.locale.newValue) {
            locale.value = changes.locale.newValue;
        }
        // 监听 GitHub 和 Jira 配置变化
        if (changes.githubToken || changes.githubUrl || changes.githubOwner || changes.githubRepo) {
            await loadGitHubConfig();
        }
        if (changes.jiraToken || changes.jiraUrl || changes.jiraEmail) {
            await loadJiraConfig();
        }
    });
}
// 获取时间范围（quick/custom）
const getDateRange = () => {
    if (timeMode.value === 'quick') {
        const endDate = new Date();
        const startDate = new Date();
        startDate.setDate(endDate.getDate() - quickDays.value + 1);
        return { startDate, endDate };
    }
    else {
        const startDate = customStartDate.value ? new Date(customStartDate.value) : new Date();
        const endDate = customEndDate.value ? new Date(customEndDate.value) : new Date();
        return { startDate, endDate };
    }
};
// 格式化时间区间（quick模式下显示最近N天日期范围，custom模式下显示自定义日期）
const formatDateRange = (days) => {
    if (timeMode.value === 'quick') {
        const { startDate, endDate } = getDateRange();
        return `${startDate.toLocaleDateString()} ~ ${endDate.toLocaleDateString()}`;
    }
    else {
        if (customStartDate.value && customEndDate.value) {
            return `${customStartDate.value} ~ ${customEndDate.value}`;
        }
        else {
            return '未设置';
        }
    }
};
// 报告区ref
const reportSection = ref(null);
const unmatchedSection = ref(null);
const jiraSection = ref(null);
const matchingSection = ref(null);
// 尝试导入真正的Atlaskit渲染器
let ReactDOMRenderer = null;
let Renderer = null;
// 时间配置
const timeMode = ref('quick');
const quickDays = ref(7);
const customStartDate = ref('');
const customEndDate = ref('');
// 报告数据
const reportData = ref(null);
const isGenerating = ref(false);
const projectIconUrl = chrome.runtime.getURL('icons/project.svg');
const message = ref('');
const messageType = ref('info');
const lastSearchConditions = ref(null);
// 检查搜索条件是否变化
const hasSearchConditionsChanged = computed(() => {
    // 如果还没有生成过报告或没有记录上次的搜索条件，则不显示变化提示
    if (!lastSearchConditions.value || !reportData.value)
        return false;
    const { startDate, endDate } = getDateRange();
    // 只比较日期部分，忽略时间
    const currentStart = startDate.toDateString();
    const currentEnd = endDate.toDateString();
    const currentRepos = [...selectedRepos.value].sort();
    const lastRepos = [...lastSearchConditions.value.repositories].sort();
    const timeChanged = currentStart !== lastSearchConditions.value.timeRange.start ||
        currentEnd !== lastSearchConditions.value.timeRange.end;
    const reposChanged = currentRepos.length !== lastRepos.length ||
        currentRepos.some((repo, idx) => repo !== lastRepos[idx]);
    return timeChanged || reposChanged;
});
// 更新最后搜索条件
const updateLastSearchConditions = () => {
    const { startDate, endDate } = getDateRange();
    lastSearchConditions.value = {
        timeRange: {
            start: startDate.toDateString(),
            end: endDate.toDateString()
        },
        repositories: [...selectedRepos.value]
    };
};
// 错误日志
const errorLogs = ref([]);
// UI 状态
const showMatchedCommits = ref(false);
const showRelatedIssues = ref(false);
const showConnectionTest = ref(false);
// 折叠状态
const expandedSections = ref({
    overview: false,
    unmatched: false,
    matching: false,
    jiraIssues: false // 默认全部收起
});
// 预览格式
const selectedPreviewFormat = ref('jira');
const previewFormats = [
    { key: 'jira', label: 'Jira' },
    { key: 'html', label: 'HTML' },
    { key: 'simple', label: '简洁格式' },
    { key: 'markdown', label: 'Markdown' },
    { key: 'json', label: 'JSON' }
];
// 独立的进度/报告加载状态
const isGeneratingProgress = ref(false);
const isGeneratingReport = ref(false);
const isGeneratingTrend = ref(false);
const isGeneratingAISummary = ref(false);
// 订阅状态
const hasSubscription = ref(false);
const showUpgradeDialog = ref(false);
// AI Summary 相关
const aiSummaryContent = ref('');
const showAISummaryPreview = ref(false);
// 进度数据（如有）
const progressData = ref(null);
// GitHub 相关
const { commits, isTestingGitHub, githubTestResult, githubConfig, loadGitHubConfig, saveGitHubConfig, testGitHubConnection, fetchCommits } = useGitHub();
// Jira 相关
const { jiraIssues, isTestingJira, jiraTestResult, jiraConfig, loadJiraConfig, testJiraConnection, searchJiraIssues, getJiraIssueUrl } = useJira();
// 智能匹配
const { performSmartMatching } = useMatching();
// 仓库存储相关
const { selectedRepos, isLoading: repoIsLoading, lastError: repoError, addRepository, toggleRepository, removeRepository, loadRepositoriesFromStorage } = useRepositoryStorage();
// 新增仓库输入
const newRepoUrl = ref('');
// 仓库操作消息
const repoMessage = ref('');
const repoMessageType = ref('info');
const showRepoMessage = ref(false);
// 控制预览组件显示
const showTechnicalPreview = ref(true);
const showReleaseNotePreview = ref(false);
const showTrendPreview = ref(false);
// 持久化所有预览状态
watch([showTechnicalPreview, showReleaseNotePreview, showTrendPreview], ([tech, release, trend]) => {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set({
            developerShowTechnicalPreview: tech,
            developerShowReleaseNotePreview: release,
            developerShowTrendPreview: trend
        });
    }
});
// 显示仓库操作消息
const setRepoMessage = (msg, type) => {
    repoMessage.value = msg;
    repoMessageType.value = type;
    showRepoMessage.value = true;
    // 自动清除成功和信息消息
    if (type === 'success' || type === 'info') {
        setTimeout(() => {
            showRepoMessage.value = false;
        }, 3000);
    }
};
// 处理添加仓库
const handleAddRepository = async () => {
    if (!newRepoUrl.value.trim()) {
        setRepoMessage('请输入仓库URL', 'error');
        return;
    }
    const result = await addRepository(newRepoUrl.value);
    if (result.success) {
        newRepoUrl.value = '';
        setRepoMessage(result.message ?? '', 'success');
    }
    else {
        setRepoMessage(result.message ?? '', 'error');
    }
};
// 处理切换仓库选择
const handleToggleRepository = async (repo) => {
    const success = await toggleRepository(repo);
    if (!success && repoError.value) {
        setRepoMessage(repoError.value, 'error');
    }
};
// 处理移除选中的仓库
const handleRemoveRepository = async (repo) => {
    const success = await removeRepository(repo);
    if (!success && repoError.value) {
        setRepoMessage(repoError.value, 'error');
    }
};
// 获取提交的仓库信息
const getCommitRepository = (commit) => {
    return commit.repository || null;
};
// 测试连接
const handleTestGitHub = async () => {
    await testGitHubConnection();
};
const handleTestJira = async () => {
    await testJiraConnection();
};
// 生成报告
const generateProgress = async () => {
    if (!selectedRepos.value || selectedRepos.value.length === 0) {
        setMessage(t('selectAtLeastOneRepo'), 'error');
        return;
    }
    errorLogs.value = [];
    try {
        setMessage(t('fetchingCommits'), 'info');
        // 获取时间范围
        const { startDate, endDate } = getDateRange();
        // 清空之前的提交记录
        commits.value = [];
        // 遍历所有选中的仓库，获取提交记录
        for (const repoUrl of selectedRepos.value) {
            try {
                // 解析仓库 owner/repo
                let owner = '';
                let repo = '';
                if (repoUrl.includes('/')) {
                    // 格式: owner/repo 或 https://github.com/owner/repo
                    const parts = repoUrl.split('/');
                    if (repoUrl.startsWith('http')) {
                        // URL格式: https://github.com/owner/repo
                        owner = parts[parts.length - 2];
                        repo = parts[parts.length - 1].replace(/\.git$/, '');
                    }
                    else {
                        // 简单格式: owner/repo
                        owner = parts[0];
                        repo = parts[1];
                    }
                }
                else {
                    throw new Error(`无效的仓库格式: ${repoUrl}`);
                }
                setMessage(t('fetchingRepoCommits') + owner + '/' + repo + t('fetchingRepoCommitsEnd'), 'info');
                // 获取该仓库的提交记录
                const repoCommits = await fetchCommits(startDate, endDate, owner, repo);
                if (!repoCommits || repoCommits.length === 0) {
                    setMessage(t('repoFetchFailedOrNoPermission') + owner + '/' + repo + t('repoFetchFailedOrNoPermissionEnd'), 'error');
                    // 记录错误日志
                    errorLogs.value.push({
                        source: t('repoFetchFailedOrNoPermission') + repoUrl,
                        message: t('repoFetchFailedOrNoPermission'),
                        timestamp: new Date()
                    });
                    // 继续下一个仓库
                    continue;
                }
                // 添加仓库信息到每个提交
                const commitsWithRepo = repoCommits.map(commit => ({
                    ...commit,
                    repository: `${owner}/${repo}`
                }));
                // 合并到总的提交列表
                commits.value.push(...commitsWithRepo);
            }
            catch (repoError) {
                console.error(t('repoFetchFailed') + repoUrl + ':', repoError);
                const errorMessage = repoError instanceof Error ? repoError.message : t('unknownError');
                setMessage(t('repoFetchFailed') + repoUrl + t('repoFetchFailedMiddle') + errorMessage, 'error');
                errorLogs.value.push({
                    source: t('repoFetchFailed') + repoUrl,
                    message: errorMessage,
                    timestamp: new Date()
                });
            }
        }
        if (commits.value.length === 0) {
            setMessage(t('noCommitsInRange'), 'error');
            return;
        }
        setMessage(t('performingSmartMatching'), 'info');
        // 执行智能匹配
        try {
            const matchingResult = await performSmartMatching(commits.value, searchJiraIssues);
            // 更新全局提交记录（用于UI显示）
            commits.value = matchingResult.enhancedCommits;
            // 更新全局Jira工单列表
            jiraIssues.value = matchingResult.allJiraIssues;
            // 更新报告数据
            reportData.value = {
                commits: matchingResult.enhancedCommits,
                jiraIssues: jiraIssues.value,
                generatedAt: new Date(),
                timeRange: { startDate, endDate },
                repositories: selectedRepos.value
            };
            // 更新最后搜索条件
            updateLastSearchConditions();
            // 打印调试信息
            setMessage(t('viewGeneratedSuccess') + matchingResult.enhancedCommits.length + t('viewGeneratedSuccessMiddle') + jiraIssues.value.length + t('viewGeneratedSuccessEnd'), 'success');
        }
        catch (jiraError) {
            // Jira访问错误的专门处理
            console.error('Jira匹配失败:', jiraError);
            let userFriendlyMessage = '';
            if (jiraError.type === 'auth') {
                userFriendlyMessage = t('jiraAuthError');
            }
            else if (jiraError.type === 'permission') {
                userFriendlyMessage = t('jiraPermissionError');
            }
            else if (jiraError.type === 'not_found') {
                userFriendlyMessage = t('jiraNotFoundError');
            }
            else if (jiraError.type === 'server') {
                userFriendlyMessage = t('jiraServerError');
            }
            else {
                userFriendlyMessage = jiraError.message || t('jiraUnknownError');
            }
            setMessage(userFriendlyMessage, 'error');
            errorLogs.value.push({
                source: 'Jira' + t('matching'),
                message: userFriendlyMessage,
                timestamp: new Date()
            });
            // 即使Jira失败，我们仍然可以显示commit数据（只是没有关联的Jira工单）
            reportData.value = {
                commits: commits.value,
                jiraIssues: [],
                generatedAt: new Date(),
                timeRange: { startDate, endDate },
                repositories: selectedRepos.value
            };
            updateLastSearchConditions();
        }
    }
    catch (error) {
        console.error(t('viewGeneratedFailed'), error);
        const errorMessage = error instanceof Error ? error.message : t('unknownError');
        setMessage(t('viewGeneratedFailed') + errorMessage, 'error');
        errorLogs.value.push({
            source: t('viewGeneration'),
            message: errorMessage,
            timestamp: new Date()
        });
    }
    finally {
        // 生成后自动滚动到视图区
        await nextTick();
        if (reportSection.value) {
            reportSection.value.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }
};
const onViewProgress = () => {
    updateLastSearchConditions();
    // 检查配置是否完整（仿照 ProductReport.vue）
    if (!githubConfig.value.token || !jiraConfig.value.domain || !jiraConfig.value.email || !jiraConfig.value.apiToken) {
        setMessage(t('configIncomplete'), 'error');
        return;
    }
    // 检查缓存的数据是否匹配当前的所有搜索条件
    chrome.storage.local.get([
        'developerReportData',
        'developerCommits',
        'developerJiraIssues',
        'developerCachedTimeMode',
        'developerCachedQuickDays',
        'developerCachedCustomStartDate',
        'developerCachedCustomEndDate',
        'developerSelectedRepos'
    ], (result) => {
        // 统一缓存数据类型
        const cachedCommits = Array.isArray(result.developerCommits) ? result.developerCommits : Object.values(result.developerCommits || {});
        const cachedJiraIssues = Array.isArray(result.developerJiraIssues) ? result.developerJiraIssues : Object.values(result.developerJiraIssues || {});
        // 统一搜索条件类型（日期转字符串）
        function toDateString(val) {
            if (typeof val === 'string')
                return val;
            if (val && typeof val === 'object' && typeof val.toISOString === 'function')
                return val.toISOString();
            return '';
        }
        const cachedCustomStart = toDateString(result.developerCachedCustomStartDate);
        const cachedCustomEnd = toDateString(result.developerCachedCustomEndDate);
        const currentCustomStart = toDateString(customStartDate.value);
        const currentCustomEnd = toDateString(customEndDate.value);
        const hasData = result.developerReportData && cachedCommits.length > 0 && cachedJiraIssues.length > 0;
        const isSameTimeMode = result.developerCachedTimeMode === timeMode.value;
        const isSameQuickDays = result.developerCachedQuickDays === quickDays.value;
        const isSameCustomStart = cachedCustomStart === currentCustomStart;
        const isSameCustomEnd = cachedCustomEnd === currentCustomEnd;
        const isSameRepos = Array.isArray(result.developerSelectedRepos) && JSON.stringify(result.developerSelectedRepos.sort()) === JSON.stringify([...selectedRepos.value].sort());
        const allConditionsSame = isSameTimeMode && isSameQuickDays && isSameCustomStart && isSameCustomEnd && isSameRepos;
        // 如果有数据且所有条件相同，直接切换显示
        if (hasData && allConditionsSame) {
            // 恢复数据，但使用当前时间范围（而不是缓存中的旧时间范围）
            const currentTimeRange = getDateRange();
            const safeReportData = {
                ...result.developerReportData,
                commits: Array.isArray(result.developerReportData?.commits) ? result.developerReportData.commits : Object.values(result.developerReportData.commits || {}),
                jiraIssues: Array.isArray(result.developerReportData?.jiraIssues) ? result.developerReportData.jiraIssues : Object.values(result.developerReportData.jiraIssues || {}),
                timeRange: currentTimeRange // 使用当前计算的时间范围
            };
            reportData.value = safeReportData;
            commits.value = Array.isArray(result.developerCommits) ? result.developerCommits : Object.values(result.developerCommits || {});
            jiraIssues.value = Array.isArray(result.developerJiraIssues) ? result.developerJiraIssues : Object.values(result.developerJiraIssues || {});
            // 更新缓存中的时间范围，确保下次读取时是最新的
            chrome.storage.local.set({
                developerReportData: safeReportData // 使用更新后的数据（包含新的 timeRange）
            });
            showTechnicalPreview.value = true;
            showReleaseNotePreview.value = false;
            showTrendPreview.value = false;
            isGeneratingProgress.value = false;
            return;
        }
        // 搜索条件改变或没有数据时，重新生成
        isGeneratingProgress.value = true;
        const finish = () => {
            showTechnicalPreview.value = true;
            showReleaseNotePreview.value = false;
            showTrendPreview.value = false;
            isGeneratingProgress.value = false;
            // 保存到 storage
            chrome.storage.local.set({
                developerReportData: reportData.value,
                developerCommits: commits.value,
                developerJiraIssues: jiraIssues.value,
                developerCachedTimeMode: timeMode.value,
                developerCachedQuickDays: quickDays.value,
                developerCachedCustomStartDate: customStartDate.value,
                developerCachedCustomEndDate: customEndDate.value,
                developerSelectedRepos: [...selectedRepos.value]
            });
        };
        generateProgress().then(finish).catch(() => { isGeneratingProgress.value = false; });
    });
};
// 强制刷新进度视图（从 TechnicalReportPreview 调用）
const forceRefreshProgress = async () => {
    // 检查配置是否完整
    if (!githubConfig.value.token || !jiraConfig.value.domain || !jiraConfig.value.email || !jiraConfig.value.apiToken) {
        setMessage(t('configIncomplete'), 'error');
        return;
    }
    isGeneratingProgress.value = true;
    try {
        await generateProgress();
        // 刷新成功后，切换视图并更新缓存
        showTechnicalPreview.value = true;
        showReleaseNotePreview.value = false;
        showTrendPreview.value = false;
        // 保存到 storage
        chrome.storage.local.set({
            developerReportData: reportData.value,
            developerCommits: commits.value,
            developerJiraIssues: jiraIssues.value,
            developerCachedTimeMode: timeMode.value,
            developerCachedQuickDays: quickDays.value,
            developerCachedCustomStartDate: customStartDate.value,
            developerCachedCustomEndDate: customEndDate.value,
            developerSelectedRepos: [...selectedRepos.value]
        });
    }
    catch (error) {
        console.error('Force refresh progress failed:', error);
        // 即使出错，如果有部分数据也保存缓存
        if (reportData.value) {
            chrome.storage.local.set({
                developerReportData: reportData.value,
                developerCommits: commits.value,
                developerJiraIssues: jiraIssues.value,
                developerCachedTimeMode: timeMode.value,
                developerCachedQuickDays: quickDays.value,
                developerCachedCustomStartDate: customStartDate.value,
                developerCachedCustomEndDate: customEndDate.value,
                developerSelectedRepos: [...selectedRepos.value]
            });
        }
    }
    finally {
        isGeneratingProgress.value = false;
    }
};
// 强制刷新趋势视图（从 TrendPreview 调用）
const forceRefreshTrend = async () => {
    // 检查配置是否完整
    if (!githubConfig.value.token || !jiraConfig.value.domain || !jiraConfig.value.email || !jiraConfig.value.apiToken) {
        setMessage(t('configIncomplete'), 'error');
        return;
    }
    isGeneratingTrend.value = true;
    try {
        await generateProgress();
        // 刷新成功后，切换视图并更新缓存
        showTechnicalPreview.value = false;
        showReleaseNotePreview.value = false;
        showTrendPreview.value = true;
        // 保存到 storage
        chrome.storage.local.set({
            developerReportData: reportData.value,
            developerCommits: commits.value,
            developerJiraIssues: jiraIssues.value,
            developerCachedTimeMode: timeMode.value,
            developerCachedQuickDays: quickDays.value,
            developerCachedCustomStartDate: customStartDate.value,
            developerCachedCustomEndDate: customEndDate.value,
            developerSelectedRepos: [...selectedRepos.value]
        });
    }
    catch (error) {
        console.error('Force refresh trend failed:', error);
        // 即使出错，如果有部分数据也保存缓存
        if (reportData.value) {
            chrome.storage.local.set({
                developerReportData: reportData.value,
                developerCommits: commits.value,
                developerJiraIssues: jiraIssues.value,
                developerCachedTimeMode: timeMode.value,
                developerCachedQuickDays: quickDays.value,
                developerCachedCustomStartDate: customStartDate.value,
                developerCachedCustomEndDate: customEndDate.value,
                developerSelectedRepos: [...selectedRepos.value]
            });
        }
    }
    finally {
        isGeneratingTrend.value = false;
    }
};
const onViewTrend = () => {
    updateLastSearchConditions();
    // 检查配置是否完整（仿照 ProductReport.vue）
    if (!githubConfig.value.token || !jiraConfig.value.domain || !jiraConfig.value.email || !jiraConfig.value.apiToken) {
        setMessage(t('configIncomplete'), 'error');
        return;
    }
    // 检查缓存的数据是否匹配当前的所有搜索条件
    chrome.storage.local.get([
        'developerReportData',
        'developerCommits',
        'developerJiraIssues',
        'developerCachedTimeMode',
        'developerCachedQuickDays',
        'developerCachedCustomStartDate',
        'developerCachedCustomEndDate',
        'developerSelectedRepos'
    ], (result) => {
        // 统一缓存数据类型
        const cachedCommits = Array.isArray(result.developerCommits) ? result.developerCommits : Object.values(result.developerCommits || {});
        const cachedJiraIssues = Array.isArray(result.developerJiraIssues) ? result.developerJiraIssues : Object.values(result.developerJiraIssues || {});
        // 统一搜索条件类型（日期转字符串）
        function toDateString(val) {
            if (typeof val === 'string')
                return val;
            if (val && typeof val === 'object' && typeof val.toISOString === 'function')
                return val.toISOString();
            return '';
        }
        const cachedCustomStart = toDateString(result.developerCachedCustomStartDate);
        const cachedCustomEnd = toDateString(result.developerCachedCustomEndDate);
        const currentCustomStart = toDateString(customStartDate.value);
        const currentCustomEnd = toDateString(customEndDate.value);
        const hasData = result.developerReportData && cachedCommits.length > 0 && cachedJiraIssues.length > 0;
        const isSameTimeMode = result.developerCachedTimeMode === timeMode.value;
        const isSameQuickDays = result.developerCachedQuickDays === quickDays.value;
        const isSameCustomStart = cachedCustomStart === currentCustomStart;
        const isSameCustomEnd = cachedCustomEnd === currentCustomEnd;
        const isSameRepos = Array.isArray(result.developerSelectedRepos) && JSON.stringify(result.developerSelectedRepos.sort()) === JSON.stringify([...selectedRepos.value].sort());
        const allConditionsSame = isSameTimeMode && isSameQuickDays && isSameCustomStart && isSameCustomEnd && isSameRepos;
        // 如果有数据且所有条件相同，直接切换显示
        if (hasData && allConditionsSame) {
            // 恢复数据，但使用当前时间范围（而不是缓存中的旧时间范围）
            const currentTimeRange = getDateRange();
            const safeReportData = {
                ...result.developerReportData,
                commits: Array.isArray(result.developerReportData?.commits) ? result.developerReportData.commits : Object.values(result.developerReportData.commits || {}),
                jiraIssues: Array.isArray(result.developerReportData?.jiraIssues) ? result.developerReportData.jiraIssues : Object.values(result.developerReportData.jiraIssues || {}),
                timeRange: currentTimeRange // 使用当前计算的时间范围
            };
            reportData.value = safeReportData;
            commits.value = Array.isArray(result.developerCommits) ? result.developerCommits : Object.values(result.developerCommits || {});
            jiraIssues.value = Array.isArray(result.developerJiraIssues) ? result.developerJiraIssues : Object.values(result.developerJiraIssues || {});
            // 更新缓存中的时间范围，确保下次读取时是最新的
            chrome.storage.local.set({
                developerReportData: safeReportData // 使用更新后的数据（包含新的 timeRange）
            });
            showTechnicalPreview.value = false;
            showReleaseNotePreview.value = false;
            showTrendPreview.value = true;
            isGeneratingTrend.value = false;
            return;
        }
        // 搜索条件改变或没有数据时，重新生成
        isGeneratingTrend.value = true;
        const finish = () => {
            showTechnicalPreview.value = false;
            showReleaseNotePreview.value = false;
            showTrendPreview.value = true;
            isGeneratingTrend.value = false;
            // 保存到 storage
            chrome.storage.local.set({
                developerReportData: reportData.value,
                developerCommits: commits.value,
                developerJiraIssues: jiraIssues.value,
                developerCachedTimeMode: timeMode.value,
                developerCachedQuickDays: quickDays.value,
                developerCachedCustomStartDate: customStartDate.value,
                developerCachedCustomEndDate: customEndDate.value,
                developerSelectedRepos: [...selectedRepos.value]
            });
        };
        generateProgress().then(finish).catch(() => { isGeneratingTrend.value = false; });
    });
};
// AI Summary 按钮处理 - 等 LLM 集成完成后使用
const onViewAISummary = async () => {
    // 检查订阅状态
    if (!hasSubscription.value) {
        showUpgradeDialog.value = true;
        return;
    }
    // 检查配置是否完整
    if (!githubConfig.value.token || !jiraConfig.value.domain || !jiraConfig.value.email || !jiraConfig.value.apiToken) {
        setMessage(t('configIncomplete'), 'error');
        return;
    }
    // 检查缓存的数据是否匹配当前的所有搜索条件
    chrome.storage.local.get([
        'developerReportData',
        'developerCommits',
        'developerJiraIssues',
        'developerCachedTimeMode',
        'developerCachedQuickDays',
        'developerCachedCustomStartDate',
        'developerCachedCustomEndDate',
        'developerSelectedRepos'
    ], async (result) => {
        const hasData = result.developerReportData && result.developerCommits && result.developerJiraIssues &&
            result.developerCommits.length > 0 && result.developerJiraIssues.length > 0;
        const isSameTimeMode = result.developerCachedTimeMode === timeMode.value;
        const isSameQuickDays = result.developerCachedQuickDays === quickDays.value;
        const isSameCustomStart = result.developerCachedCustomStartDate === customStartDate.value;
        const isSameCustomEnd = result.developerCachedCustomEndDate === customEndDate.value;
        const isSameRepos = Array.isArray(result.developerSelectedRepos) &&
            JSON.stringify(result.developerSelectedRepos.sort()) === JSON.stringify([...selectedRepos.value].sort());
        const allConditionsSame = isSameTimeMode && isSameQuickDays && isSameCustomStart && isSameCustomEnd && isSameRepos;
        isGeneratingAISummary.value = true;
        const finish = () => {
            showTechnicalPreview.value = false;
            showReleaseNotePreview.value = false;
            showTrendPreview.value = false;
            showAISummaryPreview.value = true;
            isGeneratingAISummary.value = false;
            // 保存到 storage
            chrome.storage.local.set({
                developerReportData: reportData.value,
                developerCommits: commits.value,
                developerJiraIssues: jiraIssues.value,
                developerCachedTimeMode: timeMode.value,
                developerCachedQuickDays: quickDays.value,
                developerCachedCustomStartDate: customStartDate.value,
                developerCachedCustomEndDate: customEndDate.value,
                developerSelectedRepos: [...selectedRepos.value]
            });
        };
        try {
            if (hasData && allConditionsSame) {
                // 恢复数据，确保类型安全
                let safeTimeRange = result.developerReportData.timeRange;
                if (safeTimeRange) {
                    safeTimeRange = {
                        startDate: typeof safeTimeRange.startDate === 'string' ? new Date(safeTimeRange.startDate) : safeTimeRange.startDate,
                        endDate: typeof safeTimeRange.endDate === 'string' ? new Date(safeTimeRange.endDate) : safeTimeRange.endDate
                    };
                }
                const safeReportData = {
                    ...result.developerReportData,
                    commits: Array.isArray(result.developerReportData?.commits) ? result.developerReportData.commits : Object.values(result.developerReportData.commits || {}),
                    jiraIssues: Array.isArray(result.developerReportData?.jiraIssues) ? result.developerReportData.jiraIssues : Object.values(result.developerReportData.jiraIssues || {}),
                    timeRange: safeTimeRange
                };
                reportData.value = safeReportData;
                commits.value = Array.isArray(result.developerCommits) ? result.developerCommits : Object.values(result.developerCommits || {});
                jiraIssues.value = Array.isArray(result.developerJiraIssues) ? result.developerJiraIssues : Object.values(result.developerJiraIssues || {});
                await callLLMAPI();
                finish();
                return;
            }
            // 搜索条件改变或没有数据时，重新生成
            await generateProgress();
            await callLLMAPI();
            finish();
        }
        catch (error) {
            isGeneratingAISummary.value = false;
            setMessage(t('aiSummaryFailed'), 'error');
        }
    });
};
// 升级到订阅版
const upgradeToSubscription = () => {
    showUpgradeDialog.value = false;
    // TODO: 跳转到订阅页面或打开订阅流程
    window.alert(t('subscriptionPageComing'));
};
// 调用 LLM API 生成 AI Summary - 等 LLM 集成完成后实现
const callLLMAPI = async () => {
    // TODO: 实现 LLM API 调用
    // 1. 准备数据：reportData.value (commits, jiraIssues, timeRange)
    // 2. 构建 prompt
    // 3. 调用 LLM API (OpenAI/Claude/本地模型)
    // 4. 解析响应并设置 aiSummaryContent.value
    // 示例结构：
    // const prompt = buildPrompt(reportData.value)
    // const response = await fetch('YOUR_LLM_API_ENDPOINT', {
    //   method: 'POST',
    //   headers: { 'Content-Type': 'application/json' },
    //   body: JSON.stringify({ prompt })
    // })
    // const data = await response.json()
    // aiSummaryContent.value = data.summary
    // 临时占位
    aiSummaryContent.value = '<p>AI Summary will be generated here...</p>';
};
// 设置消息
const setMessage = (msg, type) => {
    message.value = msg;
    messageType.value = type;
    // 自动清除成功消息
    if (type === 'success') {
        setTimeout(() => {
            message.value = '';
        }, 5000);
    }
};
// 打开 Jira 工单
const openJiraIssue = (issueKey) => {
    const url = getJiraIssueUrl(issueKey);
    window.open(url, '_blank');
};
// 切换折叠状态并自动定位到对应列表
const toggleSection = async (section) => {
    expandedSections.value[section] = !expandedSections.value[section];
    await nextTick();
    if (expandedSections.value[section]) {
        let targetRef = null;
        if (section === 'unmatched')
            targetRef = unmatchedSection.value;
        if (section === 'jiraIssues')
            targetRef = jiraSection.value;
        if (section === 'matching')
            targetRef = matchingSection.value;
        if (targetRef) {
            targetRef.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }
};
// 获取总体统计
const getTotalStats = () => {
    const commitsCount = reportData.value?.commits?.length || 0;
    const issuesCount = reportData.value?.jiraIssues?.length || 0;
    return `${commitsCount + issuesCount}`;
};
// 获取匹配的提交数量
const getMatchedCommitsCount = () => {
    if (!reportData.value?.commits)
        return 0;
    return reportData.value.commits.filter(commit => commit.relatedIssues && commit.relatedIssues.length > 0).length;
};
// 获取匹配成功率
const getMatchSuccessRate = () => {
    if (!reportData.value?.commits || reportData.value.commits.length === 0)
        return 0;
    const matchedCount = getMatchedCommitsCount();
    return Math.round((matchedCount / reportData.value.commits.length) * 100);
};
// 格式化报告时间范围
const formatReportTimeRange = () => {
    if (!reportData.value?.timeRange)
        return '未设置';
    const { startDate, endDate } = reportData.value.timeRange;
    return `${startDate.toLocaleDateString('zh-CN')} - ${endDate.toLocaleDateString('zh-CN')}`;
};
// 获取未匹配的提交
const getUnmatchedCommits = () => {
    if (!reportData.value?.commits)
        return [];
    return reportData.value.commits.filter(commit => !commit.relatedIssues || commit.relatedIssues.length === 0);
};
// 获取未匹配提交数量
const getUnmatchedCommitsCount = () => {
    return getUnmatchedCommits().length;
};
// 渲染Markdown预览
const renderMarkdownPreview = () => {
    const markdown = generateMarkdownReleaseNotes();
    return markdown
        .replace(/^# (.*$)/gim, '<h1 class="text-xl font-bold mb-4 text-gray-900">$1</h1>')
        .replace(/^## (.*$)/gim, '<h2 class="text-lg font-semibold mb-3 text-gray-800">$1</h2>')
        .replace(/^### (.*$)/gim, '<h3 class="text-base font-medium mb-2 text-gray-700">$1</h3>')
        .replace(/^\- (.*$)/gim, '<li class="ml-4 text-gray-700">$1</li>')
        .replace(/\*\*(.*)\*\*/gim, '<strong class="font-semibold">$1</strong>')
        .replace(/\n\n/gim, '</p><p class="mb-2">')
        .replace(/\n/gim, '<br>')
        .replace(/^(?!<[hlu]|<\/[hlu])/gim, '<p class="mb-2">')
        .replace(/(?!<\/[hlu]>)$/gim, '</p>');
};
// 生成Markdown发布说明
const generateMarkdownReleaseNotes = () => {
    const now = new Date().toLocaleDateString('en-US', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).replace(/\//g, '/');
    let content = `Description\n`;
    content += `Master Issue for plan team 1 ${now} Release\n\n`;
    content += `Issue List\n\n`;
    // Simple header row
    content += `Type\nKey\nSummary\nAssignee\nStatus\nParent\n`;
    if (reportData.value?.jiraIssues && reportData.value.jiraIssues.length > 0) {
        reportData.value.jiraIssues.forEach(issue => {
            const assignee = issue.assignee || '';
            const issueType = issue.type || 'Story';
            const status = issue.status;
            // Determine parent based on issue content
            let parent = '';
            const summary = issue.summary.toLowerCase();
            if (summary.includes('cms') || summary.includes('drug')) {
                parent = 'CMS 2026 Rules';
            }
            else if (summary.includes('ifp') || summary.includes('subsidy')) {
                parent = 'IFP Sales Script';
            }
            else if (summary.includes('log') || summary.includes('redaction')) {
                parent = 'Application Log Desensitization';
            }
            content += `${issueType}\n`;
            content += `${issue.key}\n`;
            content += `${issue.summary}\n`;
            if (status === 'Closed' || status === 'Done') {
                content += `\n+Verified on QA Folder\n`;
            }
            content += `${assignee}\n`;
            content += `${status}\n`;
            content += `${parent}\n`;
        });
    }
    content += `\n`;
    // Sync information
    const syncTime = Math.floor(Math.random() * 30) + 1;
    content += `Synced ${syncTime} minutes ago\n`;
    content += `•\n`;
    content += `${reportData.value?.jiraIssues?.length || 0} items\n`;
    content += `Release Projects\n\n`;
    // Group and display projects exactly like the format
    const cmsIssues = reportData.value?.jiraIssues?.filter(issue => issue.summary.toLowerCase().includes('cms') ||
        issue.summary.toLowerCase().includes('drug') ||
        issue.summary.toLowerCase().includes('quote')) || [];
    const ifpIssues = reportData.value?.jiraIssues?.filter(issue => issue.summary.toLowerCase().includes('ifp') ||
        issue.summary.toLowerCase().includes('subsidy')) || [];
    const logIssues = reportData.value?.jiraIssues?.filter(issue => issue.summary.toLowerCase().includes('log') ||
        issue.summary.toLowerCase().includes('redaction')) || [];
    if (cmsIssues.length > 0) {
        content += `[MA] CMS 2026 Rule\n\n`;
        content += `Drug Cost Calculation Logic Update and related quote/plan/drug cost integration -  \n`;
        content += `${cmsIssues.length} Issues\n\n`;
    }
    if (ifpIssues.length > 0) {
        content += `[E&I] IFP Sales Script\n\n`;
        content += `ACA subsidy calculator API enhancement to support top income calculation `;
        content += `${ifpIssues[0].key}: ${ifpIssues[0].summary}\n`;
        content += `${ifpIssues[0].status}\n`;
        content += ` \n\n`;
    }
    if (logIssues.length > 0) {
        content += `[Engineer] Application Log Desensitization\n\n`;
        content += `Integrate the Common Log Redaction Tool into our components `;
        content += `${logIssues[0].key}: ${logIssues[0].summary}\n`;
        content += `${logIssues[0].status}\n`;
        content += ` \n\n`;
    }
    content += `Release Component\n\n`;
    // Use repository names or create generic service names
    if (reportData.value?.repositories && reportData.value.repositories.length > 0) {
        reportData.value.repositories.forEach(repo => {
            // Convert repo names to service names
            let serviceName = repo;
            serviceName = repo.split('/').pop() || repo; // 只保留仓库名
            content += `${serviceName}\n\n`;
        });
    }
    else {
        // Default services if no repositories
        // 无仓库时不输出 fallback 服务名
    }
    content += `Release Dependency\n\n`;
    content += `N/A \n\n`;
    content += `Release Sequence\n\n`;
    content += `N/A\n\n`;
    return content;
};
// 切换仓库选择状态
// 监听GitHub配置变化并自动保存
watch(githubConfig, async (newConfig, oldConfig) => {
    // 只有当配置真正改变时才保存（避免初始化时的保存）
    if (oldConfig && (newConfig.token !== oldConfig.token ||
        newConfig.owner !== oldConfig.owner ||
        newConfig.repo !== oldConfig.repo)) {
        await saveGitHubConfig();
    }
}, { deep: true });
// 视图切换（保留时间范围和仓库配置）
function switchToView(view) {
    // 保存当前视图模式
    chrome.storage.local.set({ viewMode: view === 'developer' ? 'developer' : 'product' });
    // 切换页面（时间范围和仓库配置已在各自的 storage key 中保存）
    const targetUrl = view === 'developer'
        ? chrome.runtime.getURL('report.html')
        : chrome.runtime.getURL('product-report.html');
    window.location.href = targetUrl;
}
// 初始化
onMounted(async () => {
    await loadGitHubConfig();
    await loadJiraConfig();
    // 加载订阅状态
    chrome.storage.local.get(['subscription'], (result) => {
        hasSubscription.value = result.subscription?.active || false;
    });
    // 加载时间范围配置
    chrome.storage.local.get(['dateMode', 'quickDays', 'customStartDate', 'customEndDate'], (result) => {
        if (result.dateMode) {
            timeMode.value = result.dateMode;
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
    // 加载仓库数据
    const success = await loadRepositoriesFromStorage();
    if (success) {
    }
    else if (repoError.value) {
        setRepoMessage(repoError.value, 'error');
    }
});
// 监听时间范围配置变化，自动保存到 storage
watch([timeMode, quickDays, customStartDate, customEndDate], () => {
    chrome.storage.local.set({
        dateMode: timeMode.value,
        quickDays: quickDays.value,
        customStartDate: customStartDate.value,
        customEndDate: customEndDate.value
    });
});
// 独立缓存相关
const DEVELOPER_CACHE_KEYS = [
    'developerReportRepo',
    'developerReportFilterMode',
    'developerReportFixVersion',
    'developerReportTimeMode',
    'developerReportQuickDays',
    'developerReportCustomStartDate',
    'developerReportCustomEndDate'
];
// 加载独立缓存
function loadDeveloperCache() {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        chrome.storage.local.get(DEVELOPER_CACHE_KEYS, result => {
            if (result.developerReportRepo)
                selectedRepos.value = Array.isArray(result.developerReportRepo) ? result.developerReportRepo : [result.developerReportRepo];
            if (result.developerReportFilterMode)
                filterMode.value = result.developerReportFilterMode;
            if (result.developerReportFixVersion)
                fixVersion.value = result.developerReportFixVersion;
            if (result.developerReportTimeMode)
                timeMode.value = result.developerReportTimeMode;
            if (result.developerReportQuickDays)
                quickDays.value = result.developerReportQuickDays;
            if (result.developerReportCustomStartDate)
                customStartDate.value = result.developerReportCustomStartDate;
            if (result.developerReportCustomEndDate)
                customEndDate.value = result.developerReportCustomEndDate;
        });
    }
}
// 保存独立缓存
function saveDeveloperCache() {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set({
            developerReportRepo: selectedRepos.value,
            developerReportFilterMode: filterMode.value,
            developerReportFixVersion: fixVersion.value,
            developerReportTimeMode: timeMode.value,
            developerReportQuickDays: quickDays.value,
            developerReportCustomStartDate: customStartDate.value,
            developerReportCustomEndDate: customEndDate.value
        });
    }
}
onMounted(() => {
    loadDeveloperCache();
    // 恢复所有预览状态和数据
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        chrome.storage.local.get([
            'developerShowTechnicalPreview',
            'developerShowReleaseNotePreview',
            'developerShowTrendPreview',
            'developerReportData',
            'developerReportCommits',
            'developerReportJiraIssues'
        ], result => {
            // console.log('[DEBUG] 页面加载时缓存 developerReportData:', result.developerReportData)
            // 先恢复数据，保证类型安全
            if (result.developerReportData) {
                // 保证时间区间为 Date 类型
                let safeTimeRange = result.developerReportData.timeRange;
                if (safeTimeRange) {
                    safeTimeRange = {
                        startDate: typeof safeTimeRange.startDate === 'string' ? new Date(safeTimeRange.startDate) : (safeTimeRange.startDate instanceof Date ? safeTimeRange.startDate : new Date()),
                        endDate: typeof safeTimeRange.endDate === 'string' ? new Date(safeTimeRange.endDate) : (safeTimeRange.endDate instanceof Date ? safeTimeRange.endDate : new Date())
                    };
                }
                else {
                    safeTimeRange = { startDate: new Date(), endDate: new Date() };
                }
                // 保证 generatedAt 为 Date 类型
                let safeGeneratedAt = result.developerReportData.generatedAt;
                if (typeof safeGeneratedAt === 'string') {
                    safeGeneratedAt = new Date(safeGeneratedAt);
                }
                else if (!(safeGeneratedAt instanceof Date)) {
                    safeGeneratedAt = new Date();
                }
                // 保证 commits/jiraIssues/repositories 为数组
                const safeCommits = Array.isArray(result.developerReportData.commits)
                    ? result.developerReportData.commits
                    : Object.values(result.developerReportData.commits || {});
                const safeJiraIssues = Array.isArray(result.developerReportData.jiraIssues)
                    ? result.developerReportData.jiraIssues
                    : Object.values(result.developerReportData.jiraIssues || {});
                const safeRepositories = Array.isArray(result.developerReportData.repositories)
                    ? result.developerReportData.repositories
                    : Object.values(result.developerReportData.repositories || {});
                const safeReportData = {
                    ...result.developerReportData,
                    commits: safeCommits,
                    jiraIssues: safeJiraIssues,
                    repositories: safeRepositories,
                    timeRange: safeTimeRange,
                    generatedAt: safeGeneratedAt
                };
                reportData.value = safeReportData;
            }
            else {
                // 初始化为完整结构，避免 null 和类型错误
                reportData.value = {
                    commits: [],
                    jiraIssues: [],
                    generatedAt: new Date(),
                    timeRange: { startDate: new Date(), endDate: new Date() },
                    repositories: []
                };
            }
            if (Array.isArray(result.developerReportCommits)) {
                reportData.value.commits = result.developerReportCommits;
            }
            if (Array.isArray(result.developerReportJiraIssues)) {
                reportData.value.jiraIssues = result.developerReportJiraIssues;
            }
            // 保证 reportData.value.repositories 始终为数组（onMounted 恢复缓存时也兜底）
            if (reportData.value && reportData.value.repositories && !Array.isArray(reportData.value.repositories)) {
                reportData.value.repositories = Object.values(reportData.value.repositories);
            }
            // 再恢复预览状态
            if (typeof result.developerShowTechnicalPreview === 'boolean') {
                showTechnicalPreview.value = result.developerShowTechnicalPreview;
            }
            if (typeof result.developerShowReleaseNotePreview === 'boolean') {
                showReleaseNotePreview.value = result.developerShowReleaseNotePreview;
            }
            if (typeof result.developerShowTrendPreview === 'boolean') {
                showTrendPreview.value = result.developerShowTrendPreview;
            }
        });
    }
});
watch([
    selectedRepos,
    filterMode,
    fixVersion,
    timeMode,
    quickDays,
    customStartDate,
    customEndDate
], saveDeveloperCache, { deep: true });
// 统计列表 ref 注册
const __VLS_exposed = {
    unmatchedSection,
    jiraSection,
    matchingSection,
    isGeneratingProgress,
    isGeneratingReport,
    onViewTrend,
    generateProgress,
    selectedRepos,
    t,
    reportData,
    progressData,
    showTechnicalPreview,
    showReleaseNotePreview
};
defineExpose(__VLS_exposed);
// 仓库展示时强制转为数组后 join，彻底防止 join 报错
const displayRepositories = Array.isArray(reportData.value?.repositories)
    ? reportData.value.repositories
    : Object.values(reportData.value?.repositories || {});
debugger; /* PartiallyEnd: #3632/scriptSetup.vue */
const __VLS_ctx = {};
let __VLS_elements;
let __VLS_components;
let __VLS_directives;
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "min-h-screen bg-gray-50" },
});
__VLS_asFunctionalElement(__VLS_elements.header, __VLS_elements.header)({
    ...{ class: "bg-white shadow-sm border-b border-gray-200" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "flex items-center justify-between" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({});
__VLS_asFunctionalElement(__VLS_elements.h1, __VLS_elements.h1)({
    ...{ class: "text-3xl font-bold text-gray-900 flex items-center gap-3" },
});
(__VLS_ctx.t('devTrackerTitle'));
// @ts-ignore
[t,];
__VLS_asFunctionalElement(__VLS_elements.p, __VLS_elements.p)({
    ...{ class: "mt-2 text-gray-600" },
});
(__VLS_ctx.t('devTrackerDesc'));
// @ts-ignore
[t,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "flex items-center gap-3" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "flex bg-gray-100 rounded-lg p-1" },
});
__VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
    ...{ class: "px-4 py-2 rounded-md text-sm font-medium transition-colors bg-white text-gray-900 shadow-sm" },
    disabled: true,
});
(__VLS_ctx.t('popup.developer') || 'Developer');
// @ts-ignore
[t,];
__VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
    ...{ onClick: (...[$event]) => {
            __VLS_ctx.switchToView('product');
            // @ts-ignore
            [switchToView,];
        } },
    ...{ class: "px-4 py-2 rounded-md text-sm font-medium transition-colors text-gray-600 hover:text-gray-900 hover:bg-white flex items-center gap-2" },
});
__VLS_asFunctionalElement(__VLS_elements.img)({
    src: (__VLS_ctx.projectIconUrl),
    ...{ class: "w-4 h-4" },
    alt: "Project",
});
// @ts-ignore
[projectIconUrl,];
(__VLS_ctx.t('popup.project') || 'Project');
// @ts-ignore
[t,];
if (__VLS_ctx.isGenerating || __VLS_ctx.isGeneratingProgress || __VLS_ctx.isGeneratingTrend) {
    // @ts-ignore
    [isGenerating, isGeneratingProgress, isGeneratingTrend,];
    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
        ...{ class: "inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800" },
    });
    __VLS_asFunctionalElement(__VLS_elements.svg, __VLS_elements.svg)({
        ...{ class: "animate-spin -ml-1 mr-2 h-4 w-4 text-blue-600" },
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
    (__VLS_ctx.t('generating'));
    // @ts-ignore
    [t,];
}
__VLS_asFunctionalElement(__VLS_elements.main, __VLS_elements.main)({
    ...{ class: "max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "space-y-8" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "grid grid-cols-1 lg:grid-cols-3 gap-6" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "lg:col-span-1" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "bg-white rounded-lg shadow-sm border border-gray-200 p-6" },
});
__VLS_asFunctionalElement(__VLS_elements.h3, __VLS_elements.h3)({
    ...{ class: "text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2" },
});
__VLS_asFunctionalElement(__VLS_elements.svg, __VLS_elements.svg)({
    ...{ class: "w-5 h-5 text-indigo-600" },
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
(__VLS_ctx.t('timeRangeSetting'));
// @ts-ignore
[t,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "space-y-4" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "flex bg-gray-100 rounded-lg p-1" },
});
__VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
    ...{ onClick: (...[$event]) => {
            __VLS_ctx.timeMode = 'quick';
            // @ts-ignore
            [timeMode,];
        } },
    ...{ class: ([
            'flex-1 py-2 px-3 rounded-md text-sm font-medium transition-colors',
            __VLS_ctx.timeMode === 'quick'
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
        ]) },
});
// @ts-ignore
[timeMode,];
(__VLS_ctx.t('options.quickSelect'));
// @ts-ignore
[t,];
__VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
    ...{ onClick: (...[$event]) => {
            __VLS_ctx.timeMode = 'custom';
            // @ts-ignore
            [timeMode,];
        } },
    ...{ class: ([
            'flex-1 py-2 px-3 rounded-md text-sm font-medium transition-colors',
            __VLS_ctx.timeMode === 'custom'
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
        ]) },
});
// @ts-ignore
[timeMode,];
(__VLS_ctx.t('options.customDate'));
// @ts-ignore
[t,];
if (__VLS_ctx.timeMode === 'quick') {
    // @ts-ignore
    [timeMode,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "space-y-3" },
    });
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({});
    __VLS_asFunctionalElement(__VLS_elements.label, __VLS_elements.label)({
        ...{ class: "block text-sm font-medium text-gray-700 mb-2" },
    });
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
        ...{ class: "w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer slider" },
    });
    (__VLS_ctx.quickDays);
    // @ts-ignore
    [quickDays,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "flex justify-between text-xs text-gray-500 mt-1" },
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
        ...{ class: "bg-blue-50 rounded-lg p-3" },
    });
    __VLS_asFunctionalElement(__VLS_elements.p, __VLS_elements.p)({
        ...{ class: "text-sm text-blue-700" },
    });
    (__VLS_ctx.formatDateRange(__VLS_ctx.quickDays));
    // @ts-ignore
    [quickDays, formatDateRange,];
}
else {
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "space-y-3" },
    });
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({});
    __VLS_asFunctionalElement(__VLS_elements.label, __VLS_elements.label)({
        ...{ class: "block text-sm font-medium text-gray-700 mb-1" },
    });
    (__VLS_ctx.t('options.startDate'));
    // @ts-ignore
    [t,];
    __VLS_asFunctionalElement(__VLS_elements.input)({
        type: "date",
        ...{ class: "w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500" },
    });
    (__VLS_ctx.customStartDate);
    // @ts-ignore
    [customStartDate,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({});
    __VLS_asFunctionalElement(__VLS_elements.label, __VLS_elements.label)({
        ...{ class: "block text-sm font-medium text-gray-700 mb-1" },
    });
    (__VLS_ctx.t('options.endDate'));
    // @ts-ignore
    [t,];
    __VLS_asFunctionalElement(__VLS_elements.input)({
        type: "date",
        ...{ class: "w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500" },
    });
    (__VLS_ctx.customEndDate);
    // @ts-ignore
    [customEndDate,];
}
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "lg:col-span-2" },
});
/** @type {[typeof RepositoryManager, ]} */ ;
// @ts-ignore
const __VLS_0 = __VLS_asFunctionalComponent(RepositoryManager, new RepositoryManager({}));
const __VLS_1 = __VLS_0({}, ...__VLS_functionalComponentArgsRest(__VLS_0));
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "bg-white rounded-lg shadow-sm border border-gray-200 p-6" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "flex flex-col items-center gap-2" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "flex flex-row gap-3" },
});
__VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
    ...{ onClick: (__VLS_ctx.onViewProgress) },
    disabled: (__VLS_ctx.isGeneratingProgress || !__VLS_ctx.selectedRepos.length),
    ...{ class: "inline-flex items-center px-6 py-3 text-base font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-md transition-colors" },
});
// @ts-ignore
[isGeneratingProgress, onViewProgress, selectedRepos,];
if (__VLS_ctx.isGeneratingProgress) {
    // @ts-ignore
    [isGeneratingProgress,];
    __VLS_asFunctionalElement(__VLS_elements.svg, __VLS_elements.svg)({
        ...{ class: "animate-spin -ml-1 mr-3 h-5 w-5 text-white" },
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
    __VLS_asFunctionalElement(__VLS_elements.svg, __VLS_elements.svg)({
        ...{ class: "w-5 h-5 mr-2" },
        fill: "none",
        stroke: "currentColor",
        viewBox: "0 0 24 24",
    });
    __VLS_asFunctionalElement(__VLS_elements.path)({
        'stroke-linecap': "round",
        'stroke-linejoin': "round",
        'stroke-width': "2",
        d: "M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z",
    });
}
(__VLS_ctx.isGeneratingProgress ? __VLS_ctx.t('loading') : __VLS_ctx.t('viewProgress'));
// @ts-ignore
[t, t, isGeneratingProgress,];
__VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
    ...{ onClick: (__VLS_ctx.onViewTrend) },
    disabled: (__VLS_ctx.isGeneratingTrend || !__VLS_ctx.selectedRepos.length),
    ...{ class: "inline-flex items-center px-6 py-3 text-base font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-md transition-colors" },
});
// @ts-ignore
[isGeneratingTrend, selectedRepos, onViewTrend,];
if (__VLS_ctx.isGeneratingTrend) {
    // @ts-ignore
    [isGeneratingTrend,];
    __VLS_asFunctionalElement(__VLS_elements.svg, __VLS_elements.svg)({
        ...{ class: "animate-spin -ml-1 mr-3 h-5 w-5 text-white" },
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
    __VLS_asFunctionalElement(__VLS_elements.svg, __VLS_elements.svg)({
        ...{ class: "w-5 h-5 mr-2" },
        fill: "none",
        stroke: "currentColor",
        viewBox: "0 0 24 24",
    });
    __VLS_asFunctionalElement(__VLS_elements.path)({
        'stroke-linecap': "round",
        'stroke-linejoin': "round",
        'stroke-width': "2",
        d: "M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z",
    });
}
(__VLS_ctx.isGeneratingTrend ? __VLS_ctx.t('loading') : __VLS_ctx.t('viewTrend'));
// @ts-ignore
[t, t, isGeneratingTrend,];
if (__VLS_ctx.hasSearchConditionsChanged) {
    // @ts-ignore
    [hasSearchConditionsChanged,];
    __VLS_asFunctionalElement(__VLS_elements.p, __VLS_elements.p)({
        ...{ class: "text-sm text-orange-600 mt-2" },
    });
    (__VLS_ctx.t('searchConditionsChanged'));
    // @ts-ignore
    [t,];
}
if (!__VLS_ctx.selectedRepos.length) {
    // @ts-ignore
    [selectedRepos,];
    __VLS_asFunctionalElement(__VLS_elements.p, __VLS_elements.p)({
        ...{ class: "mt-2 text-sm text-gray-500" },
    });
    (__VLS_ctx.t('selectAtLeastOneRepo'));
    // @ts-ignore
    [t,];
}
if (__VLS_ctx.reportData) {
    // @ts-ignore
    [reportData,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "space-y-6" },
        ref: "reportSection",
    });
    /** @type {typeof __VLS_ctx.reportSection} */ ;
    // @ts-ignore
    [reportSection,];
    if (__VLS_ctx.message) {
        // @ts-ignore
        [message,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: ([
                    'rounded-lg p-4 border',
                    __VLS_ctx.messageType === 'success' ? 'bg-green-50 border-green-200 text-green-800' :
                        __VLS_ctx.messageType === 'error' ? 'bg-red-50 border-red-200 text-red-800' :
                            'bg-gray-50 border-gray-200 text-gray-800'
                ]) },
        });
        // @ts-ignore
        [messageType, messageType,];
        (__VLS_ctx.message);
        // @ts-ignore
        [message,];
    }
    if (__VLS_ctx.showTechnicalPreview) {
        // @ts-ignore
        [showTechnicalPreview,];
        /** @type {[typeof TechnicalReportPreview, ]} */ ;
        // @ts-ignore
        const __VLS_4 = __VLS_asFunctionalComponent(TechnicalReportPreview, new TechnicalReportPreview({
            ...{ 'onRefresh': {} },
            jiraIssues: (__VLS_ctx.reportData.jiraIssues),
            commits: (__VLS_ctx.reportData.commits),
            timeRange: (__VLS_ctx.reportData.timeRange),
            defaultExpanded: (true),
            isRefreshing: (__VLS_ctx.isGeneratingProgress),
        }));
        const __VLS_5 = __VLS_4({
            ...{ 'onRefresh': {} },
            jiraIssues: (__VLS_ctx.reportData.jiraIssues),
            commits: (__VLS_ctx.reportData.commits),
            timeRange: (__VLS_ctx.reportData.timeRange),
            defaultExpanded: (true),
            isRefreshing: (__VLS_ctx.isGeneratingProgress),
        }, ...__VLS_functionalComponentArgsRest(__VLS_4));
        let __VLS_7;
        let __VLS_8;
        const __VLS_9 = ({ refresh: {} },
            { onRefresh: (__VLS_ctx.forceRefreshProgress) });
        // @ts-ignore
        [isGeneratingProgress, reportData, reportData, reportData, forceRefreshProgress,];
        var __VLS_6;
    }
    if (__VLS_ctx.showTrendPreview) {
        // @ts-ignore
        [showTrendPreview,];
        /** @type {[typeof TrendPreview, ]} */ ;
        // @ts-ignore
        const __VLS_11 = __VLS_asFunctionalComponent(TrendPreview, new TrendPreview({
            ...{ 'onRefresh': {} },
            jiraIssues: (__VLS_ctx.reportData.jiraIssues),
            commits: (__VLS_ctx.reportData.commits),
            timeRange: (__VLS_ctx.reportData.timeRange),
            isRefreshing: (__VLS_ctx.isGeneratingTrend),
        }));
        const __VLS_12 = __VLS_11({
            ...{ 'onRefresh': {} },
            jiraIssues: (__VLS_ctx.reportData.jiraIssues),
            commits: (__VLS_ctx.reportData.commits),
            timeRange: (__VLS_ctx.reportData.timeRange),
            isRefreshing: (__VLS_ctx.isGeneratingTrend),
        }, ...__VLS_functionalComponentArgsRest(__VLS_11));
        let __VLS_14;
        let __VLS_15;
        const __VLS_16 = ({ refresh: {} },
            { onRefresh: (__VLS_ctx.forceRefreshTrend) });
        // @ts-ignore
        [isGeneratingTrend, reportData, reportData, reportData, forceRefreshTrend,];
        var __VLS_13;
    }
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "bg-white rounded-lg shadow-sm border border-gray-200 p-6" },
    });
    __VLS_asFunctionalElement(__VLS_elements.h3, __VLS_elements.h3)({
        ...{ class: "text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2" },
    });
    (__VLS_ctx.t('statsOverview'));
    // @ts-ignore
    [t,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "grid grid-cols-2 md:grid-cols-4 gap-4" },
    });
    if (__VLS_ctx.getUnmatchedCommitsCount() > 0) {
        // @ts-ignore
        [getUnmatchedCommitsCount,];
        __VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
            ...{ onClick: (...[$event]) => {
                    if (!(__VLS_ctx.reportData))
                        return;
                    if (!(__VLS_ctx.getUnmatchedCommitsCount() > 0))
                        return;
                    __VLS_ctx.toggleSection('unmatched');
                    // @ts-ignore
                    [toggleSection,];
                } },
            ...{ class: ([
                    'bg-gradient-to-r from-blue-50 to-blue-100 rounded-lg p-4 text-center transition-all hover:shadow-md',
                    __VLS_ctx.expandedSections.unmatched ? 'ring-2 ring-blue-300' : ''
                ]) },
        });
        // @ts-ignore
        [expandedSections,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-2xl font-bold text-blue-600" },
        });
        (__VLS_ctx.getUnmatchedCommitsCount());
        // @ts-ignore
        [getUnmatchedCommitsCount,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-sm text-blue-700" },
        });
        (__VLS_ctx.t('unmatchedCommits'));
        // @ts-ignore
        [t,];
    }
    else {
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "bg-gradient-to-r from-blue-50 to-blue-100 rounded-lg p-4 text-center" },
        });
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-2xl font-bold text-blue-600" },
        });
        (__VLS_ctx.getUnmatchedCommitsCount());
        // @ts-ignore
        [getUnmatchedCommitsCount,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-sm text-blue-700" },
        });
        (__VLS_ctx.t('unmatchedCommits'));
        // @ts-ignore
        [t,];
    }
    if ((__VLS_ctx.reportData.jiraIssues?.length || 0) > 0) {
        // @ts-ignore
        [reportData,];
        __VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
            ...{ onClick: (...[$event]) => {
                    if (!(__VLS_ctx.reportData))
                        return;
                    if (!((__VLS_ctx.reportData.jiraIssues?.length || 0) > 0))
                        return;
                    __VLS_ctx.toggleSection('jiraIssues');
                    // @ts-ignore
                    [toggleSection,];
                } },
            ...{ class: ([
                    'bg-gradient-to-r from-green-50 to-green-100 rounded-lg p-4 text-center transition-all hover:shadow-md',
                    __VLS_ctx.expandedSections.jiraIssues ? 'ring-2 ring-green-300' : ''
                ]) },
        });
        // @ts-ignore
        [expandedSections,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-2xl font-bold text-green-600" },
        });
        (__VLS_ctx.reportData.jiraIssues?.length || 0);
        // @ts-ignore
        [reportData,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-sm text-green-700" },
        });
        (__VLS_ctx.t('relatedJiraIssues'));
        // @ts-ignore
        [t,];
    }
    else {
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "bg-gradient-to-r from-green-50 to-green-100 rounded-lg p-4 text-center" },
        });
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-2xl font-bold text-green-600" },
        });
        (__VLS_ctx.reportData.jiraIssues?.length || 0);
        // @ts-ignore
        [reportData,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-sm text-green-700" },
        });
        (__VLS_ctx.t('relatedJiraIssues'));
        // @ts-ignore
        [t,];
    }
    if (__VLS_ctx.getMatchedCommitsCount() > 0) {
        // @ts-ignore
        [getMatchedCommitsCount,];
        __VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
            ...{ onClick: (...[$event]) => {
                    if (!(__VLS_ctx.reportData))
                        return;
                    if (!(__VLS_ctx.getMatchedCommitsCount() > 0))
                        return;
                    __VLS_ctx.toggleSection('matching');
                    // @ts-ignore
                    [toggleSection,];
                } },
            ...{ class: ([
                    'bg-gradient-to-r from-purple-50 to-purple-100 rounded-lg p-4 text-center transition-all hover:shadow-md',
                    __VLS_ctx.expandedSections.matching ? 'ring-2 ring-purple-300' : ''
                ]) },
        });
        // @ts-ignore
        [expandedSections,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-2xl font-bold text-purple-600" },
        });
        (__VLS_ctx.getMatchedCommitsCount());
        // @ts-ignore
        [getMatchedCommitsCount,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-sm text-purple-700" },
        });
        (__VLS_ctx.t('matchedCommits'));
        // @ts-ignore
        [t,];
    }
    else {
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "bg-gradient-to-r from-purple-50 to-purple-100 rounded-lg p-4 text-center" },
        });
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-2xl font-bold text-purple-600" },
        });
        (__VLS_ctx.getMatchedCommitsCount());
        // @ts-ignore
        [getMatchedCommitsCount,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-sm text-purple-700" },
        });
        (__VLS_ctx.t('matchedCommits'));
        // @ts-ignore
        [t,];
    }
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "bg-gradient-to-r from-orange-50 to-orange-100 rounded-lg p-4 text-center" },
    });
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "text-2xl font-bold text-orange-600" },
    });
    (__VLS_ctx.getMatchSuccessRate());
    // @ts-ignore
    [getMatchSuccessRate,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "text-sm text-orange-700" },
    });
    (__VLS_ctx.t('matchRate'));
    // @ts-ignore
    [t,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "mt-4 p-3 bg-gray-50 rounded-lg" },
    });
    __VLS_asFunctionalElement(__VLS_elements.p, __VLS_elements.p)({
        ...{ class: "text-sm text-gray-600" },
    });
    __VLS_asFunctionalElement(__VLS_elements.strong, __VLS_elements.strong)({});
    (__VLS_ctx.t('reportTimeRange'));
    // @ts-ignore
    [t,];
    (__VLS_ctx.formatReportTimeRange());
    // @ts-ignore
    [formatReportTimeRange,];
    __VLS_asFunctionalElement(__VLS_elements.strong, __VLS_elements.strong)({});
    (__VLS_ctx.t('repositoriesLabel'));
    // @ts-ignore
    [t,];
    (__VLS_ctx.reportData?.repositories && Array.isArray(__VLS_ctx.reportData.repositories) ? __VLS_ctx.reportData.repositories.join(', ') : '');
    // @ts-ignore
    [reportData, reportData, reportData,];
    if (__VLS_ctx.getUnmatchedCommits().length > 0 && __VLS_ctx.expandedSections.unmatched) {
        // @ts-ignore
        [expandedSections, getUnmatchedCommits,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "bg-white rounded-lg shadow-sm border border-gray-200" },
            ref: "unmatchedSection",
        });
        /** @type {typeof __VLS_ctx.unmatchedSection} */ ;
        // @ts-ignore
        [unmatchedSection,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "p-6 border-b border-gray-200" },
        });
        __VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
            ...{ onClick: (...[$event]) => {
                    if (!(__VLS_ctx.reportData))
                        return;
                    if (!(__VLS_ctx.getUnmatchedCommits().length > 0 && __VLS_ctx.expandedSections.unmatched))
                        return;
                    __VLS_ctx.toggleSection('unmatched');
                    // @ts-ignore
                    [toggleSection,];
                } },
            ...{ class: "w-full flex items-center justify-between text-left" },
        });
        __VLS_asFunctionalElement(__VLS_elements.h3, __VLS_elements.h3)({
            ...{ class: "text-lg font-semibold text-gray-900 flex items-center gap-2" },
        });
        (__VLS_ctx.t('unmatchedCommitsTitle'));
        (__VLS_ctx.getUnmatchedCommitsCount());
        // @ts-ignore
        [t, getUnmatchedCommitsCount,];
        __VLS_asFunctionalElement(__VLS_elements.svg, __VLS_elements.svg)({
            ...{ class: (['w-5 h-5 transition-transform', __VLS_ctx.expandedSections.unmatched ? 'rotate-180' : '']) },
            fill: "none",
            stroke: "currentColor",
            viewBox: "0 0 24 24",
        });
        // @ts-ignore
        [expandedSections,];
        __VLS_asFunctionalElement(__VLS_elements.path, __VLS_elements.path)({
            'stroke-linecap': "round",
            'stroke-linejoin': "round",
            'stroke-width': "2",
            d: "M19 9l-7 7-7-7",
        });
        if (__VLS_ctx.expandedSections.unmatched) {
            // @ts-ignore
            [expandedSections,];
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ class: "p-6" },
            });
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ class: "space-y-3" },
            });
            for (const [commit] of __VLS_getVForSourceType((__VLS_ctx.getUnmatchedCommits().slice(0, 20)))) {
                // @ts-ignore
                [getUnmatchedCommits,];
                __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                    key: (commit.sha),
                    ...{ class: "p-4 border border-gray-200 rounded-lg" },
                });
                __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                    ...{ class: "flex items-start gap-3" },
                });
                __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                    ...{ class: "flex-shrink-0" },
                });
                __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
                    ...{ class: "inline-flex items-center px-2 py-1 rounded text-xs font-mono bg-gray-100 text-gray-800" },
                });
                (commit.sha.substring(0, 7));
                __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                    ...{ class: "flex-1 min-w-0" },
                });
                __VLS_asFunctionalElement(__VLS_elements.p, __VLS_elements.p)({
                    ...{ class: "text-sm font-medium text-gray-900" },
                });
                (commit.message.split('\n')[0]);
                __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                    ...{ class: "mt-1 flex items-center gap-4 text-sm text-gray-600" },
                });
                __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
                (commit.author.name);
                __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
                (new Date(commit.author.date).toLocaleDateString('zh-CN'));
                if (__VLS_ctx.getCommitRepository(commit)) {
                    // @ts-ignore
                    [getCommitRepository,];
                    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
                    (__VLS_ctx.getCommitRepository(commit));
                    // @ts-ignore
                    [getCommitRepository,];
                }
                __VLS_asFunctionalElement(__VLS_elements.a, __VLS_elements.a)({
                    href: (commit.url),
                    target: "_blank",
                    ...{ class: "flex-shrink-0 text-gray-400 hover:text-gray-600" },
                });
                __VLS_asFunctionalElement(__VLS_elements.svg, __VLS_elements.svg)({
                    ...{ class: "w-5 h-5" },
                    fill: "none",
                    stroke: "currentColor",
                    viewBox: "0 0 24 24",
                });
                __VLS_asFunctionalElement(__VLS_elements.path, __VLS_elements.path)({
                    'stroke-linecap': "round",
                    'stroke-linejoin': "round",
                    'stroke-width': "2",
                    d: "M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14",
                });
            }
            if (__VLS_ctx.getUnmatchedCommits().length > 20) {
                // @ts-ignore
                [getUnmatchedCommits,];
                __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                    ...{ class: "text-center py-4" },
                });
                __VLS_asFunctionalElement(__VLS_elements.p, __VLS_elements.p)({
                    ...{ class: "text-sm text-gray-500" },
                });
                (__VLS_ctx.t('moreUnmatchedCommits'));
                (__VLS_ctx.getUnmatchedCommits().length - 20);
                // @ts-ignore
                [t, getUnmatchedCommits,];
            }
        }
    }
    if (__VLS_ctx.reportData.jiraIssues && __VLS_ctx.reportData.jiraIssues.length > 0 && __VLS_ctx.expandedSections.jiraIssues) {
        // @ts-ignore
        [reportData, reportData, expandedSections,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "bg-white rounded-lg shadow-sm border border-gray-200" },
            ref: "jiraSection",
        });
        /** @type {typeof __VLS_ctx.jiraSection} */ ;
        // @ts-ignore
        [jiraSection,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "p-6 border-b border-gray-200" },
        });
        __VLS_asFunctionalElement(__VLS_elements.h3, __VLS_elements.h3)({
            ...{ class: "text-lg font-semibold text-gray-900 flex items-center gap-2" },
        });
        (__VLS_ctx.t('relatedJiraIssuesTitle'));
        (__VLS_ctx.reportData.jiraIssues.length);
        // @ts-ignore
        [t, reportData,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "p-6" },
        });
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "space-y-3" },
        });
        for (const [issue] of __VLS_getVForSourceType((__VLS_ctx.reportData.jiraIssues))) {
            // @ts-ignore
            [reportData,];
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ onClick: (...[$event]) => {
                        if (!(__VLS_ctx.reportData))
                            return;
                        if (!(__VLS_ctx.reportData.jiraIssues && __VLS_ctx.reportData.jiraIssues.length > 0 && __VLS_ctx.expandedSections.jiraIssues))
                            return;
                        __VLS_ctx.openJiraIssue(issue.key);
                        // @ts-ignore
                        [openJiraIssue,];
                    } },
                key: (issue.key),
                ...{ class: "p-4 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer" },
            });
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ class: "flex items-start justify-between" },
            });
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ class: "flex-1" },
            });
            __VLS_asFunctionalElement(__VLS_elements.h4, __VLS_elements.h4)({
                ...{ class: "font-medium text-gray-900" },
            });
            (issue.key);
            (issue.summary);
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ class: "mt-1 flex items-center gap-4 text-sm text-gray-600" },
            });
            __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
                ...{ class: "inline-flex items-center px-2 py-1 rounded-full text-xs font-medium" },
                ...{ class: (issue.status === 'Done' ? 'bg-green-100 text-green-800' : 'bg-blue-100 text-blue-800') },
            });
            (issue.status);
            if (issue.assignee) {
                __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
                (issue.assignee);
            }
            __VLS_asFunctionalElement(__VLS_elements.svg, __VLS_elements.svg)({
                ...{ class: "w-5 h-5 text-gray-400" },
                fill: "none",
                stroke: "currentColor",
                viewBox: "0 0 24 24",
            });
            __VLS_asFunctionalElement(__VLS_elements.path, __VLS_elements.path)({
                'stroke-linecap': "round",
                'stroke-linejoin': "round",
                'stroke-width': "2",
                d: "M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14",
            });
        }
    }
    if (__VLS_ctx.getMatchedCommitsCount() > 0 && __VLS_ctx.expandedSections.matching) {
        // @ts-ignore
        [expandedSections, getMatchedCommitsCount,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "bg-white rounded-lg shadow-sm border border-gray-200" },
            ref: "matchingSection",
        });
        /** @type {typeof __VLS_ctx.matchingSection} */ ;
        // @ts-ignore
        [matchingSection,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "p-6 border-b border-gray-200" },
        });
        __VLS_asFunctionalElement(__VLS_elements.h3, __VLS_elements.h3)({
            ...{ class: "text-lg font-semibold text-gray-900 flex items-center gap-2" },
        });
        (__VLS_ctx.t('matchedCommitsTitle'));
        (__VLS_ctx.getMatchedCommitsCount());
        // @ts-ignore
        [t, getMatchedCommitsCount,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "p-6" },
        });
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "space-y-3" },
        });
        for (const [commit] of __VLS_getVForSourceType((__VLS_ctx.reportData.commits.filter(c => c.relatedIssues && c.relatedIssues.length > 0).slice(0, 20)))) {
            // @ts-ignore
            [reportData,];
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                key: (commit.sha),
                ...{ class: "p-4 border border-gray-200 rounded-lg" },
            });
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ class: "flex items-start gap-3" },
            });
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ class: "flex-shrink-0" },
            });
            __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
                ...{ class: "inline-flex items-center px-2 py-1 rounded text-xs font-mono bg-gray-100 text-gray-800" },
            });
            (commit.sha.substring(0, 7));
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ class: "flex-1 min-w-0" },
            });
            __VLS_asFunctionalElement(__VLS_elements.p, __VLS_elements.p)({
                ...{ class: "text-sm font-medium text-gray-900" },
            });
            (commit.message.split('\n')[0]);
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ class: "mt-1 flex items-center gap-4 text-sm text-gray-600" },
            });
            __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
            (commit.author.name);
            __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
            (new Date(commit.author.date).toLocaleDateString('zh-CN'));
            if (__VLS_ctx.getCommitRepository(commit)) {
                // @ts-ignore
                [getCommitRepository,];
                __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
                (__VLS_ctx.getCommitRepository(commit));
                // @ts-ignore
                [getCommitRepository,];
            }
            if (commit.relatedIssues && commit.relatedIssues.length > 0) {
                __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                    ...{ class: "mt-2" },
                });
                __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                    ...{ class: "flex flex-wrap gap-2" },
                });
                for (const [issue] of __VLS_getVForSourceType((commit.relatedIssues))) {
                    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
                        key: (issue.key),
                        ...{ class: "inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800" },
                    });
                    (issue.key);
                }
            }
            __VLS_asFunctionalElement(__VLS_elements.a, __VLS_elements.a)({
                href: (commit.url),
                target: "_blank",
                ...{ class: "flex-shrink-0 text-gray-400 hover:text-gray-600" },
            });
            __VLS_asFunctionalElement(__VLS_elements.svg, __VLS_elements.svg)({
                ...{ class: "w-5 h-5" },
                fill: "none",
                stroke: "currentColor",
                viewBox: "0 0 24 24",
            });
            __VLS_asFunctionalElement(__VLS_elements.path, __VLS_elements.path)({
                'stroke-linecap': "round",
                'stroke-linejoin': "round",
                'stroke-width': "2",
                d: "M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14",
            });
        }
        if (__VLS_ctx.getMatchedCommitsCount() > 20) {
            // @ts-ignore
            [getMatchedCommitsCount,];
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ class: "text-center py-4" },
            });
            __VLS_asFunctionalElement(__VLS_elements.p, __VLS_elements.p)({
                ...{ class: "text-sm text-gray-500" },
            });
            (__VLS_ctx.t('moreMatchedCommits'));
            (__VLS_ctx.getMatchedCommitsCount() - 20);
            // @ts-ignore
            [t, getMatchedCommitsCount,];
        }
    }
}
/** @type {__VLS_StyleScopedClasses['min-h-screen']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-gray-50']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-white']} */ ;
/** @type {__VLS_StyleScopedClasses['shadow-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['border-b']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-200']} */ ;
/** @type {__VLS_StyleScopedClasses['max-w-7xl']} */ ;
/** @type {__VLS_StyleScopedClasses['mx-auto']} */ ;
/** @type {__VLS_StyleScopedClasses['px-4']} */ ;
/** @type {__VLS_StyleScopedClasses['sm:px-6']} */ ;
/** @type {__VLS_StyleScopedClasses['lg:px-8']} */ ;
/** @type {__VLS_StyleScopedClasses['py-6']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['justify-between']} */ ;
/** @type {__VLS_StyleScopedClasses['text-3xl']} */ ;
/** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-3']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-600']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-3']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-gray-100']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['p-1']} */ ;
/** @type {__VLS_StyleScopedClasses['px-4']} */ ;
/** @type {__VLS_StyleScopedClasses['py-2']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-md']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-colors']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-white']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['shadow-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['px-4']} */ ;
/** @type {__VLS_StyleScopedClasses['py-2']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-md']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-colors']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-600']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:bg-white']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
/** @type {__VLS_StyleScopedClasses['w-4']} */ ;
/** @type {__VLS_StyleScopedClasses['h-4']} */ ;
/** @type {__VLS_StyleScopedClasses['inline-flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['px-3']} */ ;
/** @type {__VLS_StyleScopedClasses['py-1']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-full']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-blue-100']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-800']} */ ;
/** @type {__VLS_StyleScopedClasses['animate-spin']} */ ;
/** @type {__VLS_StyleScopedClasses['-ml-1']} */ ;
/** @type {__VLS_StyleScopedClasses['mr-2']} */ ;
/** @type {__VLS_StyleScopedClasses['h-4']} */ ;
/** @type {__VLS_StyleScopedClasses['w-4']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['opacity-25']} */ ;
/** @type {__VLS_StyleScopedClasses['opacity-75']} */ ;
/** @type {__VLS_StyleScopedClasses['max-w-7xl']} */ ;
/** @type {__VLS_StyleScopedClasses['mx-auto']} */ ;
/** @type {__VLS_StyleScopedClasses['px-4']} */ ;
/** @type {__VLS_StyleScopedClasses['sm:px-6']} */ ;
/** @type {__VLS_StyleScopedClasses['lg:px-8']} */ ;
/** @type {__VLS_StyleScopedClasses['py-8']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-8']} */ ;
/** @type {__VLS_StyleScopedClasses['grid']} */ ;
/** @type {__VLS_StyleScopedClasses['grid-cols-1']} */ ;
/** @type {__VLS_StyleScopedClasses['lg:grid-cols-3']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-6']} */ ;
/** @type {__VLS_StyleScopedClasses['lg:col-span-1']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-white']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['shadow-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-200']} */ ;
/** @type {__VLS_StyleScopedClasses['p-6']} */ ;
/** @type {__VLS_StyleScopedClasses['text-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-4']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
/** @type {__VLS_StyleScopedClasses['w-5']} */ ;
/** @type {__VLS_StyleScopedClasses['h-5']} */ ;
/** @type {__VLS_StyleScopedClasses['text-indigo-600']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-4']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-gray-100']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['p-1']} */ ;
/** @type {__VLS_StyleScopedClasses['flex-1']} */ ;
/** @type {__VLS_StyleScopedClasses['py-2']} */ ;
/** @type {__VLS_StyleScopedClasses['px-3']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-md']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-colors']} */ ;
/** @type {__VLS_StyleScopedClasses['flex-1']} */ ;
/** @type {__VLS_StyleScopedClasses['py-2']} */ ;
/** @type {__VLS_StyleScopedClasses['px-3']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-md']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-colors']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-3']} */ ;
/** @type {__VLS_StyleScopedClasses['block']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-700']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-2']} */ ;
/** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['slider-container']} */ ;
/** @type {__VLS_StyleScopedClasses['w-full']} */ ;
/** @type {__VLS_StyleScopedClasses['h-2']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-gray-200']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['appearance-none']} */ ;
/** @type {__VLS_StyleScopedClasses['cursor-pointer']} */ ;
/** @type {__VLS_StyleScopedClasses['slider']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['justify-between']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-1']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-blue-50']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['p-3']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-700']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-3']} */ ;
/** @type {__VLS_StyleScopedClasses['block']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-700']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-1']} */ ;
/** @type {__VLS_StyleScopedClasses['w-full']} */ ;
/** @type {__VLS_StyleScopedClasses['px-3']} */ ;
/** @type {__VLS_StyleScopedClasses['py-2']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-300']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-md']} */ ;
/** @type {__VLS_StyleScopedClasses['focus:ring-2']} */ ;
/** @type {__VLS_StyleScopedClasses['focus:ring-blue-500']} */ ;
/** @type {__VLS_StyleScopedClasses['focus:border-blue-500']} */ ;
/** @type {__VLS_StyleScopedClasses['block']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-700']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-1']} */ ;
/** @type {__VLS_StyleScopedClasses['w-full']} */ ;
/** @type {__VLS_StyleScopedClasses['px-3']} */ ;
/** @type {__VLS_StyleScopedClasses['py-2']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-300']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-md']} */ ;
/** @type {__VLS_StyleScopedClasses['focus:ring-2']} */ ;
/** @type {__VLS_StyleScopedClasses['focus:ring-blue-500']} */ ;
/** @type {__VLS_StyleScopedClasses['focus:border-blue-500']} */ ;
/** @type {__VLS_StyleScopedClasses['lg:col-span-2']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-white']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['shadow-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-200']} */ ;
/** @type {__VLS_StyleScopedClasses['p-6']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['flex-col']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['flex-row']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-3']} */ ;
/** @type {__VLS_StyleScopedClasses['inline-flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['px-6']} */ ;
/** @type {__VLS_StyleScopedClasses['py-3']} */ ;
/** @type {__VLS_StyleScopedClasses['text-base']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['text-white']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:bg-blue-700']} */ ;
/** @type {__VLS_StyleScopedClasses['disabled:opacity-50']} */ ;
/** @type {__VLS_StyleScopedClasses['disabled:cursor-not-allowed']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-md']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-colors']} */ ;
/** @type {__VLS_StyleScopedClasses['animate-spin']} */ ;
/** @type {__VLS_StyleScopedClasses['-ml-1']} */ ;
/** @type {__VLS_StyleScopedClasses['mr-3']} */ ;
/** @type {__VLS_StyleScopedClasses['h-5']} */ ;
/** @type {__VLS_StyleScopedClasses['w-5']} */ ;
/** @type {__VLS_StyleScopedClasses['text-white']} */ ;
/** @type {__VLS_StyleScopedClasses['opacity-25']} */ ;
/** @type {__VLS_StyleScopedClasses['opacity-75']} */ ;
/** @type {__VLS_StyleScopedClasses['w-5']} */ ;
/** @type {__VLS_StyleScopedClasses['h-5']} */ ;
/** @type {__VLS_StyleScopedClasses['mr-2']} */ ;
/** @type {__VLS_StyleScopedClasses['inline-flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['px-6']} */ ;
/** @type {__VLS_StyleScopedClasses['py-3']} */ ;
/** @type {__VLS_StyleScopedClasses['text-base']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['text-white']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-indigo-600']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:bg-indigo-700']} */ ;
/** @type {__VLS_StyleScopedClasses['disabled:opacity-50']} */ ;
/** @type {__VLS_StyleScopedClasses['disabled:cursor-not-allowed']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-md']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-colors']} */ ;
/** @type {__VLS_StyleScopedClasses['animate-spin']} */ ;
/** @type {__VLS_StyleScopedClasses['-ml-1']} */ ;
/** @type {__VLS_StyleScopedClasses['mr-3']} */ ;
/** @type {__VLS_StyleScopedClasses['h-5']} */ ;
/** @type {__VLS_StyleScopedClasses['w-5']} */ ;
/** @type {__VLS_StyleScopedClasses['text-white']} */ ;
/** @type {__VLS_StyleScopedClasses['opacity-25']} */ ;
/** @type {__VLS_StyleScopedClasses['opacity-75']} */ ;
/** @type {__VLS_StyleScopedClasses['w-5']} */ ;
/** @type {__VLS_StyleScopedClasses['h-5']} */ ;
/** @type {__VLS_StyleScopedClasses['mr-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-orange-600']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-2']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-6']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['p-4']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-white']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['shadow-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-200']} */ ;
/** @type {__VLS_StyleScopedClasses['p-6']} */ ;
/** @type {__VLS_StyleScopedClasses['text-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-4']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
/** @type {__VLS_StyleScopedClasses['grid']} */ ;
/** @type {__VLS_StyleScopedClasses['grid-cols-2']} */ ;
/** @type {__VLS_StyleScopedClasses['md:grid-cols-4']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-4']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-gradient-to-r']} */ ;
/** @type {__VLS_StyleScopedClasses['from-blue-50']} */ ;
/** @type {__VLS_StyleScopedClasses['to-blue-100']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['p-4']} */ ;
/** @type {__VLS_StyleScopedClasses['text-center']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-all']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:shadow-md']} */ ;
/** @type {__VLS_StyleScopedClasses['text-2xl']} */ ;
/** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-700']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-gradient-to-r']} */ ;
/** @type {__VLS_StyleScopedClasses['from-blue-50']} */ ;
/** @type {__VLS_StyleScopedClasses['to-blue-100']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['p-4']} */ ;
/** @type {__VLS_StyleScopedClasses['text-center']} */ ;
/** @type {__VLS_StyleScopedClasses['text-2xl']} */ ;
/** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-700']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-gradient-to-r']} */ ;
/** @type {__VLS_StyleScopedClasses['from-green-50']} */ ;
/** @type {__VLS_StyleScopedClasses['to-green-100']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['p-4']} */ ;
/** @type {__VLS_StyleScopedClasses['text-center']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-all']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:shadow-md']} */ ;
/** @type {__VLS_StyleScopedClasses['text-2xl']} */ ;
/** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-green-600']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-green-700']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-gradient-to-r']} */ ;
/** @type {__VLS_StyleScopedClasses['from-green-50']} */ ;
/** @type {__VLS_StyleScopedClasses['to-green-100']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['p-4']} */ ;
/** @type {__VLS_StyleScopedClasses['text-center']} */ ;
/** @type {__VLS_StyleScopedClasses['text-2xl']} */ ;
/** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-green-600']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-green-700']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-gradient-to-r']} */ ;
/** @type {__VLS_StyleScopedClasses['from-purple-50']} */ ;
/** @type {__VLS_StyleScopedClasses['to-purple-100']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['p-4']} */ ;
/** @type {__VLS_StyleScopedClasses['text-center']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-all']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:shadow-md']} */ ;
/** @type {__VLS_StyleScopedClasses['text-2xl']} */ ;
/** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-purple-600']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-purple-700']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-gradient-to-r']} */ ;
/** @type {__VLS_StyleScopedClasses['from-purple-50']} */ ;
/** @type {__VLS_StyleScopedClasses['to-purple-100']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['p-4']} */ ;
/** @type {__VLS_StyleScopedClasses['text-center']} */ ;
/** @type {__VLS_StyleScopedClasses['text-2xl']} */ ;
/** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-purple-600']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-purple-700']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-gradient-to-r']} */ ;
/** @type {__VLS_StyleScopedClasses['from-orange-50']} */ ;
/** @type {__VLS_StyleScopedClasses['to-orange-100']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['p-4']} */ ;
/** @type {__VLS_StyleScopedClasses['text-center']} */ ;
/** @type {__VLS_StyleScopedClasses['text-2xl']} */ ;
/** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-orange-600']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-orange-700']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-4']} */ ;
/** @type {__VLS_StyleScopedClasses['p-3']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-gray-50']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-600']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-white']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['shadow-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-200']} */ ;
/** @type {__VLS_StyleScopedClasses['p-6']} */ ;
/** @type {__VLS_StyleScopedClasses['border-b']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-200']} */ ;
/** @type {__VLS_StyleScopedClasses['w-full']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['justify-between']} */ ;
/** @type {__VLS_StyleScopedClasses['text-left']} */ ;
/** @type {__VLS_StyleScopedClasses['text-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
/** @type {__VLS_StyleScopedClasses['w-5']} */ ;
/** @type {__VLS_StyleScopedClasses['h-5']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-transform']} */ ;
/** @type {__VLS_StyleScopedClasses['p-6']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-3']} */ ;
/** @type {__VLS_StyleScopedClasses['p-4']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-200']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-start']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-3']} */ ;
/** @type {__VLS_StyleScopedClasses['flex-shrink-0']} */ ;
/** @type {__VLS_StyleScopedClasses['inline-flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['px-2']} */ ;
/** @type {__VLS_StyleScopedClasses['py-1']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['font-mono']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-gray-100']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-800']} */ ;
/** @type {__VLS_StyleScopedClasses['flex-1']} */ ;
/** @type {__VLS_StyleScopedClasses['min-w-0']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-1']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-4']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-600']} */ ;
/** @type {__VLS_StyleScopedClasses['flex-shrink-0']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-400']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:text-gray-600']} */ ;
/** @type {__VLS_StyleScopedClasses['w-5']} */ ;
/** @type {__VLS_StyleScopedClasses['h-5']} */ ;
/** @type {__VLS_StyleScopedClasses['text-center']} */ ;
/** @type {__VLS_StyleScopedClasses['py-4']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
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
/** @type {__VLS_StyleScopedClasses['p-6']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-3']} */ ;
/** @type {__VLS_StyleScopedClasses['p-4']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-200']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:bg-gray-50']} */ ;
/** @type {__VLS_StyleScopedClasses['cursor-pointer']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-start']} */ ;
/** @type {__VLS_StyleScopedClasses['justify-between']} */ ;
/** @type {__VLS_StyleScopedClasses['flex-1']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-1']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-4']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-600']} */ ;
/** @type {__VLS_StyleScopedClasses['inline-flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['px-2']} */ ;
/** @type {__VLS_StyleScopedClasses['py-1']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-full']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['w-5']} */ ;
/** @type {__VLS_StyleScopedClasses['h-5']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-400']} */ ;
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
/** @type {__VLS_StyleScopedClasses['p-6']} */ ;
/** @type {__VLS_StyleScopedClasses['space-y-3']} */ ;
/** @type {__VLS_StyleScopedClasses['p-4']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-200']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-start']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-3']} */ ;
/** @type {__VLS_StyleScopedClasses['flex-shrink-0']} */ ;
/** @type {__VLS_StyleScopedClasses['inline-flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['px-2']} */ ;
/** @type {__VLS_StyleScopedClasses['py-1']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['font-mono']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-gray-100']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-800']} */ ;
/** @type {__VLS_StyleScopedClasses['flex-1']} */ ;
/** @type {__VLS_StyleScopedClasses['min-w-0']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-1']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-4']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-600']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-2']} */ ;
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
/** @type {__VLS_StyleScopedClasses['bg-blue-100']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-800']} */ ;
/** @type {__VLS_StyleScopedClasses['flex-shrink-0']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-400']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:text-gray-600']} */ ;
/** @type {__VLS_StyleScopedClasses['w-5']} */ ;
/** @type {__VLS_StyleScopedClasses['h-5']} */ ;
/** @type {__VLS_StyleScopedClasses['text-center']} */ ;
/** @type {__VLS_StyleScopedClasses['py-4']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
var __VLS_dollars;
const __VLS_self = (await import('vue')).defineComponent({
    setup: () => ({
        RepositoryManager: RepositoryManager,
        TechnicalReportPreview: TechnicalReportPreview,
        TrendPreview: TrendPreview,
        t: t,
        formatDateRange: formatDateRange,
        reportSection: reportSection,
        unmatchedSection: unmatchedSection,
        jiraSection: jiraSection,
        matchingSection: matchingSection,
        timeMode: timeMode,
        quickDays: quickDays,
        customStartDate: customStartDate,
        customEndDate: customEndDate,
        reportData: reportData,
        isGenerating: isGenerating,
        projectIconUrl: projectIconUrl,
        message: message,
        messageType: messageType,
        hasSearchConditionsChanged: hasSearchConditionsChanged,
        expandedSections: expandedSections,
        isGeneratingProgress: isGeneratingProgress,
        isGeneratingTrend: isGeneratingTrend,
        selectedRepos: selectedRepos,
        showTechnicalPreview: showTechnicalPreview,
        showTrendPreview: showTrendPreview,
        getCommitRepository: getCommitRepository,
        onViewProgress: onViewProgress,
        forceRefreshProgress: forceRefreshProgress,
        forceRefreshTrend: forceRefreshTrend,
        onViewTrend: onViewTrend,
        openJiraIssue: openJiraIssue,
        toggleSection: toggleSection,
        getMatchedCommitsCount: getMatchedCommitsCount,
        getMatchSuccessRate: getMatchSuccessRate,
        formatReportTimeRange: formatReportTimeRange,
        getUnmatchedCommits: getUnmatchedCommits,
        getUnmatchedCommitsCount: getUnmatchedCommitsCount,
        switchToView: switchToView,
    }),
});
export default (await import('vue')).defineComponent({
    setup: () => (__VLS_exposed),
});
; /* PartiallyEnd: #4569/main.vue */
//# sourceMappingURL=DeveloperReport.vue.js.map