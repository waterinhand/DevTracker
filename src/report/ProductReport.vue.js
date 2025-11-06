const cachedConditions = ref({});
if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get([
        'productCachedRepo',
        'productCachedFilterMode',
        'productCachedFixVersion',
        'productCachedTimeMode',
        'productCachedQuickDays',
        'productCachedCustomStartDate',
        'productCachedCustomEndDate'
    ], result => {
        cachedConditions.value = result;
    });
}
const hasSearchConditionsChanged = computed(() => {
    const cached = cachedConditions.value;
    const repoChanged = cached?.productCachedRepo !== selectedRepo.value;
    const modeChanged = cached?.productCachedFilterMode !== filterMode.value;
    const versionChanged = cached?.productCachedFixVersion !== fixVersion.value;
    const timeModeChanged = cached?.productCachedTimeMode !== timeMode.value;
    const quickDaysChanged = cached?.productCachedQuickDays !== quickDays.value;
    const customStartChanged = cached?.productCachedCustomStartDate !== customStartDate.value;
    const customEndChanged = cached?.productCachedCustomEndDate !== customEndDate.value;
    return repoChanged || modeChanged || versionChanged || timeModeChanged || quickDaysChanged || customStartChanged || customEndChanged;
});
import { ref, computed, onMounted, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import JiraIssueList from '../components/report/JiraIssueList.vue';
import CommitList from '../components/report/CommitList.vue';
import MatchingResults from '../components/report/MatchingResults.vue';
import ProductTrendPreview from '../components/report/ProductTrendPreview.vue';
import ProductReleasePreview from '../components/report/ProductReleasePreview.vue';
import { useJira } from '../composables/useJira';
import { useGitHub } from '../composables/useGitHub';
import { useMatching } from '../composables/useMatching';
const { t, locale } = useI18n();
// 监听 chrome.storage.local 的 locale 变化，实现多页面语言同步
if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get(['locale'], (result) => {
        if (result.locale && (result.locale === 'en' || result.locale === 'zh')) {
            locale.value = result.locale;
        }
    });
    chrome.storage.onChanged.addListener(async (changes) => {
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
const { searchJiraIssues, getRecentFixVersions, jiraConfig, loadJiraConfig, getJiraFields, getFieldValues } = useJira();
const { fetchCommits, githubConfig, loadGitHubConfig } = useGitHub();
const { performSmartMatching } = useMatching();
// 状态
const isGenerating = ref(false);
const isGeneratingProgress = ref(false);
const isGeneratingTrend = ref(false);
const projectIconUrl = chrome.runtime.getURL('icons/project.svg');
const filterMode = ref('version'); // 筛选模式：默认按版本
const timeMode = ref('quick');
const quickDays = ref(30);
const customStartDate = ref('');
const customEndDate = ref('');
const fixVersion = ref('');
const jiraFilterField = ref(''); // Jira 筛选字段，初始为空，将在加载字段后设置
const isCustomFieldMode = ref(false); // 是否处于自定义字段模式
const customFieldSearch = ref(''); // 自定义字段搜索关键词
const availableJiraFields = ref([
    // 默认字段
    { id: 'fixVersions', name: 'Fix Version' },
    { id: 'labels', name: 'Labels' },
    { id: 'priority', name: 'Priority' },
    { id: 'status', name: 'Status' },
    { id: 'components', name: 'Components' }
]);
const allJiraFields = ref([]); // 存储所有字段（包括自定义字段）
const isLoadingFields = ref(false);
const jiraFilterFieldName = computed(() => {
    if (jiraFilterField.value === '__custom__') {
        return locale.value === 'zh' ? '自定义字段' : 'Custom Field';
    }
    // 优先从所有字段中查找（更完整）
    if (allJiraFields.value.length > 0) {
        const allField = allJiraFields.value.find(f => f.id === jiraFilterField.value);
        if (allField)
            return allField.name;
    }
    // 其次从常用字段中查找
    const field = availableJiraFields.value.find(f => f.id === jiraFilterField.value);
    if (field)
        return field.name;
    // 如果都找不到，返回通用名称
    return locale.value === 'zh' ? '字段值' : 'Field Value';
});
// 用于下拉框显示的字段列表（包含当前选中的自定义字段）
const displayJiraFields = computed(() => {
    // 如果当前选中的字段不在常用字段列表中，需要添加进去
    if (jiraFilterField.value &&
        jiraFilterField.value !== '__custom__' &&
        !availableJiraFields.value.some(f => f.id === jiraFilterField.value)) {
        const currentField = allJiraFields.value.find(f => f.id === jiraFilterField.value);
        if (currentField) {
            return [...availableJiraFields.value, currentField];
        }
    }
    return availableJiraFields.value;
});
// 过滤后的自定义字段列表
const filteredCustomFields = computed(() => {
    if (!customFieldSearch.value.trim()) {
        return allJiraFields.value.filter(f => f.id.startsWith('customfield_') ||
            !availableJiraFields.value.some(af => af.id === f.id));
    }
    const searchTerm = customFieldSearch.value.toLowerCase();
    return allJiraFields.value.filter(f => (f.id.startsWith('customfield_') || !availableJiraFields.value.some(af => af.id === f.id)) &&
        (f.name.toLowerCase().includes(searchTerm) || f.id.toLowerCase().includes(searchTerm)));
});
// 预览显示状态
const showTrendPreview = ref(false);
const showProgressPreview = ref(false);
// 展开的部分
const expandedSections = ref({
    jiraIssues: false,
    commits: false,
    matching: false
});
// Fix Version 自动补全相关
const availableVersions = ref([]);
const isLoadingVersions = ref(false);
const showVersionSuggestions = ref(false);
let inputDebounceTimer = null; // 防抖计时器
// 仓库管理错误提示
const repoErrorMessage = ref('');
const showRepoError = ref(false);
// 过滤后的版本列表
const filteredVersions = computed(() => {
    if (!fixVersion.value.trim()) {
        return availableVersions.value;
    }
    const searchTerm = fixVersion.value.toLowerCase();
    return availableVersions.value.filter(v => v.name.toLowerCase().includes(searchTerm));
});
// 仓库管理 - 使用独立的存储键
const repositories = ref([]);
const selectedRepo = ref('');
const newRepoUrl = ref('');
// 数据
const jiraIssues = ref([]);
const commits = ref([]);
// 当前时间范围（用于 TrendPreview）
const currentTimeRange = computed(() => {
    if (filterMode.value === 'version') {
        // 按版本筛选模式：返回最近90天
        const endDate = new Date();
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - 90);
        return {
            startDate,
            endDate
        };
    }
    else {
        // 按时间筛选模式：返回实际的时间范围
        const dateRange = getDateRange();
        return {
            startDate: new Date(dateRange.since),
            endDate: new Date(dateRange.until)
        };
    }
});
const canGenerate = computed(() => {
    // 确保 repositories 是数组
    const repoList = Array.isArray(repositories.value) ? repositories.value : [];
    const hasRepo = selectedRepo.value && selectedRepo.value.trim() !== '' && repoList.length > 0;
    if (filterMode.value === 'version') {
        // 按版本筛选：需要有仓库和版本号
        return hasRepo && fixVersion.value.trim() !== '';
    }
    else {
        // 按时间筛选：只需要有仓库
        return hasRepo;
    }
});
// 加载 Jira 可用字段
async function loadJiraFilterFields() {
    isLoadingFields.value = true;
    try {
        const { getJiraFields } = useJira();
        const allFields = await getJiraFields();
        if (allFields.length > 0) {
            // 只保留特定的字段：
            // 按指定顺序筛选字段：
            // 1. Fix versions
            // 2. Sprint
            // 3. Release Date
            // 4. Target Release Date
            // 5. Due Date
            const preferredFieldsConfig = [
                { ids: ['fixVersions'], names: ['Fix versions', 'Fix Versions'] },
                { ids: ['sprint'], names: ['Sprint'] },
                { ids: [], names: ['Release Date', 'Release date'] },
                { ids: [], names: ['Target Release Date', 'Target Release date'] },
                { ids: ['duedate'], names: ['Due Date', 'Due date'] }
            ];
            // 按照指定顺序查找并添加优先字段
            const orderedFields = [];
            const seenIds = new Set();
            const seenNames = new Set();
            for (const config of preferredFieldsConfig) {
                // 先尝试通过 ID 匹配
                for (const id of config.ids) {
                    const field = allFields.find(f => f.id === id);
                    if (field && !seenIds.has(field.id) && !seenNames.has(field.name.toLowerCase())) {
                        orderedFields.push(field);
                        seenIds.add(field.id);
                        seenNames.add(field.name.toLowerCase());
                        break;
                    }
                }
                // 如果 ID 没匹配到，尝试通过名称匹配
                if (config.ids.length === 0 || !config.ids.some(id => seenIds.has(id))) {
                    for (const name of config.names) {
                        const field = allFields.find(f => f.name === name && !seenIds.has(f.id) && !seenNames.has(f.name.toLowerCase()));
                        if (field) {
                            orderedFields.push(field);
                            seenIds.add(field.id);
                            seenNames.add(field.name.toLowerCase());
                            break;
                        }
                    }
                }
            }
            // 添加剩余的所有字段（包括自定义字段）
            allFields.forEach(field => {
                if (!seenIds.has(field.id) && !seenNames.has(field.name.toLowerCase())) {
                    orderedFields.push(field);
                    seenIds.add(field.id);
                    seenNames.add(field.name.toLowerCase());
                }
            });
            // 使用排序后的完整字段列表（优先字段在前，其他字段在后）
            availableJiraFields.value = orderedFields.slice(0, preferredFieldsConfig.length); // 只显示优先字段
            allJiraFields.value = orderedFields; // 保存所有字段供自定义字段搜索使用
            // 检查当前选中的字段是否在可用字段列表中
            const currentFieldExists = jiraFilterField.value &&
                (jiraFilterField.value === '__custom__' || orderedFields.some(f => f.id === jiraFilterField.value));
            // 如果当前字段为空或不存在，选中第一个字段
            if (!currentFieldExists && orderedFields.length > 0) {
                jiraFilterField.value = orderedFields[0].id;
                // 保存到 storage
                await chrome.storage.local.set({
                    jiraFilterField: jiraFilterField.value
                });
            }
        }
        else {
            console.warn('未加载到任何 Jira 字段，使用默认字段列表');
        }
    }
    catch (error) {
        console.error('加载 Jira 字段失败:', error);
    }
    finally {
        isLoadingFields.value = false;
    }
}
// 字段改变时的处理
async function onFilterFieldChange() {
    // 如果选择了自定义字段选项
    if (jiraFilterField.value === '__custom__') {
        isCustomFieldMode.value = true;
        customFieldSearch.value = '';
        fixVersion.value = '';
        availableVersions.value = [];
        return;
    }
    // 退出自定义字段模式
    isCustomFieldMode.value = false;
    // 清空当前输入的值
    fixVersion.value = '';
    availableVersions.value = [];
    // 重新加载该字段的可能值
    await loadFieldValues();
}
// 选择自定义字段
async function selectCustomField(fieldId) {
    jiraFilterField.value = fieldId;
    isCustomFieldMode.value = false;
    customFieldSearch.value = '';
    // 清空当前输入的值
    fixVersion.value = '';
    availableVersions.value = [];
    // 保存到 storage
    await chrome.storage.local.set({
        jiraFilterField: fieldId
    });
    // 加载该字段的值
    await loadFieldValues();
}
// 取消自定义字段选择
function cancelCustomFieldMode() {
    isCustomFieldMode.value = false;
    customFieldSearch.value = '';
    // 恢复到第一个常用字段
    if (availableJiraFields.value.length > 0) {
        jiraFilterField.value = availableJiraFields.value[0].id;
    }
}
// 加载当前选中字段的可能值
async function loadFieldValues() {
    if (!jiraFilterField.value)
        return;
    isLoadingVersions.value = true;
    try {
        const { getFieldValues } = useJira();
        const values = await getFieldValues(jiraFilterField.value);
        availableVersions.value = values;
    }
    catch (error) {
        console.error(`加载 ${jiraFilterFieldName.value} 值失败:`, error);
        availableVersions.value = [];
    }
    finally {
        isLoadingVersions.value = false;
    }
}
// 加载可用的 Fix Versions（保留向后兼容）
async function loadAvailableVersions() {
    // 直接调用 loadFieldValues，它会根据当前选择的字段加载值
    await loadFieldValues();
}
// 处理版本输入
function handleVersionInput() {
    // 清除之前的防抖计时器
    if (inputDebounceTimer) {
        clearTimeout(inputDebounceTimer);
    }
    const inputLength = fixVersion.value.trim().length;
    // 如果输入长度 >= 2，立即显示建议
    if (inputLength >= 2) {
        showVersionSuggestions.value = true;
        // 如果还没有加载字段值列表，则加载
        if (availableVersions.value.length === 0 && !isLoadingVersions.value) {
            loadFieldValues();
        }
    }
    else if (inputLength === 1) {
        // 如果只有 1 个字符，设置防抖：500ms 后显示建议
        inputDebounceTimer = setTimeout(() => {
            if (fixVersion.value.trim().length >= 1) {
                showVersionSuggestions.value = true;
                // 如果还没有加载字段值列表，则加载
                if (availableVersions.value.length === 0 && !isLoadingVersions.value) {
                    loadFieldValues();
                }
            }
        }, 500);
    }
    else {
        // 输入为空，隐藏建议
        showVersionSuggestions.value = false;
    }
}
// 处理版本输入框聚焦
function handleVersionFocus() {
    // 聚焦时，如果输入长度 >= 2 立即显示建议
    if (fixVersion.value.trim().length >= 2) {
        showVersionSuggestions.value = true;
        // 如果还没有加载字段值列表，则加载
        if (availableVersions.value.length === 0 && !isLoadingVersions.value) {
            loadFieldValues();
        }
    }
    else if (fixVersion.value.trim().length === 1) {
        // 如果只有 1 个字符，设置防抖
        if (inputDebounceTimer) {
            clearTimeout(inputDebounceTimer);
        }
        inputDebounceTimer = setTimeout(() => {
            if (fixVersion.value.trim().length >= 1) {
                showVersionSuggestions.value = true;
                if (availableVersions.value.length === 0 && !isLoadingVersions.value) {
                    loadFieldValues();
                }
            }
        }, 500);
    }
}
// 处理版本输入框失焦
function handleVersionBlur() {
    // 延迟隐藏，以便点击事件能触发
    setTimeout(() => {
        showVersionSuggestions.value = false;
    }, 200);
}
// 处理版本输入框双击
async function handleVersionDblClick() {
    // 加载字段值（如果还没加载）
    if (availableVersions.value.length === 0 && !isLoadingVersions.value) {
        await loadFieldValues();
    }
    // 显示所有可能的值
    showVersionSuggestions.value = true;
}
// 选择版本
function selectVersion(versionName) {
    fixVersion.value = versionName;
    showVersionSuggestions.value = false;
}
// 切换部分展开/折叠
function toggleSection(section) {
    expandedSections.value[section] = !expandedSections.value[section];
}
// 获取匹配的 commits 数量
function getMatchedCommitsCount() {
    return commits.value.filter(c => c.relatedIssues && c.relatedIssues.length > 0).length;
}
// 获取匹配成功率
function getMatchSuccessRate() {
    if (commits.value.length === 0)
        return 0;
    return Math.round((getMatchedCommitsCount() / commits.value.length) * 100);
}
// 格式化报告时间范围
function formatReportTimeRange() {
    if (filterMode.value === 'version') {
        return `${t('version') || '版本'}: ${fixVersion.value}`;
    }
    const dateRange = getDateRange();
    return `${dateRange.since} ${t('to') || '至'} ${dateRange.until}`;
}
// 格式化日期范围
function formatDateRange(days) {
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - days + 1);
    const formatDate = (date) => {
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    };
    return `${formatDate(start)} ${t('to') || '至'} ${formatDate(end)}`;
}
// 获取日期范围
function getDateRange() {
    if (timeMode.value === 'quick') {
        const end = new Date();
        const start = new Date();
        start.setDate(start.getDate() - quickDays.value + 1);
        const formatDate = (date) => {
            return date.toISOString().split('T')[0];
        };
        return {
            since: formatDate(start),
            until: formatDate(end)
        };
    }
    else {
        return {
            since: customStartDate.value,
            until: customEndDate.value
        };
    }
}
// 更新仓库列表
function updateRepositories(repos) {
    repositories.value = repos;
    // 保存到独立的存储键
    chrome.storage.local.set({ productRepositories: repos });
}
// 更新选中的仓库
function updateSelectedRepo(repo) {
    selectedRepo.value = repo;
    chrome.storage.local.set({ productSelectedRepo: repo });
}
// 添加仓库
function handleAddRepository() {
    // 清除之前的错误
    showRepoError.value = false;
    repoErrorMessage.value = '';
    if (!newRepoUrl.value.trim()) {
        repoErrorMessage.value = t('repoInputPlaceholder') || '请输入仓库地址';
        showRepoError.value = true;
        return;
    }
    let formattedUrl = newRepoUrl.value.trim();
    // 验证并格式化仓库URL
    if (formattedUrl.includes('github.com/')) {
        // URL格式: https://github.com/owner/repo
        const match = formattedUrl.match(/github\.com\/([^\/]+)\/([^\/]+)(?:\/|\.git|$)/);
        if (match) {
            formattedUrl = `${match[1]}/${match[2].replace(/\.git$/, '')}`;
        }
        else {
            repoErrorMessage.value = t('repo.invalidGithubUrl') || '无效的 GitHub URL';
            showRepoError.value = true;
            return;
        }
    }
    else if (formattedUrl.includes('/')) {
        // 简单格式验证: owner/repo
        const parts = formattedUrl.split('/');
        if (parts.length !== 2 || !parts[0] || !parts[1]) {
            repoErrorMessage.value = t('repo.useOwnerRepoFormat') || '请使用 owner/repo 格式';
            showRepoError.value = true;
            return;
        }
        formattedUrl = `${parts[0]}/${parts[1]}`;
    }
    else {
        repoErrorMessage.value = t('repo.useOwnerRepoFormat') || '请使用 owner/repo 格式';
        showRepoError.value = true;
        return;
    }
    // 检查是否已存在
    if (repositories.value.some(r => r.fullName === formattedUrl)) {
        repoErrorMessage.value = t('repo.alreadyExists') || '仓库已存在';
        showRepoError.value = true;
        return;
    }
    // 解析 owner 和 name
    const [owner, name] = formattedUrl.split('/');
    // 添加到仓库列表
    const newRepo = {
        owner,
        name,
        fullName: formattedUrl
    };
    const updatedRepos = [...repositories.value, newRepo];
    repositories.value = updatedRepos;
    // 使用统一的保存逻辑
    updateRepositories(updatedRepos);
    // 自动选中新添加的仓库
    selectedRepo.value = formattedUrl;
    updateSelectedRepo(formattedUrl);
    newRepoUrl.value = '';
}
// 移除仓库
function handleRemoveRepository(repoFullName) {
    const updatedRepos = repositories.value.filter(r => r.fullName !== repoFullName);
    repositories.value = updatedRepos;
    // 使用统一的保存逻辑
    updateRepositories(updatedRepos);
    // 如果删除的是当前选中的仓库，清空选中状态
    if (selectedRepo.value === repoFullName) {
        selectedRepo.value = '';
        chrome.storage.local.set({ productSelectedRepo: '' });
    }
}
// 生成报告
async function generateReport() {
    if (!canGenerate.value || isGenerating.value)
        return;
    isGenerating.value = true;
    jiraIssues.value = [];
    commits.value = [];
    trendData.value = [];
    try {
        const repo = repositories.value.find((r) => r.fullName === selectedRepo.value);
        if (!repo) {
            throw new Error('Repository not found');
        }
        if (filterMode.value === 'version') {
            // 按版本筛选模式
            await generateByVersion(repo);
        }
        else {
            // 按时间筛选模式
            await generateByTime(repo);
        }
        // 生成 trend 数据（可根据需求自定义，比如按时间分组统计等）
        trendData.value = generateTrendData(commits.value);
        // 保存生成的数据到 storage（转换为普通数组，避免 Proxy 序列化问题）
        const dataToSave = {
            productJiraIssues: JSON.parse(JSON.stringify(jiraIssues.value)),
            productCommits: JSON.parse(JSON.stringify(commits.value)),
            productCachedFixVersion: fixVersion.value,
            productCachedFilterMode: filterMode.value,
            productCachedRepo: selectedRepo.value,
            productCachedTimeMode: timeMode.value,
            productCachedQuickDays: quickDays.value,
            productCachedCustomStartDate: customStartDate.value,
            productCachedCustomEndDate: customEndDate.value,
            productTrendData: JSON.parse(JSON.stringify(trendData.value))
        };
        chrome.storage.local.set(dataToSave);
        // 更新 cachedConditions 为最新条件
        cachedConditions.value = {
            productCachedFixVersion: fixVersion.value,
            productCachedFilterMode: filterMode.value,
            productCachedRepo: selectedRepo.value,
            productCachedTimeMode: timeMode.value,
            productCachedQuickDays: quickDays.value,
            productCachedCustomStartDate: customStartDate.value,
            productCachedCustomEndDate: customEndDate.value
        };
    }
    catch (error) {
        console.error('❌ Generate report error:', error);
        alert(t('generateReportError') || '生成报告失败: ' + error.message);
    }
    finally {
        isGenerating.value = false;
    }
}
// 按时间筛选生成报告
async function generateByTime(repo) {
    const dateRange = getDateRange();
    // 1. 获取 Commits
    const sinceDate = new Date(dateRange.since);
    const untilDate = new Date(dateRange.until);
    const fetchedCommits = await fetchCommits(sinceDate, untilDate, repo.owner, repo.name);
    // 2. 使用智能匹配获取 Jira Issues
    const { enhancedCommits, allJiraIssues } = await performSmartMatching(fetchedCommits, searchJiraIssues);
    jiraIssues.value = allJiraIssues;
    commits.value = enhancedCommits;
}
// 按字段筛选生成报告
async function generateByVersion(repo) {
    const targetValue = fixVersion.value.trim();
    const fieldId = jiraFilterField.value;
    // 新策略：先从 Jira 获取该字段值的所有 issues，再为每个 issue 查找 commits
    // 1. 根据选择的字段构建 JQL 查询
    let jql = '';
    if (fieldId === 'fixVersions') {
        jql = `fixVersion = "${targetValue}" ORDER BY updated DESC`;
    }
    else if (fieldId === 'sprint') {
        jql = `sprint = "${targetValue}" ORDER BY updated DESC`;
    }
    else if (fieldId === 'duedate' || fieldId === 'resolutiondate' || fieldId.startsWith('customfield_')) {
        // 日期类型或自定义字段，使用字段 ID
        jql = `"${fieldId}" = "${targetValue}" ORDER BY updated DESC`;
    }
    else {
        // 通用字段查询
        jql = `${fieldId} = "${targetValue}" ORDER BY updated DESC`;
    }
    const { searchJiraIssuesByJql } = useJira();
    const allVersionIssues = await searchJiraIssuesByJql(jql, 1000);
    if (allVersionIssues.length === 0) {
        jiraIssues.value = [];
        commits.value = [];
        return;
    }
    jiraIssues.value = allVersionIssues;
    // 2. 获取足够长时间范围的 commits（比如 1 年）
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - 365); // 扩大到 1 年
    const fetchedCommits = await fetchCommits(start, end, repo.owner, repo.name);
    // 3. 为每个 issue 匹配相关的 commits
    const issueKeySet = new Set(allVersionIssues.map(issue => issue.key));
    const issueToCommits = new Map();
    const matchedCommits = [];
    // 遍历所有 commits，找出哪些提到了这些 issue keys
    for (const commit of fetchedCommits) {
        const messageUpper = commit.message.toUpperCase();
        const matchedKeys = [];
        for (const issueKey of issueKeySet) {
            if (messageUpper.includes(issueKey)) {
                matchedKeys.push(issueKey);
                // 记录这个 commit 关联的 issue
                if (!issueToCommits.has(issueKey)) {
                    issueToCommits.set(issueKey, []);
                }
                issueToCommits.get(issueKey).push(commit);
            }
        }
        if (matchedKeys.length > 0) {
            // 构建完整的 MatchedIssue 对象
            const relatedIssues = matchedKeys.map(key => {
                const issue = allVersionIssues.find(i => i.key === key);
                return {
                    key,
                    summary: issue?.summary || '',
                    status: issue?.status || '',
                    matchType: 'exact',
                    confidence: 1
                };
            });
            matchedCommits.push({
                ...commit,
                relatedIssues
            });
        }
    }
    commits.value = matchedCommits;
    // 4. 统计并显示匹配结果
    const issuesWithCommits = Array.from(issueToCommits.keys()).length;
    const issuesWithoutCommits = allVersionIssues.length - issuesWithCommits;
    if (issuesWithoutCommits > 0) {
        allVersionIssues.forEach(issue => {
            if (!issueToCommits.has(issue.key)) {
                console.warn(`   - ${issue.key}: ${issue.summary}`);
            }
        });
    }
}
// View Progress 按钮点击处理
function onViewProgress() {
    const currentConditions = {
        productCachedFixVersion: fixVersion.value,
        productCachedFilterMode: filterMode.value,
        productCachedRepo: selectedRepo.value,
        productCachedTimeMode: timeMode.value,
        productCachedQuickDays: quickDays.value,
        productCachedCustomStartDate: customStartDate.value,
        productCachedCustomEndDate: customEndDate.value
    };
    // 先同步 cachedConditions，防止提示闪现
    cachedConditions.value = { ...currentConditions };
    chrome.storage.local.get([
        'productJiraIssues',
        'productCommits',
        'productCachedFixVersion',
        'productCachedFilterMode',
        'productCachedRepo',
        'productCachedTimeMode',
        'productCachedQuickDays',
        'productCachedCustomStartDate',
        'productCachedCustomEndDate'
    ], (result) => {
        const hasData = result.productJiraIssues && result.productCommits &&
            result.productJiraIssues.length > 0 && result.productCommits.length > 0;
        const allConditionsSame = Object.keys(currentConditions).every(key => result[key] === currentConditions[key]);
        if (hasData && allConditionsSame) {
            showProgressPreview.value = true;
            showTrendPreview.value = false;
            cachedConditions.value = { ...currentConditions };
            return;
        }
        isGeneratingProgress.value = true;
        const finish = () => {
            showProgressPreview.value = true;
            showTrendPreview.value = false;
            isGeneratingProgress.value = false;
            cachedConditions.value = { ...currentConditions };
        };
        generateReport().then(finish).catch(() => {
            isGeneratingProgress.value = false;
        });
    });
}
function onViewTrend() {
    const currentConditions = {
        productCachedFixVersion: fixVersion.value,
        productCachedFilterMode: filterMode.value,
        productCachedRepo: selectedRepo.value,
        productCachedTimeMode: timeMode.value,
        productCachedQuickDays: quickDays.value,
        productCachedCustomStartDate: customStartDate.value,
        productCachedCustomEndDate: customEndDate.value
    };
    // 先同步 cachedConditions，防止提示闪现
    cachedConditions.value = { ...currentConditions };
    chrome.storage.local.get([
        'productCachedRepo',
        'productCachedTimeMode',
        'productCachedQuickDays',
        'productCachedCustomStartDate',
        'productCachedCustomEndDate',
        'productTrendData',
        'productCachedFixVersion',
        'productCachedFilterMode'
    ], (result) => {
        const hasTrendData = result.productTrendData && Array.isArray(result.productTrendData) && result.productTrendData.length > 0;
        const allConditionsSame = Object.keys(currentConditions).every(key => result[key] === currentConditions[key]);
        if (hasTrendData && allConditionsSame) {
            commits.value = result.productTrendData;
            showProgressPreview.value = false;
            showTrendPreview.value = true;
            isGeneratingTrend.value = false;
            cachedConditions.value = { ...currentConditions };
            return;
        }
        isGeneratingTrend.value = true;
        const finish = () => {
            showProgressPreview.value = false;
            showTrendPreview.value = true;
            isGeneratingTrend.value = false;
            cachedConditions.value = { ...currentConditions };
        };
        generateReport().then(finish).catch(() => {
            isGeneratingTrend.value = false;
        });
    });
}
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
// 加载配置
onMounted(async () => {
    // 首先清除版本列表缓存，确保每次刷新都重新加载最新版本
    await chrome.storage.local.remove(['jiraRecentFixVersions', 'jiraRecentFixVersions_fetchedAt']);
    // 加载配置
    await loadGitHubConfig();
    await loadJiraConfig();
    // 使用 Promise 包装 chrome.storage.local.get 以支持 await
    const result = await new Promise((resolve) => {
        chrome.storage.local.get([
            'productDateMode',
            'productQuickDays',
            'productCustomStartDate',
            'productCustomEndDate',
            'productRepositories',
            'productSelectedRepo',
            'productFixVersion',
            'productFilterMode',
            'jiraFilterField',
            'productShowProgressPreview',
            'productShowTrendPreview',
            'productJiraIssues',
            'productCommits',
            'productTrendData'
        ], resolve);
    });
    if (result.productDateMode) {
        timeMode.value = result.productDateMode;
    }
    if (result.productQuickDays !== undefined) {
        quickDays.value = result.productQuickDays;
    }
    if (result.productCustomStartDate) {
        customStartDate.value = result.productCustomStartDate;
    }
    if (result.productCustomEndDate) {
        customEndDate.value = result.productCustomEndDate;
    }
    if (result.productRepositories && Array.isArray(result.productRepositories)) {
        repositories.value = result.productRepositories;
    }
    else {
        console.warn('⚠️ productRepositories is not an array:', result.productRepositories);
        repositories.value = [];
    }
    if (result.productSelectedRepo) {
        selectedRepo.value = result.productSelectedRepo;
    }
    if (result.productFixVersion) {
        fixVersion.value = result.productFixVersion;
    }
    if (result.productFilterMode) {
        filterMode.value = result.productFilterMode;
    }
    if (result.jiraFilterField) {
        jiraFilterField.value = result.jiraFilterField;
    }
    // 恢复生成的数据（先恢复数据，再恢复显示状态）
    if (result.productJiraIssues && Array.isArray(result.productJiraIssues)) {
        jiraIssues.value = result.productJiraIssues;
    }
    else {
        console.warn('⚠️ productJiraIssues is not an array:', typeof result.productJiraIssues, result.productJiraIssues);
    }
    if (result.productCommits && Array.isArray(result.productCommits)) {
        commits.value = result.productCommits;
    }
    else {
        console.warn('⚠️ productCommits is not an array:', typeof result.productCommits, result.productCommits);
    }
    // 新增：恢复趋势数据
    if (result.productTrendData && Array.isArray(result.productTrendData)) {
        // 只在趋势视图时恢复
        if (result.productShowTrendPreview) {
            commits.value = result.productTrendData;
        }
    }
    // 恢复视图显示状态（如果有数据，自动显示对应的视图）
    if (result.productShowProgressPreview !== undefined) {
        showProgressPreview.value = result.productShowProgressPreview;
    }
    else if (jiraIssues.value.length > 0) {
        // 如果没有保存的状态但有数据，自动显示
        showProgressPreview.value = true;
    }
    if (result.productShowTrendPreview !== undefined) {
        showTrendPreview.value = result.productShowTrendPreview;
    }
    else if (commits.value.length > 0) {
        // 如果没有保存的状态但有数据，自动显示
        showTrendPreview.value = true;
    }
    // 预加载 Jira 字段（在 Jira 配置加载后）
    await loadJiraFilterFields();
    // 预加载当前字段的值
    await loadFieldValues();
});
// 监听时间配置变化，自动保存到独立的 storage keys
watch([timeMode, quickDays, customStartDate, customEndDate], () => {
    chrome.storage.local.set({
        productDateMode: timeMode.value,
        productQuickDays: quickDays.value,
        productCustomStartDate: customStartDate.value,
        productCustomEndDate: customEndDate.value
    });
});
// 监听 fixVersion、filterMode 和 jiraFilterField 变化，自动保存
watch([fixVersion, filterMode, jiraFilterField], () => {
    chrome.storage.local.set({
        productFixVersion: fixVersion.value,
        productFilterMode: filterMode.value,
        jiraFilterField: jiraFilterField.value
    });
});
// 监听视图显示状态变化，自动保存
watch([showProgressPreview, showTrendPreview], () => {
    chrome.storage.local.set({
        productShowProgressPreview: showProgressPreview.value,
        productShowTrendPreview: showTrendPreview.value
    });
});
// 新增 trendData 为 ref，补充 generateTrendData 方法
const trendData = ref([]);
function generateTrendData(commits) {
    // 示例：直接返回 commits，可根据实际需求分组、统计等
    return commits;
}
// 隐藏搜索条件改变提示
function hideSearchChangedTip() {
    // 只要开始 loading，就重置 cachedConditions，hasSearchConditionsChanged 自动变为 false
    cachedConditions.value = {};
}
debugger; /* PartiallyEnd: #3632/scriptSetup.vue */
const __VLS_ctx = {};
let __VLS_elements;
let __VLS_components;
let __VLS_directives;
/** @type {__VLS_StyleScopedClasses['slider']} */ ;
/** @type {__VLS_StyleScopedClasses['slider']} */ ;
/** @type {__VLS_StyleScopedClasses['slider']} */ ;
// CSS variable injection 
// CSS variable injection end 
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
__VLS_asFunctionalElement(__VLS_elements.img)({
    src: (__VLS_ctx.projectIconUrl),
    ...{ class: "w-8 h-8" },
    alt: "Product",
});
// @ts-ignore
[projectIconUrl,];
(__VLS_ctx.t('productReportTitle'));
// @ts-ignore
[t,];
__VLS_asFunctionalElement(__VLS_elements.p, __VLS_elements.p)({
    ...{ class: "mt-2 text-gray-600" },
});
(__VLS_ctx.t('productReportDesc'));
// @ts-ignore
[t,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "flex items-center gap-3" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "flex bg-gray-100 rounded-lg p-1" },
});
__VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
    ...{ onClick: (...[$event]) => {
            __VLS_ctx.switchToView('developer');
            // @ts-ignore
            [switchToView,];
        } },
    ...{ class: "px-4 py-2 rounded-md text-sm font-medium transition-colors text-gray-600 hover:text-gray-900 hover:bg-white" },
});
(__VLS_ctx.t('popup.developer') || 'Developer');
// @ts-ignore
[t,];
__VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
    ...{ class: "px-4 py-2 rounded-md text-sm font-medium transition-colors bg-white text-gray-900 shadow-sm flex items-center gap-2" },
    disabled: true,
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
if (__VLS_ctx.isGenerating) {
    // @ts-ignore
    [isGenerating,];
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
    (__VLS_ctx.t('generating') || '生成中...');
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
    d: "M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z",
});
(__VLS_ctx.t('filterMode') || '筛选方式');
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
            __VLS_ctx.filterMode = 'version';
            // @ts-ignore
            [filterMode,];
        } },
    ...{ class: ([
            'flex-1 py-2 px-3 rounded-md text-sm font-medium transition-colors',
            __VLS_ctx.filterMode === 'version'
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
        ]) },
});
// @ts-ignore
[filterMode,];
(__VLS_ctx.t('filterByField') || '按字段筛选');
// @ts-ignore
[t,];
__VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
    ...{ onClick: (...[$event]) => {
            __VLS_ctx.filterMode = 'time';
            // @ts-ignore
            [filterMode,];
        } },
    ...{ class: ([
            'flex-1 py-2 px-3 rounded-md text-sm font-medium transition-colors',
            __VLS_ctx.filterMode === 'time'
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
        ]) },
});
// @ts-ignore
[filterMode,];
(__VLS_ctx.t('filterByTime') || '按时间');
// @ts-ignore
[t,];
if (__VLS_ctx.filterMode === 'time') {
    // @ts-ignore
    [filterMode,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "space-y-4" },
    });
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "flex items-center gap-3 text-sm border-b border-gray-200 pb-2 mb-1" },
    });
    __VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
        ...{ onClick: (...[$event]) => {
                if (!(__VLS_ctx.filterMode === 'time'))
                    return;
                __VLS_ctx.timeMode = 'quick';
                // @ts-ignore
                [timeMode,];
            } },
        ...{ class: ([
                'font-medium transition-colors pb-2',
                __VLS_ctx.timeMode === 'quick'
                    ? 'text-blue-600 border-b-2 border-blue-600 -mb-[2px]'
                    : 'text-gray-500 hover:text-gray-700'
            ]) },
    });
    // @ts-ignore
    [timeMode,];
    (__VLS_ctx.t('quickDays') || '近期天数');
    // @ts-ignore
    [t,];
    __VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
        ...{ onClick: (...[$event]) => {
                if (!(__VLS_ctx.filterMode === 'time'))
                    return;
                __VLS_ctx.timeMode = 'custom';
                // @ts-ignore
                [timeMode,];
            } },
        ...{ class: ([
                'font-medium transition-colors pb-2',
                __VLS_ctx.timeMode === 'custom'
                    ? 'text-blue-600 border-b-2 border-blue-600 -mb-[2px]'
                    : 'text-gray-500 hover:text-gray-700'
            ]) },
    });
    // @ts-ignore
    [timeMode,];
    (__VLS_ctx.t('customDateRange') || '指定日期');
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
        (__VLS_ctx.t('options.recent') || '最近');
        // @ts-ignore
        [t,];
        __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
            ...{ class: "font-bold text-blue-600" },
        });
        (__VLS_ctx.quickDays);
        // @ts-ignore
        [quickDays,];
        (__VLS_ctx.t('options.days') || '天');
        // @ts-ignore
        [t,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "slider-container" },
        });
        __VLS_asFunctionalElement(__VLS_elements.input)({
            type: "range",
            min: "1",
            max: "90",
            ...{ class: "w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer slider" },
        });
        (__VLS_ctx.quickDays);
        // @ts-ignore
        [quickDays,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "flex justify-between text-xs text-gray-500 mt-1" },
        });
        __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
        (__VLS_ctx.t('options.day') || '天');
        // @ts-ignore
        [t,];
        __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
        (__VLS_ctx.t('options.day') || '天');
        // @ts-ignore
        [t,];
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
        (__VLS_ctx.t('options.startDate') || '开始日期');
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
        (__VLS_ctx.t('options.endDate') || '结束日期');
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
}
else {
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "space-y-3" },
    });
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({});
    __VLS_asFunctionalElement(__VLS_elements.label, __VLS_elements.label)({
        ...{ class: "block text-sm font-medium text-gray-700 mb-2" },
    });
    (__VLS_ctx.locale === 'zh' ? '筛选字段' : 'Filter Field');
    // @ts-ignore
    [locale,];
    __VLS_asFunctionalElement(__VLS_elements.select, __VLS_elements.select)({
        ...{ onChange: (__VLS_ctx.onFilterFieldChange) },
        value: (__VLS_ctx.jiraFilterField),
        ...{ class: "w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500" },
        disabled: (__VLS_ctx.isCustomFieldMode),
    });
    // @ts-ignore
    [onFilterFieldChange, jiraFilterField, isCustomFieldMode,];
    for (const [field] of __VLS_getVForSourceType((__VLS_ctx.displayJiraFields))) {
        // @ts-ignore
        [displayJiraFields,];
        __VLS_asFunctionalElement(__VLS_elements.option, __VLS_elements.option)({
            key: (field.id),
            value: (field.id),
        });
        (field.name);
    }
    __VLS_asFunctionalElement(__VLS_elements.option, __VLS_elements.option)({
        value: "__custom__",
    });
    (__VLS_ctx.locale === 'zh' ? '自定义字段...' : 'Custom Field...');
    // @ts-ignore
    [locale,];
    if (__VLS_ctx.isCustomFieldMode) {
        // @ts-ignore
        [isCustomFieldMode,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "mt-4 p-4 bg-blue-50 border border-blue-200 rounded-md" },
        });
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "flex justify-between items-center mb-3" },
        });
        __VLS_asFunctionalElement(__VLS_elements.h4, __VLS_elements.h4)({
            ...{ class: "text-sm font-semibold text-gray-700" },
        });
        (__VLS_ctx.locale === 'zh' ? '搜索自定义字段' : 'Search Custom Fields');
        // @ts-ignore
        [locale,];
        __VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
            ...{ onClick: (__VLS_ctx.cancelCustomFieldMode) },
            ...{ class: "text-gray-500 hover:text-gray-700 text-sm" },
        });
        // @ts-ignore
        [cancelCustomFieldMode,];
        (__VLS_ctx.locale === 'zh' ? '取消' : 'Cancel');
        // @ts-ignore
        [locale,];
        __VLS_asFunctionalElement(__VLS_elements.input)({
            value: (__VLS_ctx.customFieldSearch),
            type: "text",
            placeholder: (__VLS_ctx.locale === 'zh' ? '输入字段名称或ID搜索...' : 'Search by field name or ID...'),
            ...{ class: "w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 mb-3" },
            autofocus: true,
        });
        // @ts-ignore
        [locale, customFieldSearch,];
        if (__VLS_ctx.filteredCustomFields.length > 0) {
            // @ts-ignore
            [filteredCustomFields,];
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ class: "max-h-60 overflow-y-auto border border-gray-200 rounded bg-white" },
            });
            for (const [field] of __VLS_getVForSourceType((__VLS_ctx.filteredCustomFields))) {
                // @ts-ignore
                [filteredCustomFields,];
                __VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
                    ...{ onClick: (...[$event]) => {
                            if (!!(__VLS_ctx.filterMode === 'time'))
                                return;
                            if (!(__VLS_ctx.isCustomFieldMode))
                                return;
                            if (!(__VLS_ctx.filteredCustomFields.length > 0))
                                return;
                            __VLS_ctx.selectCustomField(field.id);
                            // @ts-ignore
                            [selectCustomField,];
                        } },
                    key: (field.id),
                    ...{ class: "w-full text-left px-3 py-2 hover:bg-blue-100 border-b border-gray-100 last:border-b-0 transition-colors" },
                });
                __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                    ...{ class: "font-medium text-gray-800" },
                });
                (field.name);
                __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                    ...{ class: "text-xs text-gray-500" },
                });
                (field.id);
            }
        }
        else {
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                ...{ class: "text-center py-4 text-gray-500 text-sm" },
            });
            (__VLS_ctx.locale === 'zh' ? '未找到匹配的字段' : 'No matching fields found');
            // @ts-ignore
            [locale,];
        }
    }
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({});
    if (__VLS_ctx.jiraFilterField === 'duedate' || __VLS_ctx.jiraFilterField === 'resolutiondate') {
        // @ts-ignore
        [jiraFilterField, jiraFilterField,];
        __VLS_asFunctionalElement(__VLS_elements.p, __VLS_elements.p)({
            ...{ class: "text-xs text-gray-500 mb-2" },
        });
        (__VLS_ctx.locale === 'zh' ? '请输入日期格式，例如：2024-01-15' : 'Enter date format, e.g., 2024-01-15');
        // @ts-ignore
        [locale,];
    }
    else {
        __VLS_asFunctionalElement(__VLS_elements.p, __VLS_elements.p)({
            ...{ class: "text-xs text-gray-500 mb-2" },
        });
        (__VLS_ctx.locale === 'zh' ? '双击查看所有选项，输入 1-2 个字符后自动补全' : 'Double-click to see all, or type 1-2 characters for autocomplete');
        // @ts-ignore
        [locale,];
    }
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "relative" },
    });
    __VLS_asFunctionalElement(__VLS_elements.input)({
        ...{ onInput: (__VLS_ctx.handleVersionInput) },
        ...{ onFocus: (__VLS_ctx.handleVersionFocus) },
        ...{ onBlur: (__VLS_ctx.handleVersionBlur) },
        ...{ onDblclick: (__VLS_ctx.handleVersionDblClick) },
        type: "text",
        value: (__VLS_ctx.fixVersion),
        placeholder: (__VLS_ctx.locale === 'zh' ? `请输入 ${__VLS_ctx.jiraFilterFieldName}` : `Enter ${__VLS_ctx.jiraFilterFieldName}`),
        ...{ class: "w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500" },
        autocomplete: "off",
    });
    // @ts-ignore
    [locale, handleVersionInput, handleVersionFocus, handleVersionBlur, handleVersionDblClick, fixVersion, jiraFilterFieldName, jiraFilterFieldName,];
    if (__VLS_ctx.showVersionSuggestions && __VLS_ctx.filteredVersions.length > 0) {
        // @ts-ignore
        [showVersionSuggestions, filteredVersions,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-y-auto" },
        });
        for (const [version] of __VLS_getVForSourceType((__VLS_ctx.filteredVersions))) {
            // @ts-ignore
            [filteredVersions,];
            __VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
                ...{ onMousedown: (...[$event]) => {
                        if (!!(__VLS_ctx.filterMode === 'time'))
                            return;
                        if (!(__VLS_ctx.showVersionSuggestions && __VLS_ctx.filteredVersions.length > 0))
                            return;
                        __VLS_ctx.selectVersion(version.name);
                        // @ts-ignore
                        [selectVersion,];
                    } },
                key: (version.id),
                ...{ class: "w-full px-3 py-2 text-left hover:bg-blue-50 focus:bg-blue-50 focus:outline-none" },
            });
            __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
                ...{ class: "text-sm text-gray-900" },
            });
            (version.name);
        }
    }
    if (__VLS_ctx.isLoadingVersions) {
        // @ts-ignore
        [isLoadingVersions,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "absolute right-3 top-2.5" },
        });
        __VLS_asFunctionalElement(__VLS_elements.svg, __VLS_elements.svg)({
            ...{ class: "animate-spin h-5 w-5 text-gray-400" },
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
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "bg-purple-50 rounded-lg p-3" },
    });
    __VLS_asFunctionalElement(__VLS_elements.p, __VLS_elements.p)({
        ...{ class: "text-xs text-purple-700" },
    });
    (__VLS_ctx.t('versionFilterHint') || '将从 Jira 获取该版本下的所有问题，不受时间限制');
    // @ts-ignore
    [t,];
}
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "lg:col-span-2" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "bg-white rounded-lg shadow-sm border border-gray-200" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "p-6 border-b border-gray-200" },
});
__VLS_asFunctionalElement(__VLS_elements.h3, __VLS_elements.h3)({
    ...{ class: "text-lg font-semibold text-gray-900 flex items-center gap-2" },
});
(__VLS_ctx.t('repoManagerTitle') || '仓库管理');
// @ts-ignore
[t,];
__VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
    ...{ class: "text-sm font-normal text-gray-500" },
});
(__VLS_ctx.t('repoManagerSubtitle') || '选择要分析的仓库');
// @ts-ignore
[t,];
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "p-6 space-y-4" },
});
if (__VLS_ctx.showRepoError) {
    // @ts-ignore
    [showRepoError,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "rounded-lg p-3 border text-sm bg-red-50 border-red-200 text-red-800 flex items-center justify-between" },
    });
    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({});
    (__VLS_ctx.repoErrorMessage);
    // @ts-ignore
    [repoErrorMessage,];
    __VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
        ...{ onClick: (...[$event]) => {
                if (!(__VLS_ctx.showRepoError))
                    return;
                __VLS_ctx.showRepoError = false;
                // @ts-ignore
                [showRepoError,];
            } },
        ...{ class: "text-red-600 hover:text-red-800 font-bold" },
    });
}
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "flex gap-3" },
});
__VLS_asFunctionalElement(__VLS_elements.input)({
    ...{ onKeyup: (__VLS_ctx.handleAddRepository) },
    value: (__VLS_ctx.newRepoUrl),
    type: "text",
    placeholder: (__VLS_ctx.t('repoInputPlaceholder') || '输入仓库 owner/repo 或 GitHub URL'),
    ...{ class: "flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent" },
});
// @ts-ignore
[t, handleAddRepository, newRepoUrl,];
__VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
    ...{ onClick: (__VLS_ctx.handleAddRepository) },
    disabled: (!__VLS_ctx.newRepoUrl.trim()),
    ...{ class: "px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed" },
});
// @ts-ignore
[handleAddRepository, newRepoUrl,];
(__VLS_ctx.t('add') || '添加');
// @ts-ignore
[t,];
if (__VLS_ctx.repositories.length === 0) {
    // @ts-ignore
    [repositories,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "text-center py-4 text-gray-500 text-sm" },
    });
    (__VLS_ctx.t('noRepos') || '暂无仓库，请先添加');
    // @ts-ignore
    [t,];
}
if (__VLS_ctx.selectedRepo) {
    // @ts-ignore
    [selectedRepo,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "bg-green-50 rounded-lg p-3" },
    });
    __VLS_asFunctionalElement(__VLS_elements.p, __VLS_elements.p)({
        ...{ class: "text-sm font-medium text-green-800 mb-2" },
    });
    (__VLS_ctx.t('selectedRepo') || '已选择');
    // @ts-ignore
    [t,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "flex flex-wrap gap-2" },
    });
    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
        ...{ class: "inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800" },
    });
    (__VLS_ctx.selectedRepo);
    // @ts-ignore
    [selectedRepo,];
    __VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
        ...{ onClick: (...[$event]) => {
                if (!(__VLS_ctx.selectedRepo))
                    return;
                __VLS_ctx.handleRemoveRepository(__VLS_ctx.selectedRepo);
                // @ts-ignore
                [selectedRepo, handleRemoveRepository,];
            } },
        ...{ class: "ml-1 text-green-600 hover:text-green-800" },
        title: (__VLS_ctx.t('removeRepo') || '移除仓库'),
    });
    // @ts-ignore
    [t,];
}
if (__VLS_ctx.repositories.length > 0) {
    // @ts-ignore
    [repositories,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "space-y-2" },
    });
    for (const [repo] of __VLS_getVForSourceType((__VLS_ctx.repositories))) {
        // @ts-ignore
        [repositories,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            key: (repo.fullName),
            ...{ class: "flex items-center justify-between p-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors" },
        });
        __VLS_asFunctionalDirective(__VLS_directives.vShow)(null, { ...__VLS_directiveBindingRestFields, value: (__VLS_ctx.selectedRepo !== repo.fullName) }, null, null);
        // @ts-ignore
        [selectedRepo, vShow,];
        __VLS_asFunctionalElement(__VLS_elements.label, __VLS_elements.label)({
            ...{ class: "flex items-center gap-3 flex-1 cursor-pointer" },
        });
        __VLS_asFunctionalElement(__VLS_elements.input)({
            ...{ onChange: (...[$event]) => {
                    if (!(__VLS_ctx.repositories.length > 0))
                        return;
                    __VLS_ctx.updateSelectedRepo(repo.fullName);
                    // @ts-ignore
                    [updateSelectedRepo,];
                } },
            type: "radio",
            value: (repo.fullName),
            ...{ class: "w-4 h-4 text-blue-600 border-gray-300 focus:ring-blue-500" },
        });
        (__VLS_ctx.selectedRepo);
        // @ts-ignore
        [selectedRepo,];
        __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
            ...{ class: "text-sm font-medium text-gray-900" },
        });
        (repo.fullName);
        __VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
            ...{ onClick: (...[$event]) => {
                    if (!(__VLS_ctx.repositories.length > 0))
                        return;
                    __VLS_ctx.handleRemoveRepository(repo.fullName);
                    // @ts-ignore
                    [handleRemoveRepository,];
                } },
            ...{ class: "ml-2 text-red-600 hover:text-red-800 text-sm font-bold" },
            title: (__VLS_ctx.t('removeRepo') || '移除仓库'),
        });
        // @ts-ignore
        [t,];
    }
}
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
    disabled: (__VLS_ctx.isGeneratingProgress || !__VLS_ctx.canGenerate),
    ...{ class: "inline-flex items-center px-6 py-3 text-base font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-md transition-colors" },
});
// @ts-ignore
[onViewProgress, isGeneratingProgress, canGenerate,];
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
    disabled: (__VLS_ctx.isGeneratingTrend || !__VLS_ctx.canGenerate),
    ...{ class: "inline-flex items-center px-6 py-3 text-base font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-md transition-colors" },
});
// @ts-ignore
[canGenerate, onViewTrend, isGeneratingTrend,];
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
if (!__VLS_ctx.selectedRepo) {
    // @ts-ignore
    [selectedRepo,];
    __VLS_asFunctionalElement(__VLS_elements.p, __VLS_elements.p)({
        ...{ class: "text-sm text-gray-500" },
    });
    (__VLS_ctx.t('selectAtLeastOneRepo') || '请至少选择一个仓库');
    // @ts-ignore
    [t,];
}
else if (__VLS_ctx.filterMode === 'version' && !__VLS_ctx.fixVersion.trim()) {
    // @ts-ignore
    [filterMode, fixVersion,];
    __VLS_asFunctionalElement(__VLS_elements.p, __VLS_elements.p)({
        ...{ class: "text-sm text-gray-500" },
    });
    (__VLS_ctx.locale === 'zh' ? `请输入 ${__VLS_ctx.jiraFilterFieldName}` : `Please enter ${__VLS_ctx.jiraFilterFieldName}`);
    // @ts-ignore
    [locale, jiraFilterFieldName, jiraFilterFieldName,];
}
if (__VLS_ctx.hasSearchConditionsChanged) {
    // @ts-ignore
    [hasSearchConditionsChanged,];
    __VLS_asFunctionalElement(__VLS_elements.p, __VLS_elements.p)({
        ...{ class: "text-sm text-orange-600 mt-2 text-center" },
    });
    (__VLS_ctx.t('searchConditionsChanged'));
    // @ts-ignore
    [t,];
}
if (__VLS_ctx.showProgressPreview) {
    // @ts-ignore
    [showProgressPreview,];
    /** @type {[typeof ProductReleasePreview, ]} */ ;
    // @ts-ignore
    const __VLS_0 = __VLS_asFunctionalComponent(ProductReleasePreview, new ProductReleasePreview({
        jiraIssues: (__VLS_ctx.jiraIssues),
        commits: (__VLS_ctx.commits),
        timeRange: (__VLS_ctx.currentTimeRange),
        onRefresh: (__VLS_ctx.generateReport),
        isRefreshing: (__VLS_ctx.isGenerating),
    }));
    const __VLS_1 = __VLS_0({
        jiraIssues: (__VLS_ctx.jiraIssues),
        commits: (__VLS_ctx.commits),
        timeRange: (__VLS_ctx.currentTimeRange),
        onRefresh: (__VLS_ctx.generateReport),
        isRefreshing: (__VLS_ctx.isGenerating),
    }, ...__VLS_functionalComponentArgsRest(__VLS_0));
    // @ts-ignore
    [isGenerating, jiraIssues, commits, currentTimeRange, generateReport,];
}
if (__VLS_ctx.showTrendPreview) {
    // @ts-ignore
    [showTrendPreview,];
    /** @type {[typeof ProductTrendPreview, ]} */ ;
    // @ts-ignore
    const __VLS_4 = __VLS_asFunctionalComponent(ProductTrendPreview, new ProductTrendPreview({
        jiraIssues: (__VLS_ctx.jiraIssues),
        commits: (__VLS_ctx.commits),
        timeRange: (__VLS_ctx.currentTimeRange),
        onRefresh: (__VLS_ctx.generateReport),
        isRefreshing: (__VLS_ctx.isGenerating),
    }));
    const __VLS_5 = __VLS_4({
        jiraIssues: (__VLS_ctx.jiraIssues),
        commits: (__VLS_ctx.commits),
        timeRange: (__VLS_ctx.currentTimeRange),
        onRefresh: (__VLS_ctx.generateReport),
        isRefreshing: (__VLS_ctx.isGenerating),
    }, ...__VLS_functionalComponentArgsRest(__VLS_4));
    // @ts-ignore
    [isGenerating, jiraIssues, commits, currentTimeRange, generateReport,];
}
if (__VLS_ctx.jiraIssues.length > 0 || __VLS_ctx.commits.length > 0) {
    // @ts-ignore
    [jiraIssues, commits,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "bg-white rounded-lg shadow-sm border border-gray-200 p-6" },
    });
    __VLS_asFunctionalElement(__VLS_elements.h3, __VLS_elements.h3)({
        ...{ class: "text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2" },
    });
    (__VLS_ctx.t('statsOverview') || '统计概览');
    // @ts-ignore
    [t,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "grid grid-cols-2 md:grid-cols-4 gap-4" },
    });
    if (__VLS_ctx.jiraIssues.length > 0) {
        // @ts-ignore
        [jiraIssues,];
        __VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
            ...{ onClick: (...[$event]) => {
                    if (!(__VLS_ctx.jiraIssues.length > 0 || __VLS_ctx.commits.length > 0))
                        return;
                    if (!(__VLS_ctx.jiraIssues.length > 0))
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
        (__VLS_ctx.jiraIssues.length);
        // @ts-ignore
        [jiraIssues,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-sm text-green-700" },
        });
        (__VLS_ctx.t('relatedJiraIssues') || 'Jira Issues');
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
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-sm text-green-700" },
        });
        (__VLS_ctx.t('relatedJiraIssues') || 'Jira Issues');
        // @ts-ignore
        [t,];
    }
    if (__VLS_ctx.commits.length > 0) {
        // @ts-ignore
        [commits,];
        __VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
            ...{ onClick: (...[$event]) => {
                    if (!(__VLS_ctx.jiraIssues.length > 0 || __VLS_ctx.commits.length > 0))
                        return;
                    if (!(__VLS_ctx.commits.length > 0))
                        return;
                    __VLS_ctx.toggleSection('commits');
                    // @ts-ignore
                    [toggleSection,];
                } },
            ...{ class: ([
                    'bg-gradient-to-r from-blue-50 to-blue-100 rounded-lg p-4 text-center transition-all hover:shadow-md',
                    __VLS_ctx.expandedSections.commits ? 'ring-2 ring-blue-300' : ''
                ]) },
        });
        // @ts-ignore
        [expandedSections,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-2xl font-bold text-blue-600" },
        });
        (__VLS_ctx.commits.length);
        // @ts-ignore
        [commits,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-sm text-blue-700" },
        });
        (__VLS_ctx.t('commits') || '提交记录');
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
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-sm text-blue-700" },
        });
        (__VLS_ctx.t('commits') || '提交记录');
        // @ts-ignore
        [t,];
    }
    if (__VLS_ctx.getMatchedCommitsCount() > 0) {
        // @ts-ignore
        [getMatchedCommitsCount,];
        __VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
            ...{ onClick: (...[$event]) => {
                    if (!(__VLS_ctx.jiraIssues.length > 0 || __VLS_ctx.commits.length > 0))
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
        (__VLS_ctx.t('matchedCommits') || '已匹配提交');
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
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-sm text-purple-700" },
        });
        (__VLS_ctx.t('matchedCommits') || '已匹配提交');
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
    (__VLS_ctx.t('matchRate') || '匹配率');
    // @ts-ignore
    [t,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "mt-4 p-3 bg-gray-50 rounded-lg" },
    });
    __VLS_asFunctionalElement(__VLS_elements.p, __VLS_elements.p)({
        ...{ class: "text-sm text-gray-600" },
    });
    __VLS_asFunctionalElement(__VLS_elements.strong, __VLS_elements.strong)({});
    (__VLS_ctx.t('filterMode') || '筛选方式');
    // @ts-ignore
    [t,];
    (__VLS_ctx.filterMode === 'version' ? `${__VLS_ctx.t('filterByField') || '按字段筛选'} (${__VLS_ctx.fixVersion})` : `${__VLS_ctx.t('filterByTime') || '按时间'} (${__VLS_ctx.formatReportTimeRange()})`);
    // @ts-ignore
    [t, t, filterMode, fixVersion, formatReportTimeRange,];
    __VLS_asFunctionalElement(__VLS_elements.strong, __VLS_elements.strong)({});
    (__VLS_ctx.t('repositoriesLabel') || '仓库');
    // @ts-ignore
    [t,];
    (__VLS_ctx.selectedRepo);
    // @ts-ignore
    [selectedRepo,];
}
if (__VLS_ctx.jiraIssues.length > 0 && __VLS_ctx.expandedSections.jiraIssues) {
    // @ts-ignore
    [jiraIssues, expandedSections,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "bg-white rounded-lg shadow-sm border border-gray-200" },
    });
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "p-6 border-b border-gray-200" },
    });
    __VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
        ...{ onClick: (...[$event]) => {
                if (!(__VLS_ctx.jiraIssues.length > 0 && __VLS_ctx.expandedSections.jiraIssues))
                    return;
                __VLS_ctx.toggleSection('jiraIssues');
                // @ts-ignore
                [toggleSection,];
            } },
        ...{ class: "w-full flex items-center justify-between text-left" },
    });
    __VLS_asFunctionalElement(__VLS_elements.h3, __VLS_elements.h3)({
        ...{ class: "text-lg font-semibold text-gray-900 flex items-center gap-2" },
    });
    (__VLS_ctx.t('jiraIssues') || 'Jira 问题列表');
    // @ts-ignore
    [t,];
    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
        ...{ class: "ml-2 px-2 py-1 bg-blue-100 text-blue-800 text-sm rounded-full" },
    });
    (__VLS_ctx.jiraIssues.length);
    // @ts-ignore
    [jiraIssues,];
    __VLS_asFunctionalElement(__VLS_elements.svg, __VLS_elements.svg)({
        ...{ class: (['w-5 h-5 transition-transform', __VLS_ctx.expandedSections.jiraIssues ? 'rotate-180' : '']) },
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
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "p-6" },
    });
    /** @type {[typeof JiraIssueList, ]} */ ;
    // @ts-ignore
    const __VLS_8 = __VLS_asFunctionalComponent(JiraIssueList, new JiraIssueList({
        jiraIssues: (__VLS_ctx.jiraIssues),
        commits: (__VLS_ctx.commits),
    }));
    const __VLS_9 = __VLS_8({
        jiraIssues: (__VLS_ctx.jiraIssues),
        commits: (__VLS_ctx.commits),
    }, ...__VLS_functionalComponentArgsRest(__VLS_8));
    // @ts-ignore
    [jiraIssues, commits,];
}
if (__VLS_ctx.commits.length > 0 && __VLS_ctx.expandedSections.commits) {
    // @ts-ignore
    [commits, expandedSections,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "bg-white rounded-lg shadow-sm border border-gray-200" },
    });
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "p-6 border-b border-gray-200" },
    });
    __VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
        ...{ onClick: (...[$event]) => {
                if (!(__VLS_ctx.commits.length > 0 && __VLS_ctx.expandedSections.commits))
                    return;
                __VLS_ctx.toggleSection('commits');
                // @ts-ignore
                [toggleSection,];
            } },
        ...{ class: "w-full flex items-center justify-between text-left" },
    });
    __VLS_asFunctionalElement(__VLS_elements.h3, __VLS_elements.h3)({
        ...{ class: "text-lg font-semibold text-gray-900 flex items-center gap-2" },
    });
    (__VLS_ctx.t('commits') || '提交记录');
    // @ts-ignore
    [t,];
    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
        ...{ class: "ml-2 px-2 py-1 bg-green-100 text-green-800 text-sm rounded-full" },
    });
    (__VLS_ctx.commits.length);
    // @ts-ignore
    [commits,];
    __VLS_asFunctionalElement(__VLS_elements.svg, __VLS_elements.svg)({
        ...{ class: (['w-5 h-5 transition-transform', __VLS_ctx.expandedSections.commits ? 'rotate-180' : '']) },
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
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "p-6" },
    });
    /** @type {[typeof CommitList, ]} */ ;
    // @ts-ignore
    const __VLS_12 = __VLS_asFunctionalComponent(CommitList, new CommitList({
        commits: (__VLS_ctx.commits),
    }));
    const __VLS_13 = __VLS_12({
        commits: (__VLS_ctx.commits),
    }, ...__VLS_functionalComponentArgsRest(__VLS_12));
    // @ts-ignore
    [commits,];
}
if (__VLS_ctx.commits.length > 0 && __VLS_ctx.jiraIssues.length > 0 && __VLS_ctx.expandedSections.matching) {
    // @ts-ignore
    [jiraIssues, commits, expandedSections,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "bg-white rounded-lg shadow-sm border border-gray-200" },
    });
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "p-6 border-b border-gray-200" },
    });
    __VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
        ...{ onClick: (...[$event]) => {
                if (!(__VLS_ctx.commits.length > 0 && __VLS_ctx.jiraIssues.length > 0 && __VLS_ctx.expandedSections.matching))
                    return;
                __VLS_ctx.toggleSection('matching');
                // @ts-ignore
                [toggleSection,];
            } },
        ...{ class: "w-full flex items-center justify-between text-left" },
    });
    __VLS_asFunctionalElement(__VLS_elements.h3, __VLS_elements.h3)({
        ...{ class: "text-lg font-semibold text-gray-900 flex items-center gap-2" },
    });
    (__VLS_ctx.t('matchedResults') || '匹配结果');
    // @ts-ignore
    [t,];
    __VLS_asFunctionalElement(__VLS_elements.svg, __VLS_elements.svg)({
        ...{ class: (['w-5 h-5 transition-transform', __VLS_ctx.expandedSections.matching ? 'rotate-180' : '']) },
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
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "p-6" },
    });
    /** @type {[typeof MatchingResults, ]} */ ;
    // @ts-ignore
    const __VLS_16 = __VLS_asFunctionalComponent(MatchingResults, new MatchingResults({
        commits: (__VLS_ctx.commits),
        jiraIssues: (__VLS_ctx.jiraIssues),
    }));
    const __VLS_17 = __VLS_16({
        commits: (__VLS_ctx.commits),
        jiraIssues: (__VLS_ctx.jiraIssues),
    }, ...__VLS_functionalComponentArgsRest(__VLS_16));
    // @ts-ignore
    [jiraIssues, commits,];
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
/** @type {__VLS_StyleScopedClasses['w-8']} */ ;
/** @type {__VLS_StyleScopedClasses['h-8']} */ ;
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
/** @type {__VLS_StyleScopedClasses['text-gray-600']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:bg-white']} */ ;
/** @type {__VLS_StyleScopedClasses['px-4']} */ ;
/** @type {__VLS_StyleScopedClasses['py-2']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-md']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-colors']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-white']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['shadow-sm']} */ ;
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
/** @type {__VLS_StyleScopedClasses['space-y-4']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-3']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['border-b']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-200']} */ ;
/** @type {__VLS_StyleScopedClasses['pb-2']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-1']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-colors']} */ ;
/** @type {__VLS_StyleScopedClasses['pb-2']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-colors']} */ ;
/** @type {__VLS_StyleScopedClasses['pb-2']} */ ;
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
/** @type {__VLS_StyleScopedClasses['space-y-3']} */ ;
/** @type {__VLS_StyleScopedClasses['block']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-700']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-2']} */ ;
/** @type {__VLS_StyleScopedClasses['w-full']} */ ;
/** @type {__VLS_StyleScopedClasses['px-3']} */ ;
/** @type {__VLS_StyleScopedClasses['py-2']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-300']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-md']} */ ;
/** @type {__VLS_StyleScopedClasses['focus:ring-2']} */ ;
/** @type {__VLS_StyleScopedClasses['focus:ring-blue-500']} */ ;
/** @type {__VLS_StyleScopedClasses['focus:border-blue-500']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-4']} */ ;
/** @type {__VLS_StyleScopedClasses['p-4']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-blue-50']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-blue-200']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-md']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['justify-between']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-3']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-700']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:text-gray-700']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['w-full']} */ ;
/** @type {__VLS_StyleScopedClasses['px-3']} */ ;
/** @type {__VLS_StyleScopedClasses['py-2']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-300']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-md']} */ ;
/** @type {__VLS_StyleScopedClasses['focus:ring-2']} */ ;
/** @type {__VLS_StyleScopedClasses['focus:ring-blue-500']} */ ;
/** @type {__VLS_StyleScopedClasses['focus:border-blue-500']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-3']} */ ;
/** @type {__VLS_StyleScopedClasses['max-h-60']} */ ;
/** @type {__VLS_StyleScopedClasses['overflow-y-auto']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-200']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-white']} */ ;
/** @type {__VLS_StyleScopedClasses['w-full']} */ ;
/** @type {__VLS_StyleScopedClasses['text-left']} */ ;
/** @type {__VLS_StyleScopedClasses['px-3']} */ ;
/** @type {__VLS_StyleScopedClasses['py-2']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:bg-blue-100']} */ ;
/** @type {__VLS_StyleScopedClasses['border-b']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-100']} */ ;
/** @type {__VLS_StyleScopedClasses['last:border-b-0']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-colors']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-800']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
/** @type {__VLS_StyleScopedClasses['text-center']} */ ;
/** @type {__VLS_StyleScopedClasses['py-4']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-2']} */ ;
/** @type {__VLS_StyleScopedClasses['relative']} */ ;
/** @type {__VLS_StyleScopedClasses['w-full']} */ ;
/** @type {__VLS_StyleScopedClasses['px-3']} */ ;
/** @type {__VLS_StyleScopedClasses['py-2']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-300']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-md']} */ ;
/** @type {__VLS_StyleScopedClasses['focus:ring-2']} */ ;
/** @type {__VLS_StyleScopedClasses['focus:ring-blue-500']} */ ;
/** @type {__VLS_StyleScopedClasses['focus:border-blue-500']} */ ;
/** @type {__VLS_StyleScopedClasses['absolute']} */ ;
/** @type {__VLS_StyleScopedClasses['z-10']} */ ;
/** @type {__VLS_StyleScopedClasses['w-full']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-1']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-white']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-300']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-md']} */ ;
/** @type {__VLS_StyleScopedClasses['shadow-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['max-h-60']} */ ;
/** @type {__VLS_StyleScopedClasses['overflow-y-auto']} */ ;
/** @type {__VLS_StyleScopedClasses['w-full']} */ ;
/** @type {__VLS_StyleScopedClasses['px-3']} */ ;
/** @type {__VLS_StyleScopedClasses['py-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-left']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:bg-blue-50']} */ ;
/** @type {__VLS_StyleScopedClasses['focus:bg-blue-50']} */ ;
/** @type {__VLS_StyleScopedClasses['focus:outline-none']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['absolute']} */ ;
/** @type {__VLS_StyleScopedClasses['right-3']} */ ;
/** @type {__VLS_StyleScopedClasses['top-2.5']} */ ;
/** @type {__VLS_StyleScopedClasses['animate-spin']} */ ;
/** @type {__VLS_StyleScopedClasses['h-5']} */ ;
/** @type {__VLS_StyleScopedClasses['w-5']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-400']} */ ;
/** @type {__VLS_StyleScopedClasses['opacity-25']} */ ;
/** @type {__VLS_StyleScopedClasses['opacity-75']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-purple-50']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['p-3']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-purple-700']} */ ;
/** @type {__VLS_StyleScopedClasses['lg:col-span-2']} */ ;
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
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['justify-between']} */ ;
/** @type {__VLS_StyleScopedClasses['text-red-600']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:text-red-800']} */ ;
/** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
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
/** @type {__VLS_StyleScopedClasses['space-y-2']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['justify-between']} */ ;
/** @type {__VLS_StyleScopedClasses['p-3']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-200']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:bg-gray-50']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-colors']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-3']} */ ;
/** @type {__VLS_StyleScopedClasses['flex-1']} */ ;
/** @type {__VLS_StyleScopedClasses['cursor-pointer']} */ ;
/** @type {__VLS_StyleScopedClasses['w-4']} */ ;
/** @type {__VLS_StyleScopedClasses['h-4']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-300']} */ ;
/** @type {__VLS_StyleScopedClasses['focus:ring-blue-500']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['ml-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-red-600']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:text-red-800']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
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
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-orange-600']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-2']} */ ;
/** @type {__VLS_StyleScopedClasses['text-center']} */ ;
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
/** @type {__VLS_StyleScopedClasses['ml-2']} */ ;
/** @type {__VLS_StyleScopedClasses['px-2']} */ ;
/** @type {__VLS_StyleScopedClasses['py-1']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-blue-100']} */ ;
/** @type {__VLS_StyleScopedClasses['text-blue-800']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-full']} */ ;
/** @type {__VLS_StyleScopedClasses['w-5']} */ ;
/** @type {__VLS_StyleScopedClasses['h-5']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-transform']} */ ;
/** @type {__VLS_StyleScopedClasses['p-6']} */ ;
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
/** @type {__VLS_StyleScopedClasses['ml-2']} */ ;
/** @type {__VLS_StyleScopedClasses['px-2']} */ ;
/** @type {__VLS_StyleScopedClasses['py-1']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-green-100']} */ ;
/** @type {__VLS_StyleScopedClasses['text-green-800']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-full']} */ ;
/** @type {__VLS_StyleScopedClasses['w-5']} */ ;
/** @type {__VLS_StyleScopedClasses['h-5']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-transform']} */ ;
/** @type {__VLS_StyleScopedClasses['p-6']} */ ;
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
var __VLS_dollars;
const __VLS_self = (await import('vue')).defineComponent({
    setup: () => ({
        hasSearchConditionsChanged: hasSearchConditionsChanged,
        JiraIssueList: JiraIssueList,
        CommitList: CommitList,
        MatchingResults: MatchingResults,
        ProductTrendPreview: ProductTrendPreview,
        ProductReleasePreview: ProductReleasePreview,
        t: t,
        locale: locale,
        isGenerating: isGenerating,
        isGeneratingProgress: isGeneratingProgress,
        isGeneratingTrend: isGeneratingTrend,
        projectIconUrl: projectIconUrl,
        filterMode: filterMode,
        timeMode: timeMode,
        quickDays: quickDays,
        customStartDate: customStartDate,
        customEndDate: customEndDate,
        fixVersion: fixVersion,
        jiraFilterField: jiraFilterField,
        isCustomFieldMode: isCustomFieldMode,
        customFieldSearch: customFieldSearch,
        jiraFilterFieldName: jiraFilterFieldName,
        displayJiraFields: displayJiraFields,
        filteredCustomFields: filteredCustomFields,
        showTrendPreview: showTrendPreview,
        showProgressPreview: showProgressPreview,
        expandedSections: expandedSections,
        isLoadingVersions: isLoadingVersions,
        showVersionSuggestions: showVersionSuggestions,
        repoErrorMessage: repoErrorMessage,
        showRepoError: showRepoError,
        filteredVersions: filteredVersions,
        repositories: repositories,
        selectedRepo: selectedRepo,
        newRepoUrl: newRepoUrl,
        jiraIssues: jiraIssues,
        commits: commits,
        currentTimeRange: currentTimeRange,
        canGenerate: canGenerate,
        onFilterFieldChange: onFilterFieldChange,
        selectCustomField: selectCustomField,
        cancelCustomFieldMode: cancelCustomFieldMode,
        handleVersionInput: handleVersionInput,
        handleVersionFocus: handleVersionFocus,
        handleVersionBlur: handleVersionBlur,
        handleVersionDblClick: handleVersionDblClick,
        selectVersion: selectVersion,
        toggleSection: toggleSection,
        getMatchedCommitsCount: getMatchedCommitsCount,
        getMatchSuccessRate: getMatchSuccessRate,
        formatReportTimeRange: formatReportTimeRange,
        formatDateRange: formatDateRange,
        updateSelectedRepo: updateSelectedRepo,
        handleAddRepository: handleAddRepository,
        handleRemoveRepository: handleRemoveRepository,
        generateReport: generateReport,
        onViewProgress: onViewProgress,
        onViewTrend: onViewTrend,
        switchToView: switchToView,
    }),
});
export default (await import('vue')).defineComponent({});
; /* PartiallyEnd: #4569/main.vue */
//# sourceMappingURL=ProductReport.vue.js.map