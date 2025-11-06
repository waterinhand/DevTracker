import { ref, computed } from 'vue';
// 获取Jira创建元数据（字段、必填等）
export const getJiraCreateMeta = async (projectKey, issueTypeName) => {
    const { jiraConfig } = useJira();
    const config = jiraConfig.value;
    const key = projectKey || config.projectKey;
    if (!config.domain || !config.email || !config.apiToken || !key) {
        console.error('[Jira createmeta] 配置缺失', { config, projectKey: key });
        return null;
    }
    const auth = btoa(`${config.email}:${config.apiToken}`);
    const headers = {
        'Authorization': `Basic ${auth}`,
        'Accept': 'application/json'
    };
    // 依次尝试不同的 API 端点（兼容不同 Jira 版本）
    const endpoints = [
        `https://${config.domain}/rest/api/2/search`, // Jira Cloud/Server 标准端点
        `https://${config.domain}/rest/api/3/search` // 备用端点
    ];
    try {
        let lastError = '';
        for (const url of endpoints) {
            const response = await fetch(url, {
                method: 'GET',
                headers
            });
            if (response.ok) {
                return await response.json();
            }
            // 如果不是 410/404，记录错误但继续尝试
            if (response.status !== 410 && response.status !== 404) {
                const text = await response.text();
                lastError = `${response.status} ${response.statusText}: ${text}`;
            }
        }
        console.error('[Jira createmeta] API 响应异常', { error: lastError });
        return null;
    }
    catch (e) {
        console.error('[Jira createmeta] 请求异常', e);
        return null;
    }
};
// 单例实现
let instance = null;
function createJira() {
    // 获取所有Jira项目（key+name），并存入 storage
    const getJiraProjects = async () => {
        try {
            const config = jiraConfig.value;
            if (!config.domain || !config.email || !config.apiToken) {
                return [];
            }
            // 先查缓存，10分钟内不重复请求
            const storage = await chrome.storage.local.get(['jiraProjects', 'jiraProjectsFetchedAt']);
            const now = Date.now();
            if (Array.isArray(storage.jiraProjects) && storage.jiraProjects.length > 0 && typeof storage.jiraProjectsFetchedAt === 'number') {
                if (now - storage.jiraProjectsFetchedAt < 10 * 60 * 1000) {
                    return storage.jiraProjects;
                }
            }
            // 缓存无效或超时，拉取项目列表（兼容 v3 和 v2）
            const auth = btoa(`${config.email}:${config.apiToken}`);
            let allProjects = [];
            let startAt = 0;
            const maxResults = 50;
            let total = 0;
            // 先尝试 v3 的 /project/search（支持分页）
            let useV3 = true;
            do {
                let url = `https://${config.domain}/rest/api/3/project/search?maxResults=${maxResults}&startAt=${startAt}`;
                let response = await fetch(url, {
                    method: 'GET',
                    headers: {
                        'Authorization': `Basic ${auth}`,
                        'Accept': 'application/json'
                    }
                });
                // 如果 v3 不支持，回退到 v2 的 /project（不支持分页，一次返回所有）
                if (response.status === 410 || response.status === 404) {
                    useV3 = false;
                    response = await fetch(`https://${config.domain}/rest/api/2/project`, {
                        method: 'GET',
                        headers: {
                            'Authorization': `Basic ${auth}`,
                            'Accept': 'application/json'
                        }
                    });
                    if (!response.ok)
                        return [];
                    const data = await response.json();
                    if (Array.isArray(data)) {
                        allProjects = data.map((p) => ({ key: p.key, name: p.name }));
                    }
                    break; // v2 一次返回所有，无需循环
                }
                if (!response.ok)
                    return [];
                const data = await response.json();
                if (Array.isArray(data.values)) {
                    allProjects.push(...data.values.map((p) => ({ key: p.key, name: p.name })));
                    total = data.total || allProjects.length;
                }
                startAt += maxResults;
            } while (useV3 && allProjects.length < total);
            if (allProjects.length > 0) {
            }
            await chrome.storage.local.set({ jiraProjects: allProjects, jiraProjectsFetchedAt: now });
            return allProjects;
        }
        catch (error) {
            return [];
        }
    };
    const jiraIssues = ref([]);
    const isTestingJira = ref(false);
    const jiraTestResult = ref(null);
    const jiraConfig = ref({
        domain: '',
        email: '',
        apiToken: '',
        projectKey: ''
    });
    // 从存储加载配置
    const loadJiraConfig = async () => {
        try {
            const result = await chrome.storage.local.get(['jiraUrl', 'jiraEmail', 'jiraToken', 'jiraDomain', 'jiraApiToken', 'jiraProjectKey']);
            let domain = result.jiraDomain || '';
            let apiToken = result.jiraApiToken || result.jiraToken || '';
            // 如果没有单独的domain，尝试从URL解析
            if (result.jiraUrl && !domain) {
                const urlMatch = result.jiraUrl.match(/https?:\/\/([^\/]+)/);
                if (urlMatch) {
                    domain = urlMatch[1];
                }
            }
            jiraConfig.value = {
                domain: domain,
                email: result.jiraEmail || '',
                apiToken: apiToken,
                projectKey: result.jiraProjectKey || ''
            };
        }
        catch (error) {
            console.error('加载Jira配置失败:', error);
        }
    };
    // 保存配置
    const saveJiraConfig = async () => {
        try {
            await chrome.storage.local.set({
                jiraDomain: jiraConfig.value.domain,
                jiraEmail: jiraConfig.value.email,
                jiraApiToken: jiraConfig.value.apiToken,
                jiraProjectKey: jiraConfig.value.projectKey
            });
        }
        catch (error) {
            console.error('保存Jira配置失败:', error);
        }
    };
    // 测试Jira连接
    const testJiraConnection = async () => {
        isTestingJira.value = true;
        try {
            await loadJiraConfig();
            const config = jiraConfig.value;
            if (!config.domain || !config.email || !config.apiToken) {
                const result = { success: false, message: '请先配置Jira连接信息' };
                jiraTestResult.value = result;
                return result;
            }
            const auth = btoa(`${config.email}:${config.apiToken}`);
            let response = await fetch(`https://${config.domain}/rest/api/3/myself`, {
                method: 'GET',
                headers: {
                    'Authorization': `Basic ${auth}`,
                    'Accept': 'application/json'
                }
            });
            if (response.status === 410) {
                response = await fetch(`https://${config.domain}/rest/api/2/myself`, {
                    method: 'GET',
                    headers: {
                        'Authorization': `Basic ${auth}`,
                        'Accept': 'application/json'
                    }
                });
            }
            if (response.ok) {
                const result = { success: true, message: 'Jira连接成功' };
                jiraTestResult.value = result;
                return result;
            }
            else {
                const result = { success: false, message: `连接失败: ${response.status} ${response.statusText}` };
                jiraTestResult.value = result;
                return result;
            }
        }
        catch (error) {
            const result = { success: false, message: `连接错误: ${error instanceof Error ? error.message : '未知错误'}` };
            jiraTestResult.value = result;
            return result;
        }
        finally {
            isTestingJira.value = false;
        }
    };
    // 搜索Jira工单
    const searchJiraIssues = async (issueKeys) => {
        const config = jiraConfig.value;
        if (!config.domain || !config.email || !config.apiToken || issueKeys.length === 0) {
            return [];
        }
        const auth = btoa(`${config.email}:${config.apiToken}`);
        const cleanedKeys = issueKeys.map(key => key.trim().toUpperCase()).filter(Boolean);
        if (cleanedKeys.length === 0) {
            return [];
        }
        const jql = `key in (${cleanedKeys.map(key => `"${key}"`).join(',')})`;
        const fieldsArr = ['summary', 'status', 'assignee', 'reporter', 'created', 'updated', 'resolutiondate', 'priority', 'labels', 'project', 'parent', 'fixVersions', 'issuetype'];
        let response = await fetch(`https://${config.domain}/rest/api/3/search/jql`, {
            method: 'POST',
            headers: {
                'Authorization': `Basic ${auth}`,
                'Accept': 'application/json',
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                jql,
                fields: fieldsArr,
                expand: 'changelog',
                maxResults: issueKeys.length
            })
        });
        if (response.status === 410) {
            response = await fetch(`https://${config.domain}/rest/api/3/search`, {
                method: 'POST',
                headers: {
                    'Authorization': `Basic ${auth}`,
                    'Accept': 'application/json',
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    jql,
                    fields: fieldsArr,
                    expand: 'changelog',
                    maxResults: issueKeys.length
                })
            });
        }
        if (response.status === 410) {
            response = await fetch(`https://${config.domain}/rest/api/2/search`, {
                method: 'POST',
                headers: {
                    'Authorization': `Basic ${auth}`,
                    'Accept': 'application/json',
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    jql,
                    fields: fieldsArr,
                    maxResults: issueKeys.length
                })
            });
        }
        if (!response.ok) {
            const errorText = await response.text();
            console.error('Jira API响应错误:', {
                status: response.status,
                statusText: response.statusText,
                body: errorText
            });
            // 详细的错误信息，帮助用户理解失败原因
            let errorType = 'unknown';
            let userMessage = '';
            if (response.status === 401) {
                errorType = 'auth';
                userMessage = 'Jira认证失败：Token可能无效或已过期。请在设置中检查您的Jira Token配置。';
            }
            else if (response.status === 403) {
                errorType = 'permission';
                userMessage = 'Jira访问被拒绝：您可能没有访问权限，或者需要先登录Jira（如果您的组织使用SSO/Okta等单点登录）。请在浏览器中访问 ' + config.domain + ' 完成登录后重试。';
            }
            else if (response.status === 404) {
                errorType = 'not_found';
                userMessage = 'Jira API端点不存在：请检查Jira域名配置是否正确。';
            }
            else if (response.status >= 500) {
                errorType = 'server';
                userMessage = 'Jira服务器错误：Jira服务暂时不可用，请稍后重试。';
            }
            else {
                errorType = 'api';
                userMessage = `Jira API错误 (${response.status}): ${response.statusText}`;
            }
            const error = new Error(userMessage);
            error.type = errorType;
            error.status = response.status;
            error.statusText = response.statusText;
            throw error;
        }
        const data = await response.json();
        return data.issues.map((issue) => {
            // 从 changelog 中找到状态变为 "2.0" 的时间
            let inProgressDate;
            if (issue.changelog && issue.changelog.histories) {
                for (const history of issue.changelog.histories) {
                    for (const item of history.items) {
                        if (item.field === 'status' && item.toString === '2.0') {
                            inProgressDate = history.created;
                            break;
                        }
                    }
                    if (inProgressDate)
                        break;
                }
            }
            return {
                key: issue.key,
                summary: issue.fields.summary,
                status: issue.fields.status?.name || issue.fields.status,
                assignee: issue.fields.assignee?.displayName,
                reporter: issue.fields.reporter?.displayName,
                created: issue.fields.created,
                updated: issue.fields.updated,
                resolutionDate: issue.fields.resolutiondate,
                inProgressDate,
                priority: issue.fields.priority?.name,
                labels: issue.fields.labels,
                type: issue.fields.issuetype?.name,
                fixVersions: Array.isArray(issue.fields.fixVersions)
                    ? issue.fields.fixVersions.map((v) => v.name)
                    : [],
                parent: issue.fields.parent
                    ? {
                        key: issue.fields.parent.key,
                        url: issue.fields.parent.key ? `https://${config.domain}/browse/${issue.fields.parent.key}` : undefined
                    }
                    : undefined,
                fields: {
                    project: issue.fields.project
                        ? {
                            name: issue.fields.project.name,
                            key: issue.fields.project.key
                        }
                        : undefined
                }
            };
        });
    };
    // 使用 JQL 直接搜索 Jira issues
    const searchJiraIssuesByJql = async (jql, maxResults = 100) => {
        const config = jiraConfig.value;
        if (!config.domain || !config.email || !config.apiToken) {
            return [];
        }
        const auth = btoa(`${config.email}:${config.apiToken}`);
        const fieldsArr = ['summary', 'status', 'assignee', 'reporter', 'created', 'updated', 'resolutiondate', 'priority', 'labels', 'project', 'parent', 'fixVersions', 'issuetype'];
        try {
            let response = await fetch(`https://${config.domain}/rest/api/3/search/jql`, {
                method: 'POST',
                headers: {
                    'Authorization': `Basic ${auth}`,
                    'Accept': 'application/json',
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    jql,
                    fields: fieldsArr,
                    expand: 'changelog',
                    maxResults
                })
            });
            if (!response.ok) {
                console.error('JQL 查询失败:', response.status);
                return [];
            }
            const data = await response.json();
            if (!data.issues || !Array.isArray(data.issues)) {
                return [];
            }
            return data.issues.map((issue) => {
                // 从 changelog 中找到状态变为 "2.0" 的时间
                let inProgressDate;
                if (issue.changelog && issue.changelog.histories) {
                    for (const history of issue.changelog.histories) {
                        for (const item of history.items) {
                            if (item.field === 'status' && item.toString === '2.0') {
                                inProgressDate = history.created;
                                break;
                            }
                        }
                        if (inProgressDate)
                            break;
                    }
                }
                return {
                    key: issue.key,
                    summary: issue.fields.summary,
                    status: issue.fields.status?.name || issue.fields.status,
                    assignee: issue.fields.assignee?.displayName,
                    reporter: issue.fields.reporter?.displayName,
                    created: issue.fields.created,
                    updated: issue.fields.updated,
                    resolutionDate: issue.fields.resolutiondate,
                    inProgressDate,
                    priority: issue.fields.priority?.name,
                    labels: issue.fields.labels,
                    type: issue.fields.issuetype?.name,
                    fixVersions: Array.isArray(issue.fields.fixVersions)
                        ? issue.fields.fixVersions.map((v) => v.name)
                        : [],
                    parent: issue.fields.parent
                        ? {
                            key: issue.fields.parent.key,
                            url: issue.fields.parent.key ? `https://${config.domain}/browse/${issue.fields.parent.key}` : undefined
                        }
                        : undefined,
                    fields: {
                        project: issue.fields.project
                            ? {
                                name: issue.fields.project.name,
                                key: issue.fields.project.key
                            }
                            : undefined
                    }
                };
            });
        }
        catch (error) {
            console.error('JQL 查询异常:', error);
            return [];
        }
    };
    // 获取Jira工单URL
    const getJiraIssueUrl = (issueKey) => {
        return `https://${jiraConfig.value.domain}/browse/${issueKey}`;
    };
    // 配置是否完整
    const isConfigComplete = computed(() => {
        const config = jiraConfig.value;
        return !!(config.domain && config.email && config.apiToken);
    });
    // 创建Jira工单
    const createJiraIssue = async (params) => {
        try {
            const config = jiraConfig.value;
            if (!config.domain || !config.email || !config.apiToken) {
                return { success: false, message: 'Jira配置不完整' };
            }
            const auth = btoa(`${config.email}:${config.apiToken}`);
            const projectKey = params.projectKey || config.projectKey;
            if (!projectKey) {
                return { success: false, message: '未指定项目Key' };
            }
            // 动态组装 fields，project/issuetype 特殊处理，其余字段透传
            let issuetypeField = undefined;
            if (params.issuetype && typeof params.issuetype === 'object' && 'id' in params.issuetype) {
                issuetypeField = { id: params.issuetype.id };
            }
            else if (typeof params.issuetype === 'string') {
                if (/^\d+$/.test(params.issuetype)) {
                    issuetypeField = { id: params.issuetype };
                }
                else {
                    issuetypeField = { name: params.issuetype };
                }
            }
            else if (params.issueType && typeof params.issueType === 'string') {
                if (/^\d+$/.test(params.issueType)) {
                    issuetypeField = { id: params.issueType };
                }
                else {
                    issuetypeField = { name: params.issueType };
                }
            }
            else {
                issuetypeField = { name: 'Task' };
            }
            const fields = {};
            // project 优先用 id
            if (params.project && typeof params.project === 'object' && params.project.id) {
                fields.project = { id: params.project.id };
            }
            else if (params.project && typeof params.project === 'object' && params.project.key) {
                fields.project = { key: params.project.key };
            }
            else if (params.projectId) {
                fields.project = { id: params.projectId };
            }
            else if (params.projectKey) {
                fields.project = { key: params.projectKey };
            }
            else {
                fields.project = { key: projectKey };
            }
            // issuetype
            fields.issuetype = issuetypeField;
            // 其余字段透传（排除 projectKey/issuetype/issueType/projectId/project）
            for (const [k, v] of Object.entries(params)) {
                if (k === 'projectKey' || k === 'projectId' || k === 'project' || k === 'issuetype' || k === 'issueType')
                    continue;
                // assignee 特殊处理
                if (k === 'assignee' && typeof v === 'string') {
                    fields.assignee = { accountId: v };
                    continue;
                }
                fields[k] = v;
            }
            const payload = { fields };
            let response = await fetch(`https://${config.domain}/rest/api/3/issue`, {
                method: 'POST',
                headers: {
                    'Authorization': `Basic ${auth}`,
                    'Accept': 'application/json',
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
            });
            if (response.status === 410) {
                response = await fetch(`https://${config.domain}/rest/api/2/issue`, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Basic ${auth}`,
                        'Accept': 'application/json',
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(payload)
                });
            }
            if (!response.ok) {
                const errorText = await response.text();
                return { success: false, message: `创建失败: ${response.status} ${response.statusText} ${errorText}` };
            }
            const data = await response.json();
            return {
                success: true,
                key: data.key,
                url: data.key ? `https://${config.domain}/browse/${data.key}` : undefined
            };
        }
        catch (error) {
            return { success: false, message: error instanceof Error ? error.message : String(error) };
        }
    };
    // 获取当前Jira用户信息（accountId等）
    const getCurrentUser = async () => {
        await loadJiraConfig();
        const config = jiraConfig.value;
        if (!config.domain || !config.email || !config.apiToken) {
            throw new Error('Jira配置不完整');
        }
        const auth = btoa(`${config.email}:${config.apiToken}`);
        let response = await fetch(`https://${config.domain}/rest/api/3/myself`, {
            method: 'GET',
            headers: {
                'Authorization': `Basic ${auth}`,
                'Accept': 'application/json'
            }
        });
        if (response.status === 410) {
            response = await fetch(`https://${config.domain}/rest/api/2/myself`, {
                method: 'GET',
                headers: {
                    'Authorization': `Basic ${auth}`,
                    'Accept': 'application/json'
                }
            });
        }
        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`获取当前用户失败: ${response.status} ${response.statusText} ${errorText}`);
        }
        return await response.json();
    };
    // 获取项目的所有 Fix Versions
    const getProjectVersions = async (projectKey) => {
        try {
            const config = jiraConfig.value;
            const key = projectKey || config.projectKey;
            if (!config.domain || !config.email || !config.apiToken || !key) {
                console.error('[Jira getProjectVersions] 配置缺失', { config, projectKey: key });
                return [];
            }
            // 先查缓存，5分钟内不重复请求
            const cacheKey = `jiraVersions_${key}`;
            const storage = await chrome.storage.local.get([cacheKey, `${cacheKey}_fetchedAt`]);
            const now = Date.now();
            if (Array.isArray(storage[cacheKey]) && storage[cacheKey].length > 0 && typeof storage[`${cacheKey}_fetchedAt`] === 'number') {
                if (now - storage[`${cacheKey}_fetchedAt`] < 5 * 60 * 1000) {
                    return storage[cacheKey];
                }
            }
            const auth = btoa(`${config.email}:${config.apiToken}`);
            // 尝试 API v3
            let response = await fetch(`https://${config.domain}/rest/api/3/project/${key}/versions`, {
                method: 'GET',
                headers: {
                    'Authorization': `Basic ${auth}`,
                    'Accept': 'application/json'
                }
            });
            // 如果 v3 不支持，回退到 v2
            if (response.status === 410 || response.status === 404) {
                response = await fetch(`https://${config.domain}/rest/api/2/project/${key}/versions`, {
                    method: 'GET',
                    headers: {
                        'Authorization': `Basic ${auth}`,
                        'Accept': 'application/json'
                    }
                });
            }
            if (!response.ok) {
                const errorText = await response.text();
                console.error('[Jira getProjectVersions] API响应错误', {
                    status: response.status,
                    statusText: response.statusText,
                    body: errorText
                });
                return [];
            }
            const versions = await response.json();
            const formattedVersions = Array.isArray(versions)
                ? versions.map((v) => ({
                    id: v.id,
                    name: v.name,
                    released: v.released || false
                }))
                : [];
            // 缓存结果
            await chrome.storage.local.set({
                [cacheKey]: formattedVersions,
                [`${cacheKey}_fetchedAt`]: now
            });
            return formattedVersions;
        }
        catch (error) {
            console.error('[Jira getProjectVersions] 请求异常', error);
            return [];
        }
    };
    // 获取最近使用的 Fix Versions（通过搜索最近的 issues）
    const getRecentFixVersions = async () => {
        // ...
        try {
            // 确保配置已加载
            await loadJiraConfig();
            const config = jiraConfig.value;
            if (!config.domain || !config.email || !config.apiToken) {
                console.error('[Jira getRecentFixVersions] 配置缺失', { config });
                return [];
            }
            // ...
            // 先查缓存，10分钟内不重复请求
            const cacheKey = 'jiraRecentFixVersions';
            const storage = await chrome.storage.local.get([cacheKey, `${cacheKey}_fetchedAt`]);
            const now = Date.now();
            if (Array.isArray(storage[cacheKey]) && storage[cacheKey].length > 0 && typeof storage[`${cacheKey}_fetchedAt`] === 'number') {
                if (now - storage[`${cacheKey}_fetchedAt`] < 10 * 60 * 1000) {
                    // ...
                    return storage[cacheKey];
                }
            }
            ('[Jira getRecentFixVersions] 缓存无效，开始请求 Jira API');
            // ...
            const auth = btoa(`${config.email}:${config.apiToken}`);
            // 混合策略：
            // 1. 先通过 JQL 查询最近 90 天的 issues（虽然只返回 100 条）
            // 2. 提取这些 issue 中的 fixVersion
            // 3. 同时提取这些 issue 涉及的项目
            // 4. 只为这些活跃项目获取完整的版本列表
            const versionsMap = new Map();
            const activeProjectKeys = new Set();
            // 第一步：查询最近 90 天的 issues
            const jql = 'updated >= -90d AND fixVersion is not EMPTY ORDER BY updated DESC';
            const response = await fetch(`https://${config.domain}/rest/api/3/search/jql`, {
                method: 'POST',
                headers: {
                    'Authorization': `Basic ${auth}`,
                    'Accept': 'application/json',
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    jql,
                    fields: ['fixVersions', 'project'],
                    maxResults: 100
                })
            });
            if (!response.ok) {
                const projects = await getJiraProjects();
                // 只获取前 10 个项目的版本，避免太慢
                for (const project of projects.slice(0, 10)) {
                    activeProjectKeys.add(project.key);
                }
            }
            else {
                const data = await response.json();
                // 从 issues 中提取 fixVersions 和项目
                if (Array.isArray(data.issues)) {
                    for (const issue of data.issues) {
                        // 收集版本
                        const fixVersions = issue.fields?.fixVersions;
                        if (Array.isArray(fixVersions)) {
                            for (const version of fixVersions) {
                                if (version.id && version.name && !versionsMap.has(version.id)) {
                                    versionsMap.set(version.id, {
                                        id: version.id,
                                        name: version.name
                                    });
                                }
                            }
                        }
                        // 收集活跃项目
                        const projectKey = issue.fields?.project?.key;
                        if (projectKey) {
                            activeProjectKeys.add(projectKey);
                        }
                    }
                }
                // ...
            }
            // 第二步：并行获取所有活跃项目的完整版本列表
            (`[Jira getRecentFixVersions] 开始并行获取 ${activeProjectKeys.size} 个活跃项目的完整版本列表`);
            // ...
            const nowDate = new Date();
            const sixMonthsAgo = new Date(nowDate.getTime() - 180 * 24 * 60 * 60 * 1000);
            // 并行请求所有项目的版本
            const versionPromises = Array.from(activeProjectKeys).map(async (projectKey) => {
                try {
                    const versionsResponse = await fetch(`https://${config.domain}/rest/api/3/project/${projectKey}/versions`, {
                        headers: {
                            'Authorization': `Basic ${auth}`,
                            'Accept': 'application/json'
                        }
                    });
                    if (!versionsResponse.ok) {
                        return [];
                    }
                    const versions = await versionsResponse.json();
                    if (!Array.isArray(versions)) {
                        return [];
                    }
                    // 过滤：只保留未发布的和最近 180 天内的版本
                    return versions.filter(version => {
                        if (!version.id || !version.name)
                            return false;
                        const releaseDate = version.releaseDate ? new Date(version.releaseDate) : null;
                        return !version.released || (releaseDate && releaseDate > sixMonthsAgo);
                    });
                }
                catch (error) {
                    console.error(`[Jira getRecentFixVersions] 获取项目 ${projectKey} 版本时出错:`, error);
                    return [];
                }
            });
            // 等待所有请求完成
            const allVersionsArrays = await Promise.all(versionPromises);
            // 合并所有版本并去重
            for (const versions of allVersionsArrays) {
                for (const version of versions) {
                    if (!versionsMap.has(version.id)) {
                        versionsMap.set(version.id, {
                            id: version.id,
                            name: version.name
                        });
                    }
                }
            }
            const versions = Array.from(versionsMap.values())
                .sort((a, b) => a.name.localeCompare(b.name));
            // ...
            // 缓存结果
            await chrome.storage.local.set({
                [cacheKey]: versions,
                [`${cacheKey}_fetchedAt`]: now
            });
            return versions;
        }
        catch (error) {
            console.error('[Jira getRecentFixVersions] 请求异常', error);
            return [];
        }
    };
    // 获取 Jira 可用的字段列表（用于筛选器配置）
    const getJiraFields = async () => {
        const config = jiraConfig.value;
        if (!config.domain || !config.email || !config.apiToken) {
            console.error('[Jira getFields] 配置缺失', { config });
            return [];
        }
        const auth = btoa(`${config.email}:${config.apiToken}`);
        try {
            const response = await fetch(`https://${config.domain}/rest/api/3/field`, {
                method: 'GET',
                headers: {
                    'Authorization': `Basic ${auth}`,
                    'Accept': 'application/json'
                }
            });
            if (!response.ok) {
                console.error('[Jira getFields] API 请求失败', response.status, response.statusText);
                return [];
            }
            const fields = await response.json();
            // 返回所有字段，不进行过滤
            // 让 ProductReport.vue 根据常用字段列表进行筛选
            const filterableFields = fields;
            return filterableFields.map((field) => ({
                id: field.id,
                name: field.name,
                schema: field.schema
            }));
        }
        catch (error) {
            console.error('[Jira getFields] 请求异常', error);
            return [];
        }
    };
    // 获取指定字段的所有可能值（去重）
    const getFieldValues = async (fieldId) => {
        const config = jiraConfig.value;
        if (!config.domain || !config.email || !config.apiToken) {
            console.error('[Jira getFieldValues] 配置缺失', { config });
            return [];
        }
        // 对于 fixVersions，使用现有的 getRecentFixVersions
        if (fieldId === 'fixVersions') {
            return await getRecentFixVersions();
        }
        // 对于某些字段，直接返回空（让用户手动输入）
        // 日期字段让用户手动输入
        const noAutoCompleteFields = ['project', 'assignee', 'reporter', 'duedate', 'resolutiondate', 'created', 'updated'];
        if (noAutoCompleteFields.includes(fieldId)) {
            return [];
        }
        const auth = btoa(`${config.email}:${config.apiToken}`);
        try {
            // 使用 v3 API 的 POST 方式（与 getRecentFixVersions 相同）
            // JQL 必须有实际的查询条件，不能只有 ORDER BY
            const jql = 'updated >= -90d ORDER BY updated DESC';
            const response = await fetch(`https://${config.domain}/rest/api/3/search/jql`, {
                method: 'POST',
                headers: {
                    'Authorization': `Basic ${auth}`,
                    'Accept': 'application/json',
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    jql,
                    fields: [fieldId],
                    maxResults: 500
                })
            });
            if (!response.ok) {
                const errorText = await response.text();
                console.error(`[Jira getFieldValues] 字段 ${fieldId} API 请求失败:`, response.status, response.statusText, errorText);
                return [];
            }
            const data = await response.json();
            const issues = data.issues || [];
            // 提取字段值并去重
            const valueSet = new Map();
            for (const issue of issues) {
                if (!issue.fields)
                    continue;
                const fieldValue = issue.fields[fieldId];
                if (!fieldValue)
                    continue;
                if (Array.isArray(fieldValue)) {
                    // 处理数组类型（如 labels, components）
                    for (const item of fieldValue) {
                        if (typeof item === 'string') {
                            valueSet.set(item, item);
                        }
                        else if (item && item.id && item.name) {
                            valueSet.set(item.id, item.name);
                        }
                        else if (item && item.value) {
                            // 某些自定义字段使用 value 属性
                            valueSet.set(item.value, item.value);
                        }
                    }
                }
                else if (typeof fieldValue === 'string') {
                    // 处理字符串类型
                    valueSet.set(fieldValue, fieldValue);
                }
                else if (typeof fieldValue === 'number') {
                    // 处理数字类型
                    const strValue = String(fieldValue);
                    valueSet.set(strValue, strValue);
                }
                else if (fieldValue && fieldValue.id && fieldValue.name) {
                    // 处理对象类型（如 priority, status）
                    valueSet.set(fieldValue.id, fieldValue.name);
                }
                else if (fieldValue && fieldValue.value) {
                    // 处理某些自定义字段的值对象
                    const value = String(fieldValue.value);
                    valueSet.set(value, value);
                }
                else if (fieldValue && fieldValue.displayName) {
                    // 处理用户字段（如 assignee, reporter）
                    valueSet.set(fieldValue.accountId || fieldValue.name || fieldValue.key, fieldValue.displayName);
                }
            }
            const values = Array.from(valueSet.entries()).map(([id, name]) => ({
                id,
                name
            }));
            return values;
        }
        catch (error) {
            console.error('[Jira getFieldValues] 请求异常', error);
            return [];
        }
    };
    return {
        jiraIssues,
        isTestingJira,
        jiraTestResult,
        jiraConfig,
        isConfigComplete,
        loadJiraConfig,
        saveJiraConfig,
        testJiraConnection,
        searchJiraIssues,
        searchJiraIssuesByJql,
        getJiraIssueUrl,
        createJiraIssue,
        getJiraProjects,
        getJiraCreateMeta,
        getCurrentUser,
        getProjectVersions,
        getRecentFixVersions,
        getJiraFields,
        getFieldValues
    };
}
export function useJira() {
    if (!instance) {
        instance = createJira();
    }
    return instance;
}
//# sourceMappingURL=useJira.js.map