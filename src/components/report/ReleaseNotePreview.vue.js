import { reactive, ref, watch, onMounted } from 'vue';
import { useJira } from '../../composables/useJira';
function openJiraCreateIssue() {
    const domain = jiraConfig.value.domain;
    if (domain) {
        // 跳转到 Jira 创建 Issue 页面，自动带上项目
        window.open(`https://${domain}`, '_blank');
    }
    else {
        alert('请先选择项目');
    }
}
// 顶层声明动态表单相关变量，保证模板可用
const createMetaLoading = ref(false);
const createMetaError = ref('');
const dynamicFields = ref([]);
const dynamicForm = reactive({});
// 自动获取当前用户 accountId 并赋值 dynamicForm['assignee']
const { createJiraIssue, getJiraProjects, jiraConfig, getCurrentUser } = useJira();
let currentUserAccountId = null;
const fetchCurrentUser = async () => {
    try {
        const user = await getCurrentUser();
        if (user && user.accountId) {
            currentUserAccountId = user.accountId;
            dynamicForm['assignee'] = user.accountId;
        }
    }
    catch (e) {
        console.warn('[Jira] 获取当前用户 accountId 失败', e);
    }
};
onMounted(fetchCurrentUser);
// 打开弹窗时强制拉取项目key，并刷新 assignee
const handleOpenCreateIssue = async () => {
    await fetchCurrentUser();
    showCreateIssue.value = true;
    const projects = await getJiraProjects();
    if (projects.length > 0) {
    }
    else {
        console.warn('[Jira项目Key列表] 未获取到任何项目');
    }
};
const showCreateIssue = ref(false);
const createLoading = ref(false);
const createResult = ref(null);
const createSummary = ref('');
const createDescription = ref('');
const createProjectKey = ref('');
const projectOptions = ref([]);
const createTeam = ref('');
import { getJiraCreateMeta } from '../../composables/useJira';
// 弹窗打开时加载项目列表
watch(showCreateIssue, async (val) => {
    if (val) {
        const storage = await chrome.storage.local.get(['jiraProjects']);
        if (Array.isArray(storage.jiraProjects) && storage.jiraProjects.length > 0) {
            projectOptions.value = storage.jiraProjects;
        }
        else {
            projectOptions.value = await getJiraProjects();
        }
        createProjectKey.value = '';
        dynamicFields.value = [];
        createMetaError.value = '';
    }
});
// 监听项目选择，动态拉取 createmeta
const onProjectKeyChange = async () => {
    if (!createProjectKey.value || createProjectKey.value.length < 3) {
        dynamicFields.value = [];
        projectOptions.value = [];
        return;
    }
    // 自动补全项目列表
    projectOptions.value = (await getJiraProjects()).filter(p => p.key.toLowerCase().includes(createProjectKey.value.toLowerCase()));
    createMetaLoading.value = true;
    createMetaError.value = '';
    try {
        const meta = await getJiraCreateMeta(createProjectKey.value);
        if (!meta || !meta.projects || !meta.projects[0] || !meta.projects[0].issuetypes[0]) {
            createMetaError.value = '未获取到 Jira 字段元数据';
            dynamicFields.value = [];
        }
        else {
            const fields = meta.projects[0].issuetypes[0].fields;
            const issueTypes = meta.projects[0].issuetypes;
            const hasIssueTypeField = Object.keys(fields).some(k => k.toLowerCase() === 'issuetype');
            // 调试：打印所有 required 字段 key 和 name
            let dynamicRequiredFields = Object.entries(fields)
                .filter(([_, field]) => field.required)
                .map(([key, field]) => {
                // issuetype 特判：始终渲染为单选下拉框，value为id
                if (key === 'issuetype' && issueTypes && issueTypes.length > 1) {
                    return {
                        key,
                        name: field.name,
                        required: field.required,
                        component: 'select',
                        props: {
                            options: issueTypes.map((t) => ({ label: t.name, value: t.id })),
                            multiple: false,
                            class: 'w-full border border-gray-300 rounded px-3 py-2',
                        },
                        description: field.description
                    };
                }
                // assignee 字段自动渲染为下拉框（如有 allowedValues）
                if (key.toLowerCase() === 'assignee' && Array.isArray(field.allowedValues) && field.allowedValues.length > 0) {
                    return {
                        key,
                        name: field.name,
                        required: field.required,
                        component: 'select',
                        props: {
                            options: field.allowedValues.map((opt) => ({ label: opt.displayName || opt.name || opt.value, value: opt.accountId || opt.id || opt.value })),
                            class: 'w-full border border-gray-300 rounded px-3 py-2',
                        },
                        description: field.description
                    };
                }
                // allowedValues 下拉（如 Team）
                if (Array.isArray(field.allowedValues) && field.allowedValues.length > 0) {
                    // Team 字段强制渲染为单选下拉框
                    const isTeam = key.toLowerCase() === 'team';
                    return {
                        key,
                        name: field.name,
                        required: field.required,
                        component: 'select',
                        props: {
                            options: field.allowedValues.map((opt) => ({ label: opt.value, value: opt.id })),
                            multiple: false, // Team 只允许单选
                            class: 'w-full border border-gray-300 rounded px-3 py-2',
                        },
                        description: field.description
                    };
                }
                // 普通输入框
                return {
                    key,
                    name: field.name,
                    required: field.required,
                    component: 'input',
                    props: { type: 'text', placeholder: field.name },
                    description: field.description
                };
            });
            // 调试：打印所有 required 字段 key 和 name
            // 如果 fields 里没有 issuetype，强制插入 select
            if (!hasIssueTypeField && issueTypes && issueTypes.length > 1) {
                const defaultType = issueTypes.find((t) => t.default) || issueTypes[0];
                // 防止重复
                if (dynamicRequiredFields.some(f => f.key === 'issuetype')) {
                    console.warn('[Jira] issuetype 字段重复渲染，已跳过 input 版本');
                    dynamicRequiredFields = dynamicRequiredFields.filter(f => f.key !== 'issuetype');
                }
                dynamicFields.value = [
                    {
                        key: 'issuetype',
                        name: 'Issue Type',
                        required: true,
                        component: 'select',
                        props: {
                            options: issueTypes.map((t) => ({ label: t.name, value: t.id })),
                            multiple: false,
                            class: 'w-full border border-gray-300 rounded px-3 py-2',
                        },
                        description: '请选择 Issue Type',
                    },
                    ...dynamicRequiredFields
                ];
                // 不自动赋默认值，等待用户选择
            }
            else {
                // fields 里有 issuetype，直接用原始字段
                dynamicFields.value = dynamicRequiredFields;
                // 自动填充 issuetype 默认值（如有）
                // 不自动赋默认值，等待用户选择
            }
            // 先清空 dynamicForm，防止旧 key 残留
            Object.keys(dynamicForm).forEach(k => delete dynamicForm[k]);
            // 自动填充所有 required 字段的默认值（如有），但不覆盖 issuetype
            dynamicFields.value.forEach(field => {
                if (field.key === 'issuetype')
                    return;
                if (fields[field.key] && fields[field.key].hasOwnProperty('defaultValue')) {
                    dynamicForm[field.key] = fields[field.key].defaultValue;
                }
                else {
                    dynamicForm[field.key] = '';
                }
            });
        }
    }
    catch (e) {
        console.error('[Jira createmeta 拉取失败]', e);
        createMetaError.value = e?.message || '拉取 Jira 字段失败';
        dynamicFields.value = [];
    }
    finally {
        createMetaLoading.value = false;
    }
};
// 生成 Jira ADF 表格内容
function generateJiraADFTable() {
    // 只生成表格部分，示例：2列（Key, Summary）
    const table = {
        type: 'table',
        content: [
            {
                type: 'tableRow',
                content: [
                    { type: 'tableHeader', content: [{ type: 'text', text: 'Key' }] },
                    { type: 'tableHeader', content: [{ type: 'text', text: 'Summary' }] }
                ]
            },
            ...props.jiraIssues.map(issue => ({
                type: 'tableRow',
                content: [
                    { type: 'tableCell', content: [{ type: 'text', text: issue.key }] },
                    { type: 'tableCell', content: [{ type: 'text', text: issue.summary }] }
                ]
            }))
        ]
    };
    return table;
}
function generateADFDescription() {
    // 生成完整ADF文档结构，包含表格和描述
    return {
        version: 1,
        type: 'doc',
        content: [
            {
                type: 'paragraph',
                content: [
                    { type: 'text', text: createDescription.value || 'Master Issue for Release' }
                ]
            },
            generateJiraADFTable()
        ]
    };
}
const handleCreateIssue = async () => {
    // 自动用 token 关联的当前用户作为 assignee，无需用户选择
    if (currentUserAccountId) {
        dynamicForm['assignee'] = currentUserAccountId;
    }
    // 获取 createmeta 字段定义
    let fields = {};
    if (dynamicFields.value.length && createProjectKey.value) {
        try {
            const meta = await getJiraCreateMeta(createProjectKey.value);
            if (meta && meta.projects && meta.projects[0] && meta.projects[0].issuetypes[0]) {
                fields = meta.projects[0].issuetypes[0].fields;
            }
        }
        catch { }
    }
    // 校验所有 required 字段
    for (const [key, field] of Object.entries(fields)) {
        // 跳过 description 和 project 字段的必填校验，projectKey 单独校验
        if (field.required && key !== 'description' && key !== 'project' && !dynamicForm[key]) {
            createResult.value = `请填写${field.name}`;
            return;
        }
    }
    if (!createProjectKey.value) {
        createResult.value = '请选择或填写项目Key';
        return;
    }
    createLoading.value = true;
    createResult.value = null;
    // 动态组装 params
    const params = {};
    for (const [key, field] of Object.entries(fields)) {
        // 1. required 字段：取 dynamicForm
        if (field.required) {
            // 特殊处理 description：始终自动赋值，无需用户输入
            if (key === 'description') {
                params[key] = generateADFDescription();
                continue;
            }
            // issuetype 字段：始终发送 {id: ...}，确保用用户选择的 id
            if (key === 'issuetype') {
                // 查找当前选中的 issueType id 是否在 options 里
                const selectedId = dynamicForm['issuetype'];
                const validId = Array.isArray(fields['issuetype']?.allowedValues)
                    ? fields['issuetype'].allowedValues.find((t) => t.id === selectedId)
                    : null;
                if (selectedId && validId) {
                    params[key] = { id: selectedId };
                }
                else if (selectedId) {
                    // fallback: 直接传 id
                    params[key] = { id: selectedId };
                }
                continue;
            }
            // 通用 array 类型处理：schema.type === 'array'，始终以数组形式传递
            if (field.schema && field.schema.type === 'array') {
                let value = dynamicForm[key];
                if (!Array.isArray(value)) {
                    value = value ? [value] : [];
                }
                // Jira 多选 option 类型通常需要 {id} 包裹
                params[key] = value.filter(Boolean).map((id) => ({ id: typeof id === 'object' && id.id ? id.id : id }));
                continue;
            }
            // option 类型
            if (field.schema && field.schema.type === 'option') {
                if (typeof dynamicForm[key] === 'string' && dynamicForm[key]) {
                    params[key] = { id: dynamicForm[key] };
                }
                else if (dynamicForm[key] && typeof dynamicForm[key].id === 'string') {
                    params[key] = { id: dynamicForm[key].id };
                }
                continue;
            }
            // 其它直接赋值
            params[key] = dynamicForm[key];
            continue;
        }
        // 2. 非 required 且有 defaultValue
        if (!field.required && field.defaultValue !== undefined && field.defaultValue !== null) {
            if (field.schema && field.schema.type === 'option' && field.defaultValue.id) {
                params[key] = { id: field.defaultValue.id };
            }
            else {
                params[key] = field.defaultValue;
            }
            continue;
        }
        // 3. 其它情况不加
    }
    // projectKey 必须带上
    params['projectKey'] = createProjectKey.value;
    params['project'] = createProjectKey.value;
    // assignee 字段自动带上当前用户
    if (currentUserAccountId) {
        params['assignee'] = currentUserAccountId;
    }
    // 调试：打印最终 params
    // 类型断言，保证 TS 类型安全
    const res = await createJiraIssue(params);
    createLoading.value = false;
    if (res.success) {
        createResult.value = `创建成功：<a href="${res.url}" target="_blank" style="color:#2563eb;">${res.key}</a>`;
        showCreateIssue.value = false;
        Object.keys(dynamicForm).forEach(k => dynamicForm[k] = '');
        createProjectKey.value = '';
        // TODO: 可在此处自动刷新issue列表
    }
    else {
        createResult.value = res.message || '创建失败';
    }
};
const props = withDefaults(defineProps(), {
    defaultExpanded: true
});
// 统一格式切换逻辑，顺序：jira, html, markdown, 简洁, json
// 调试：打印第一条 issue 的内容
if (props.jiraIssues && props.jiraIssues.length > 0) {
    // eslint-disable-next-line no-console
}
const previewFormats = [
    { key: 'jira', label: 'JIRA' },
    { key: 'html', label: 'HTML' },
    { key: 'markdown', label: 'Markdown' },
    { key: 'simple', label: '简洁' },
    { key: 'json', label: 'JSON' }
];
const selectedPreviewFormat = ref('jira');
// 兼容旧逻辑
const isExpanded = ref(props.defaultExpanded);
const copySuccess = ref(false);
const previewContent = ref();
// 生成简洁格式
const generateSimpleReleaseNotes = () => {
    const now = new Date().toLocaleDateString('zh-CN');
    let content = `【发布说明】\n${now}\n${'-'.repeat(32)}\n\n`;
    if (props.jiraIssues.length > 0) {
        content += `【功能更新】\n`;
        props.jiraIssues.forEach((issue, idx) => {
            content += `  ${idx + 1}. ${issue.key} - ${issue.summary}\n     状态: ${issue.status}`;
            if (issue.assignee)
                content += `\n     负责人: ${issue.assignee}`;
            content += '\n';
        });
    }
    if (props.commits.length > 0) {
        content += `【详细变更记录】\n`;
        props.commits.forEach((commit, idx) => {
            content += `  ${idx + 1}. [${commit.sha.substring(0, 7)}] ${commit.message} - ${commit.author.name}\n`;
        });
    }
    content += `\n${'-'.repeat(32)}`;
    return content;
};
// 生成 Markdown
const generateMarkdownReleaseNotes = () => {
    const now = new Date().toLocaleDateString('zh-CN');
    let content = `# 发布说明\n\n> 日期：${now}\n\n---\n\n`;
    if (props.jiraIssues.length > 0) {
        content += `## ✨ 功能更新\n\n`;
        props.jiraIssues.forEach(issue => {
            content += `- **${issue.key}** - ${issue.summary}  `;
            content += `\n  - 状态: ${issue.status}`;
            if (issue.assignee)
                content += `\n  - 负责人: ${issue.assignee}`;
            // 相关提交
            const relatedCommits = props.commits.filter(commit => commit.relatedIssues?.some(ri => ri.key === issue.key));
            if (relatedCommits.length > 0) {
                content += `\n  - 相关提交:`;
                relatedCommits.forEach(commit => {
                    content += `\n    - [\`${commit.sha.substring(0, 7)}\`](${commit.url}) ${commit.message}`;
                });
            }
            content += '\n';
        });
    }
    if (props.commits.length > 0) {
        content += `\n## 📝 详细变更记录\n\n`;
        props.commits.forEach(commit => {
            content += `- [\`${commit.sha.substring(0, 7)}\`](${commit.url}) ${commit.message} - ${commit.author.name}\n`;
        });
    }
    content += `\n---`;
    return content;
};
// 生成 HTML（参考 Report-new.vue.backup.20250916 的 generateHTMLReleaseNotes）
const generateHTMLReleaseNotes = () => {
    const now = new Date().toLocaleDateString('zh-CN').replace(/\//g, '/');
    let html = `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; line-height: 1.6; color: #333; max-width: 1000px; margin: 0 auto; padding: 20px; background: white;">`;
    // Description
    html += `<div style="margin-bottom: 24px;">`;
    html += `<h2 style="font-size: 18px; font-weight: bold; margin: 0 0 8px 0; color: #333;">Description</h2>`;
    html += `<p style="margin: 0; color: #666;">Master Issue for ${now} Release</p>`;
    html += `</div>`;
    // Issue List
    html += `<div style="margin-bottom: 24px;">`;
    html += `<h2 style="font-size: 18px; font-weight: bold; margin: 0 0 16px 0; color: #333;">Issue List</h2>`;
    if (props.jiraIssues.length > 0) {
        html += `<table style="width: 100%; border-collapse: collapse; border: 1px solid #ddd; font-size: 14px;">`;
        html += `<thead>`;
        html += `<tr style="background: #f5f5f5;">`;
        html += `<th style="padding: 8px; text-align: left; border: 1px solid #ddd; font-weight: bold;">Type</th>`;
        html += `<th style="padding: 8px; text-align: left; border: 1px solid #ddd; font-weight: bold;">Key</th>`;
        html += `<th style="padding: 8px; text-align: left; border: 1px solid #ddd; font-weight: bold;">Summary</th>`;
        html += `<th style="padding: 8px; text-align: left; border: 1px solid #ddd; font-weight: bold;">Assignee</th>`;
        html += `<th style="padding: 8px; text-align: left; border: 1px solid #ddd; font-weight: bold;">Status</th>`;
        html += `<th style="padding: 8px; text-align: left; border: 1px solid #ddd; font-weight: bold;">Parent</th>`;
        html += `</tr>`;
        html += `</thead>`;
        html += `<tbody>`;
        props.jiraIssues.forEach(issue => {
            const assignee = issue.assignee || '';
            const issueType = issue.type || 'Story';
            const status = issue.status;
            // 优先使用真实 parent 字段
            let parentHtml = '';
            if (issue.parent && (issue.parent.key || issue.parent.url)) {
                if (issue.parent.url && issue.parent.key) {
                    parentHtml = `<a href="${issue.parent.url}" target="_blank" style="color:#2563eb;text-decoration:underline;">${issue.parent.key}</a>`;
                }
                else if (issue.parent.key) {
                    parentHtml = issue.parent.key;
                }
                else if (issue.parent.url) {
                    parentHtml = `<a href="${issue.parent.url}" target="_blank" style="color:#2563eb;text-decoration:underline;">Parent</a>`;
                }
            }
            let displaySummary = issue.summary;
            if (status === 'Closed' || status === 'Done') {
                displaySummary += '<br><br>+Verified on QA Folder';
            }
            // 构造 Jira issue 链接（假设 key 形如 ABC-123）
            let jiraUrl = '';
            if (issue.url) {
                jiraUrl = issue.url;
            }
            else if (issue.key && typeof issue.key === 'string' && jiraConfig.value?.domain) {
                // 使用配置的 Jira 域名
                jiraUrl = `https://${jiraConfig.value.domain}/browse/${issue.key}`;
            }
            html += `<tr>`;
            html += `<td style="padding: 8px; border: 1px solid #ddd; vertical-align: top;">${issueType}</td>`;
            html += `<td style="padding: 8px; border: 1px solid #ddd; vertical-align: top;">` +
                (jiraUrl ? `<a href="${jiraUrl}" target="_blank" style="color:#2563eb;text-decoration:underline;"><strong>${issue.key}</strong></a>` : `<strong>${issue.key}</strong>`) +
                `</td>`;
            html += `<td style="padding: 8px; border: 1px solid #ddd; vertical-align: top;">${displaySummary}</td>`;
            // Assignee/Status 如无实时刷新意义可弱化或隐藏
            // html += `<td style=\"padding: 8px; border: 1px solid #ddd; vertical-align: top; color: #bbb;\">${assignee}</td>`
            // html += `<td style=\"padding: 8px; border: 1px solid #ddd; vertical-align: top; color: #bbb;\"><strong>${status}</strong></td>`
            html += `<td style="padding: 8px; border: 1px solid #ddd; vertical-align: top; color: #bbb;">${assignee}</td>`;
            html += `<td style="padding: 8px; border: 1px solid #ddd; vertical-align: top; color: #bbb;"><strong>${status}</strong></td>`;
            html += `<td style="padding: 8px; border: 1px solid #ddd; vertical-align: top;">${parentHtml}</td>`;
            html += `</tr>`;
        });
        html += `</tbody>`;
        html += `</table>`;
    }
    html += `</div>`;
    // Release Projects
    html += `<div style="margin-bottom: 24px;">`;
    html += `<h2 style="font-size: 18px; font-weight: bold; margin: 0 0 16px 0; color: #333;">Release Projects</h2>`;
    // 按真实 Jira issue 的 fields.project 字段分组
    // 支持 fields.project.name 或 fields.project.key
    const projectMap = new Map();
    props.jiraIssues.forEach(issue => {
        let projectName = '';
        if (issue.fields && issue.fields.project) {
            const p = issue.fields.project;
            projectName = p.name || p.key || '';
        }
        if (projectName) {
            if (!projectMap.has(projectName)) {
                projectMap.set(projectName, []);
            }
            projectMap.get(projectName).push(issue);
        }
    });
    // 渲染每个项目分组，风格与 Release Component 区域一致
    if (projectMap.size > 0) {
        projectMap.forEach((issues, projectName) => {
            html += `<p style="margin: 0 0 8px 0; color: #666;">`;
            html += `<strong>${projectName}</strong> (${issues.length} Issues)`;
            html += `</p>`;
        });
    }
    else {
        html += `<div style=\"margin-bottom: 20px;\"><span style=\"color:#999;\">N/A</span></div>`;
    }
    html += `</div>`;
    // Release Component
    html += `<div style="margin-bottom: 24px;">`;
    html += `<h2 style="font-size: 18px; font-weight: bold; margin: 0 0 16px 0; color: #333;">Release Component</h2>`;
    if (props.commits.length > 0) {
        // 用仓库名或服务名，兼容 repository 字段不存在的情况
        const repoSet = new Set(props.commits
            .map((c) => (typeof c.repository === 'string' ? c.repository : undefined))
            .filter(Boolean));
        if (repoSet.size > 0) {
            Array.from(repoSet).forEach(repo => {
                html += `<p style=\"margin: 0 0 8px 0; color: #666;\">`;
                html += `<strong>${repo}</strong>`;
                html += `</p>`;
            });
        }
    }
    html += `</div>`;
    // Release Dependency
    html += `<div style="margin-bottom: 24px;">`;
    html += `<h2 style="font-size: 18px; font-weight: bold; margin: 0 0 8px 0; color: #333;">Release Dependency</h2>`;
    html += `<p style="margin: 0; color: #666;">N/A </p>`;
    html += `</div>`;
    // Release Sequence
    html += `<div style="margin-bottom: 24px;">`;
    html += `<h2 style="font-size: 18px; font-weight: bold; margin: 0 0 8px 0; color: #333;">Release Sequence</h2>`;
    html += `<p style="margin: 0; color: #666;">N/A</p>`;
    html += `</div>`;
    html += `</div>`;
    return html;
};
// 生成 JSON
const generateReleaseNotesData = () => {
    return {
        date: new Date().toISOString(),
        issues: props.jiraIssues,
        commits: props.commits
    };
};
// Jira 富文本渲染（参考 Report-new.vue.backup.20250916 的 renderJiraADFAsHTML）
const renderJiraADFAsHTML = () => {
    // 直接用 generateHTMLReleaseNotes 的内容结构和样式，保证 Jira 粘贴所见即所得
    return generateHTMLReleaseNotes();
};
// 复制
const copyReleaseNotes = async () => {
    let content = '';
    switch (selectedPreviewFormat.value) {
        case 'simple':
            content = generateSimpleReleaseNotes();
            break;
        case 'markdown':
            content = generateMarkdownReleaseNotes();
            break;
        case 'html':
            content = generateHTMLReleaseNotes();
            break;
        case 'json':
            content = JSON.stringify(generateReleaseNotesData(), null, 2);
            break;
        case 'jira':
            await copyJiraRichText();
            return;
    }
    try {
        await navigator.clipboard.writeText(content);
        copySuccess.value = true;
        setTimeout(() => { copySuccess.value = false; }, 2000);
    }
    catch (err) {
        console.error('复制失败:', err);
    }
};
// 复制 Jira 富文本
const copyJiraRichText = async () => {
    const htmlContent = renderJiraADFAsHTML();
    // 保留常见块级标签为换行，去除其它标签
    let plainText = htmlContent
        .replace(/<\s*(br|\/p|\/div|\/tr|\/li)[^>]*>/gi, '\n')
        .replace(/<[^>]+>/g, '')
        .replace(/\n{2,}/g, '\n')
        .replace(/[ \t]+$/gm, '')
        .trim();
    try {
        if (navigator.clipboard && window.ClipboardItem) {
            const htmlBlob = new Blob([htmlContent], { type: 'text/html' });
            const textBlob = new Blob([plainText], { type: 'text/plain' });
            const clipboardItem = new window.ClipboardItem({ 'text/html': htmlBlob, 'text/plain': textBlob });
            await navigator.clipboard.write([clipboardItem]);
            copySuccess.value = true;
            setTimeout(() => { copySuccess.value = false; }, 2000);
            return;
        }
    }
    catch (err) {
        console.warn('HTML 复制失败，尝试降级为纯文本:', err);
    }
    // fallback: 纯文本
    try {
        await navigator.clipboard.writeText(plainText);
        copySuccess.value = true;
        setTimeout(() => { copySuccess.value = false; }, 2000);
    }
    catch (err2) {
        copySuccess.value = false;
        alert('复制失败：' + (err2 instanceof Error ? err2.message : String(err2)));
        console.error('复制失败:', err2);
    }
};
const generateMarkdown = (dateStr) => {
    let content = `# 发布说明 - ${dateStr}\n\n`;
    if (props.jiraIssues.length > 0) {
        content += `## ✨ 功能更新\n\n`;
        props.jiraIssues.forEach(issue => {
            content += `### ${issue.key} - ${issue.summary}\n`;
            content += `- **状态**: ${issue.status}\n`;
            if (issue.assignee)
                content += `- **负责人**: ${issue.assignee}\n`;
            // 相关提交
            const relatedCommits = props.commits.filter(commit => commit.relatedIssues?.some(relatedIssue => relatedIssue.key === issue.key));
            if (relatedCommits.length > 0) {
                content += `- **相关提交**:\n`;
                relatedCommits.forEach(commit => {
                    content += `  - [\`${commit.sha.substring(0, 7)}\`](${commit.url}) ${commit.message}\n`;
                });
            }
            content += `\n`;
        });
    }
    if (props.commits.length > 0) {
        content += `## 📝 详细变更记录\n\n`;
        props.commits.forEach(commit => {
            content += `- [\`${commit.sha.substring(0, 7)}\`](${commit.url}) ${commit.message} - ${commit.author.name}\n`;
        });
    }
    return content;
};
const generatePlainText = (dateStr) => {
    let content = `发布说明 - ${dateStr}\n${'='.repeat(50)}\n\n`;
    if (props.jiraIssues.length > 0) {
        content += `功能更新:\n${'-'.repeat(20)}\n`;
        props.jiraIssues.forEach((issue, index) => {
            content += `${index + 1}. ${issue.key} - ${issue.summary}\n`;
            content += `   状态: ${issue.status}\n`;
            if (issue.assignee)
                content += `   负责人: ${issue.assignee}\n`;
            content += `\n`;
        });
    }
    if (props.commits.length > 0) {
        content += `详细变更记录:\n${'-'.repeat(20)}\n`;
        props.commits.forEach((commit, index) => {
            content += `${index + 1}. [${commit.sha.substring(0, 7)}] ${commit.message} - ${commit.author.name}\n`;
        });
    }
    return content;
};
const generateJiraFormat = (dateStr) => {
    let content = `h1. 发布说明 - ${dateStr}\n\n`;
    if (props.jiraIssues.length > 0) {
        content += `h2. ✨ 功能更新\n\n`;
        props.jiraIssues.forEach(issue => {
            content += `h3. ${issue.key} - ${issue.summary}\n`;
            content += `* *状态*: ${issue.status}\n`;
            if (issue.assignee)
                content += `* *负责人*: ${issue.assignee}\n`;
            // 相关提交
            const relatedCommits = props.commits.filter(commit => commit.relatedIssues?.some(relatedIssue => relatedIssue.key === issue.key));
            if (relatedCommits.length > 0) {
                content += `* *相关提交*:\n`;
                relatedCommits.forEach(commit => {
                    content += `** [${commit.sha.substring(0, 7)}|${commit.url}] ${commit.message}\n`;
                });
            }
            content += `\n`;
        });
    }
    if (props.commits.length > 0) {
        content += `h2. 📝 详细变更记录\n\n`;
        props.commits.forEach(commit => {
            content += `* [${commit.sha.substring(0, 7)}|${commit.url}] ${commit.message} - ${commit.author.name}\n`;
        });
    }
    return content;
};
debugger; /* PartiallyEnd: #3632/scriptSetup.vue */
const __VLS_withDefaultsArg = (function (t) { return t; })({
    defaultExpanded: true
});
const __VLS_ctx = {};
let __VLS_elements;
let __VLS_components;
let __VLS_directives;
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
}
var __VLS_3;
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "p-6 border-b border-gray-200" },
});
__VLS_asFunctionalElement(__VLS_elements.h3, __VLS_elements.h3)({
    ...{ class: "text-lg font-semibold text-gray-900 flex items-center gap-2" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "p-6" },
});
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "mb-4 flex flex-wrap gap-2 items-center" },
});
for (const [format] of __VLS_getVForSourceType((__VLS_ctx.previewFormats))) {
    // @ts-ignore
    [previewFormats,];
    __VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
        ...{ onClick: (...[$event]) => {
                __VLS_ctx.selectedPreviewFormat = format.key;
                // @ts-ignore
                [selectedPreviewFormat,];
            } },
        key: (format.key),
        ...{ class: ([
                'px-3 py-1 text-sm rounded-md border transition-colors',
                __VLS_ctx.selectedPreviewFormat === format.key
                    ? 'bg-blue-500 text-white border-blue-500'
                    : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
            ]) },
    });
    // @ts-ignore
    [selectedPreviewFormat,];
    (format.label);
}
__VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
    ...{ onClick: (...[$event]) => {
            __VLS_ctx.selectedPreviewFormat === 'jira' ? __VLS_ctx.copyJiraRichText() : __VLS_ctx.copyReleaseNotes();
            // @ts-ignore
            [selectedPreviewFormat, copyJiraRichText, copyReleaseNotes,];
        } },
    ...{ class: "ml-auto px-4 py-1 text-sm bg-green-500 text-white rounded-md hover:bg-green-600 transition-colors" },
});
__VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
    ...{ onClick: (__VLS_ctx.openJiraCreateIssue) },
    ...{ class: "ml-2 px-4 py-1 text-sm bg-yellow-500 text-white rounded-md hover:bg-yellow-600 transition-colors flex items-center gap-1" },
});
// @ts-ignore
[openJiraCreateIssue,];
__VLS_asFunctionalElement(__VLS_elements.svg, __VLS_elements.svg)({
    xmlns: "http://www.w3.org/2000/svg",
    ...{ class: "inline-block" },
    width: "16",
    height: "16",
    fill: "none",
    viewBox: "0 0 24 24",
    stroke: "currentColor",
});
__VLS_asFunctionalElement(__VLS_elements.path)({
    'stroke-linecap': "round",
    'stroke-linejoin': "round",
    'stroke-width': "2",
    d: "M14 3h7m0 0v7m0-7L10 14m-7 7h7a2 2 0 002-2v-7",
});
if (__VLS_ctx.showCreateIssue) {
    // @ts-ignore
    [showCreateIssue,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-30" },
    });
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "bg-white rounded-lg shadow-lg p-6 w-full max-w-md" },
    });
    __VLS_asFunctionalElement(__VLS_elements.h3, __VLS_elements.h3)({
        ...{ class: "text-lg font-semibold mb-4" },
    });
    __VLS_asFunctionalElement(__VLS_elements.form, __VLS_elements.form)({
        ...{ onSubmit: (__VLS_ctx.handleCreateIssue) },
    });
    // @ts-ignore
    [handleCreateIssue,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "mb-3" },
    });
    __VLS_asFunctionalElement(__VLS_elements.label, __VLS_elements.label)({
        ...{ class: "block text-sm mb-1" },
    });
    __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
        ...{ class: "text-red-500" },
    });
    __VLS_asFunctionalElement(__VLS_elements.input)({
        ...{ onChange: (__VLS_ctx.onProjectKeyChange) },
        ...{ onBlur: (__VLS_ctx.onProjectKeyChange) },
        ...{ class: "w-full border rounded px-2 py-1" },
        list: "project-list",
        placeholder: "请选择或输入项目Key",
        autocomplete: "off",
    });
    (__VLS_ctx.createProjectKey);
    // @ts-ignore
    [onProjectKeyChange, onProjectKeyChange, createProjectKey,];
    __VLS_asFunctionalElement(__VLS_elements.datalist, __VLS_elements.datalist)({
        id: "project-list",
    });
    for (const [p] of __VLS_getVForSourceType((__VLS_ctx.projectOptions))) {
        // @ts-ignore
        [projectOptions,];
        __VLS_asFunctionalElement(__VLS_elements.option, __VLS_elements.option)({
            key: (p.key),
            value: (p.key),
        });
        (p.name);
    }
    if (__VLS_ctx.createMetaLoading) {
        // @ts-ignore
        [createMetaLoading,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({});
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-gray-500 text-center py-8" },
        });
    }
    else if (__VLS_ctx.createMetaError) {
        // @ts-ignore
        [createMetaError,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({});
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "text-red-500 text-center py-8" },
        });
        (__VLS_ctx.createMetaError);
        // @ts-ignore
        [createMetaError,];
    }
    else if (__VLS_ctx.dynamicFields.length > 0) {
        // @ts-ignore
        [dynamicFields,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({});
        for (const [field] of __VLS_getVForSourceType((__VLS_ctx.dynamicFields.filter(field => field.required && field.key !== 'description' && field.key !== 'project')))) {
            // @ts-ignore
            [dynamicFields,];
            __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                key: (field.key),
                ...{ class: "mb-4" },
            });
            __VLS_asFunctionalElement(__VLS_elements.label, __VLS_elements.label)({
                ...{ class: "block text-sm font-medium text-gray-700 mb-1" },
            });
            (field.name);
            if (field.required) {
                __VLS_asFunctionalElement(__VLS_elements.span, __VLS_elements.span)({
                    ...{ class: "text-red-500" },
                });
            }
            if (field.component === 'select') {
                if (field.props?.multiple) {
                    __VLS_asFunctionalElement(__VLS_elements.select, __VLS_elements.select)({
                        ...{ onChange: (e => {
                                const target = e.target;
                                __VLS_ctx.dynamicForm[field.key] = target ? Array.from(target.selectedOptions).map((opt) => opt.value) : [];
                            }) },
                        multiple: true,
                        value: (__VLS_ctx.dynamicForm[field.key]),
                        ...{ class: (field.props?.class || 'w-full border border-gray-300 rounded px-3 py-2') },
                    });
                    // @ts-ignore
                    [dynamicForm, dynamicForm,];
                    for (const [opt] of __VLS_getVForSourceType(((field.props?.options || [])))) {
                        __VLS_asFunctionalElement(__VLS_elements.option, __VLS_elements.option)({
                            key: (opt.value),
                            value: (opt.value),
                        });
                        (opt.label);
                    }
                }
                else {
                    __VLS_asFunctionalElement(__VLS_elements.select, __VLS_elements.select)({
                        ...{ onChange: (e => __VLS_ctx.dynamicForm[field.key] = (e.target && e.target.value) || '') },
                        value: (__VLS_ctx.dynamicForm[field.key]),
                        ...{ class: (field.props?.class || 'w-full border border-gray-300 rounded px-3 py-2') },
                    });
                    // @ts-ignore
                    [dynamicForm, dynamicForm,];
                    for (const [opt] of __VLS_getVForSourceType(((field.props?.options || [])))) {
                        __VLS_asFunctionalElement(__VLS_elements.option, __VLS_elements.option)({
                            key: (opt.value),
                            value: (opt.value),
                        });
                        (opt.label);
                    }
                }
            }
            else {
                if (field.component === 'input') {
                    __VLS_asFunctionalElement(__VLS_elements.input)({
                        ...(field.props),
                        ...{ class: "w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-blue-400 transition text-gray-900 bg-white placeholder-gray-400" },
                    });
                    (__VLS_ctx.dynamicForm[field.key]);
                    // @ts-ignore
                    [dynamicForm,];
                }
                else {
                    const __VLS_5 = ((field.component));
                    // @ts-ignore
                    const __VLS_6 = __VLS_asFunctionalComponent(__VLS_5, new __VLS_5({
                        modelValue: (__VLS_ctx.dynamicForm[field.key]),
                        ...(field.props),
                        ...{ class: "w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-blue-400 transition text-gray-900 bg-white placeholder-gray-400" },
                    }));
                    const __VLS_7 = __VLS_6({
                        modelValue: (__VLS_ctx.dynamicForm[field.key]),
                        ...(field.props),
                        ...{ class: "w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-blue-400 transition text-gray-900 bg-white placeholder-gray-400" },
                    }, ...__VLS_functionalComponentArgsRest(__VLS_6));
                    // @ts-ignore
                    [dynamicForm,];
                }
            }
            if (field.description) {
                __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                    ...{ class: "text-xs text-gray-400 mt-1" },
                });
                (field.description);
            }
            if (field.error) {
                __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
                    ...{ class: "text-xs text-red-500 mt-1 font-medium" },
                });
                (field.error);
            }
        }
    }
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "flex gap-2 mt-4" },
    });
    __VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
        type: "submit",
        disabled: (__VLS_ctx.createLoading || !__VLS_ctx.createProjectKey || __VLS_ctx.createMetaLoading || __VLS_ctx.dynamicFields.length === 0),
        ...{ class: "px-4 py-1 bg-blue-500 text-white rounded hover:bg-blue-600" },
    });
    // @ts-ignore
    [createProjectKey, createMetaLoading, dynamicFields, createLoading,];
    (__VLS_ctx.createLoading ? '创建中...' : '创建');
    // @ts-ignore
    [createLoading,];
    __VLS_asFunctionalElement(__VLS_elements.button, __VLS_elements.button)({
        ...{ onClick: (...[$event]) => {
                if (!(__VLS_ctx.showCreateIssue))
                    return;
                __VLS_ctx.showCreateIssue = false;
                // @ts-ignore
                [showCreateIssue,];
            } },
        type: "button",
        ...{ class: "px-4 py-1 bg-gray-300 text-gray-700 rounded hover:bg-gray-400" },
    });
    if (__VLS_ctx.createResult) {
        // @ts-ignore
        [createResult,];
        __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
            ...{ class: "mt-3 text-sm text-red-500" },
        });
        __VLS_asFunctionalDirective(__VLS_directives.vHtml)(null, { ...__VLS_directiveBindingRestFields, value: (__VLS_ctx.createResult) }, null, null);
        // @ts-ignore
        [createResult, vHtml,];
    }
}
__VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
    ...{ class: "border border-gray-200 rounded-lg overflow-hidden" },
});
if (__VLS_ctx.selectedPreviewFormat === 'simple') {
    // @ts-ignore
    [selectedPreviewFormat,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "p-4 bg-gray-50 max-h-96 overflow-y-auto" },
    });
    __VLS_asFunctionalElement(__VLS_elements.pre, __VLS_elements.pre)({
        ...{ class: "whitespace-pre-wrap text-sm text-gray-800" },
    });
    (__VLS_ctx.generateSimpleReleaseNotes());
    // @ts-ignore
    [generateSimpleReleaseNotes,];
}
else if (__VLS_ctx.selectedPreviewFormat === 'markdown') {
    // @ts-ignore
    [selectedPreviewFormat,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "p-4 bg-gray-50 max-h-96 overflow-y-auto" },
    });
    __VLS_asFunctionalElement(__VLS_elements.pre, __VLS_elements.pre)({
        ...{ class: "whitespace-pre-wrap text-sm text-gray-800 font-mono" },
    });
    (__VLS_ctx.generateMarkdownReleaseNotes());
    // @ts-ignore
    [generateMarkdownReleaseNotes,];
}
else if (__VLS_ctx.selectedPreviewFormat === 'html') {
    // @ts-ignore
    [selectedPreviewFormat,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "p-4 bg-white max-h-96 overflow-y-auto" },
    });
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({});
    __VLS_asFunctionalDirective(__VLS_directives.vHtml)(null, { ...__VLS_directiveBindingRestFields, value: (__VLS_ctx.generateHTMLReleaseNotes()) }, null, null);
    // @ts-ignore
    [vHtml, generateHTMLReleaseNotes,];
}
else if (__VLS_ctx.selectedPreviewFormat === 'json') {
    // @ts-ignore
    [selectedPreviewFormat,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "p-4 bg-gray-900 text-green-400 max-h-96 overflow-y-auto" },
    });
    __VLS_asFunctionalElement(__VLS_elements.pre, __VLS_elements.pre)({
        ...{ class: "text-sm font-mono" },
    });
    (JSON.stringify(__VLS_ctx.generateReleaseNotesData(), null, 2));
    // @ts-ignore
    [generateReleaseNotesData,];
}
else if (__VLS_ctx.selectedPreviewFormat === 'jira') {
    // @ts-ignore
    [selectedPreviewFormat,];
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ class: "p-0 bg-white max-h-96 overflow-y-auto" },
    });
    __VLS_asFunctionalElement(__VLS_elements.div, __VLS_elements.div)({
        ...{ style: {} },
    });
    __VLS_asFunctionalDirective(__VLS_directives.vHtml)(null, { ...__VLS_directiveBindingRestFields, value: (__VLS_ctx.renderJiraADFAsHTML()) }, null, null);
    // @ts-ignore
    [vHtml, renderJiraADFAsHTML,];
}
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
/** @type {__VLS_StyleScopedClasses['text-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
/** @type {__VLS_StyleScopedClasses['p-6']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-4']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['flex-wrap']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['px-3']} */ ;
/** @type {__VLS_StyleScopedClasses['py-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-md']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-colors']} */ ;
/** @type {__VLS_StyleScopedClasses['ml-auto']} */ ;
/** @type {__VLS_StyleScopedClasses['px-4']} */ ;
/** @type {__VLS_StyleScopedClasses['py-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-green-500']} */ ;
/** @type {__VLS_StyleScopedClasses['text-white']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-md']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:bg-green-600']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-colors']} */ ;
/** @type {__VLS_StyleScopedClasses['ml-2']} */ ;
/** @type {__VLS_StyleScopedClasses['px-4']} */ ;
/** @type {__VLS_StyleScopedClasses['py-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-yellow-500']} */ ;
/** @type {__VLS_StyleScopedClasses['text-white']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-md']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:bg-yellow-600']} */ ;
/** @type {__VLS_StyleScopedClasses['transition-colors']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-1']} */ ;
/** @type {__VLS_StyleScopedClasses['inline-block']} */ ;
/** @type {__VLS_StyleScopedClasses['fixed']} */ ;
/** @type {__VLS_StyleScopedClasses['inset-0']} */ ;
/** @type {__VLS_StyleScopedClasses['z-50']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['items-center']} */ ;
/** @type {__VLS_StyleScopedClasses['justify-center']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-black']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-opacity-30']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-white']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['shadow-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['p-6']} */ ;
/** @type {__VLS_StyleScopedClasses['w-full']} */ ;
/** @type {__VLS_StyleScopedClasses['max-w-md']} */ ;
/** @type {__VLS_StyleScopedClasses['text-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-4']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-3']} */ ;
/** @type {__VLS_StyleScopedClasses['block']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-red-500']} */ ;
/** @type {__VLS_StyleScopedClasses['w-full']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded']} */ ;
/** @type {__VLS_StyleScopedClasses['px-2']} */ ;
/** @type {__VLS_StyleScopedClasses['py-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-500']} */ ;
/** @type {__VLS_StyleScopedClasses['text-center']} */ ;
/** @type {__VLS_StyleScopedClasses['py-8']} */ ;
/** @type {__VLS_StyleScopedClasses['text-red-500']} */ ;
/** @type {__VLS_StyleScopedClasses['text-center']} */ ;
/** @type {__VLS_StyleScopedClasses['py-8']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-4']} */ ;
/** @type {__VLS_StyleScopedClasses['block']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-700']} */ ;
/** @type {__VLS_StyleScopedClasses['mb-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-red-500']} */ ;
/** @type {__VLS_StyleScopedClasses['w-full']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-300']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded']} */ ;
/** @type {__VLS_StyleScopedClasses['px-3']} */ ;
/** @type {__VLS_StyleScopedClasses['py-2']} */ ;
/** @type {__VLS_StyleScopedClasses['focus:outline-none']} */ ;
/** @type {__VLS_StyleScopedClasses['focus:ring-2']} */ ;
/** @type {__VLS_StyleScopedClasses['focus:ring-blue-400']} */ ;
/** @type {__VLS_StyleScopedClasses['focus:border-blue-400']} */ ;
/** @type {__VLS_StyleScopedClasses['transition']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-white']} */ ;
/** @type {__VLS_StyleScopedClasses['placeholder-gray-400']} */ ;
/** @type {__VLS_StyleScopedClasses['w-full']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-300']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded']} */ ;
/** @type {__VLS_StyleScopedClasses['px-3']} */ ;
/** @type {__VLS_StyleScopedClasses['py-2']} */ ;
/** @type {__VLS_StyleScopedClasses['focus:outline-none']} */ ;
/** @type {__VLS_StyleScopedClasses['focus:ring-2']} */ ;
/** @type {__VLS_StyleScopedClasses['focus:ring-blue-400']} */ ;
/** @type {__VLS_StyleScopedClasses['focus:border-blue-400']} */ ;
/** @type {__VLS_StyleScopedClasses['transition']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-white']} */ ;
/** @type {__VLS_StyleScopedClasses['placeholder-gray-400']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-400']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-1']} */ ;
/** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
/** @type {__VLS_StyleScopedClasses['text-red-500']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-1']} */ ;
/** @type {__VLS_StyleScopedClasses['font-medium']} */ ;
/** @type {__VLS_StyleScopedClasses['flex']} */ ;
/** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-4']} */ ;
/** @type {__VLS_StyleScopedClasses['px-4']} */ ;
/** @type {__VLS_StyleScopedClasses['py-1']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-blue-500']} */ ;
/** @type {__VLS_StyleScopedClasses['text-white']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:bg-blue-600']} */ ;
/** @type {__VLS_StyleScopedClasses['px-4']} */ ;
/** @type {__VLS_StyleScopedClasses['py-1']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-gray-300']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-700']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded']} */ ;
/** @type {__VLS_StyleScopedClasses['hover:bg-gray-400']} */ ;
/** @type {__VLS_StyleScopedClasses['mt-3']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-red-500']} */ ;
/** @type {__VLS_StyleScopedClasses['border']} */ ;
/** @type {__VLS_StyleScopedClasses['border-gray-200']} */ ;
/** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
/** @type {__VLS_StyleScopedClasses['overflow-hidden']} */ ;
/** @type {__VLS_StyleScopedClasses['p-4']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-gray-50']} */ ;
/** @type {__VLS_StyleScopedClasses['max-h-96']} */ ;
/** @type {__VLS_StyleScopedClasses['overflow-y-auto']} */ ;
/** @type {__VLS_StyleScopedClasses['whitespace-pre-wrap']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-800']} */ ;
/** @type {__VLS_StyleScopedClasses['p-4']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-gray-50']} */ ;
/** @type {__VLS_StyleScopedClasses['max-h-96']} */ ;
/** @type {__VLS_StyleScopedClasses['overflow-y-auto']} */ ;
/** @type {__VLS_StyleScopedClasses['whitespace-pre-wrap']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['text-gray-800']} */ ;
/** @type {__VLS_StyleScopedClasses['font-mono']} */ ;
/** @type {__VLS_StyleScopedClasses['p-4']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-white']} */ ;
/** @type {__VLS_StyleScopedClasses['max-h-96']} */ ;
/** @type {__VLS_StyleScopedClasses['overflow-y-auto']} */ ;
/** @type {__VLS_StyleScopedClasses['p-4']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-gray-900']} */ ;
/** @type {__VLS_StyleScopedClasses['text-green-400']} */ ;
/** @type {__VLS_StyleScopedClasses['max-h-96']} */ ;
/** @type {__VLS_StyleScopedClasses['overflow-y-auto']} */ ;
/** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
/** @type {__VLS_StyleScopedClasses['font-mono']} */ ;
/** @type {__VLS_StyleScopedClasses['p-0']} */ ;
/** @type {__VLS_StyleScopedClasses['bg-white']} */ ;
/** @type {__VLS_StyleScopedClasses['max-h-96']} */ ;
/** @type {__VLS_StyleScopedClasses['overflow-y-auto']} */ ;
var __VLS_dollars;
const __VLS_self = (await import('vue')).defineComponent({
    setup: () => ({
        openJiraCreateIssue: openJiraCreateIssue,
        createMetaLoading: createMetaLoading,
        createMetaError: createMetaError,
        dynamicFields: dynamicFields,
        dynamicForm: dynamicForm,
        showCreateIssue: showCreateIssue,
        createLoading: createLoading,
        createResult: createResult,
        createProjectKey: createProjectKey,
        projectOptions: projectOptions,
        onProjectKeyChange: onProjectKeyChange,
        handleCreateIssue: handleCreateIssue,
        previewFormats: previewFormats,
        selectedPreviewFormat: selectedPreviewFormat,
        copySuccess: copySuccess,
        generateSimpleReleaseNotes: generateSimpleReleaseNotes,
        generateMarkdownReleaseNotes: generateMarkdownReleaseNotes,
        generateHTMLReleaseNotes: generateHTMLReleaseNotes,
        generateReleaseNotesData: generateReleaseNotesData,
        renderJiraADFAsHTML: renderJiraADFAsHTML,
        copyReleaseNotes: copyReleaseNotes,
        copyJiraRichText: copyJiraRichText,
    }),
    __typeProps: {},
    props: {},
});
export default (await import('vue')).defineComponent({
    __typeProps: {},
    props: {},
});
; /* PartiallyEnd: #4569/main.vue */
//# sourceMappingURL=ReleaseNotePreview.vue.js.map