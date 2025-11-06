import { ref, computed } from 'vue';
export function useGitHub() {
    const commits = ref([]);
    const isTestingGitHub = ref(false);
    const githubTestResult = ref(null);
    const githubConfig = ref({
        token: '',
        owner: '',
        repo: ''
    });
    // 从存储加载配置
    const loadGitHubConfig = async () => {
        try {
            const result = await chrome.storage.local.get(['githubUrl', 'githubToken', 'githubOwner', 'githubRepo', 'repositories']);
            let owner = result.githubOwner || '';
            let repo = result.githubRepo || '';
            // 优先使用当前选择的第一个仓库
            if (result.repositories && result.repositories.length > 0) {
                const currentRepo = result.repositories[0];
                if (currentRepo.includes('/')) {
                    const [repoOwner, repoName] = currentRepo.split('/');
                    owner = repoOwner;
                    repo = repoName;
                }
            }
            // 如果还没有owner/repo，尝试从URL解析（但通常URL只是 https://github.com）
            // 这种情况下我们不需要owner/repo，测试时会使用用户API
            if (result.githubUrl && (!owner || !repo)) {
                // ...
                // 只有当URL包含具体仓库路径时才解析
                const urlMatch = result.githubUrl.match(/github\.com\/([^\/]+)\/([^\/]+)(?:\/|$)/);
                if (urlMatch && urlMatch[1] !== '' && urlMatch[2] !== '') {
                    owner = urlMatch[1];
                    repo = urlMatch[2].replace(/\.git$/, '');
                    // ...
                }
                else {
                    // ...
                }
            }
            // ...
            // ...
            githubConfig.value = {
                token: result.githubToken || '',
                owner: owner,
                repo: repo
            };
        }
        catch (error) {
            console.error('加载GitHub配置失败:', error);
        }
    };
    // 保存配置
    const saveGitHubConfig = async () => {
        try {
            await chrome.storage.local.set({
                githubToken: githubConfig.value.token,
                githubOwner: githubConfig.value.owner,
                githubRepo: githubConfig.value.repo
            });
        }
        catch (error) {
            console.error('保存GitHub配置失败:', error);
        }
    };
    // 测试GitHub连接
    const testGitHubConnection = async () => {
        isTestingGitHub.value = true;
        try {
            // 重新加载配置以确保获取最新的配置信息
            await loadGitHubConfig();
            const config = githubConfig.value;
            if (!config.token) {
                const result = { success: false, message: '请先配置GitHub Token' };
                githubTestResult.value = result;
                return result;
            }
            // 如果有具体的仓库信息，测试仓库访问
            if (config.owner && config.repo) {
                const response = await fetch(`https://api.github.com/repos/${config.owner}/${config.repo}`, {
                    method: 'GET',
                    headers: {
                        'Authorization': `token ${config.token}`,
                        'Accept': 'application/vnd.github.v3+json'
                    }
                });
                if (response.ok) {
                    const result = { success: true, message: `GitHub连接成功 (${config.owner}/${config.repo})` };
                    githubTestResult.value = result;
                    return result;
                }
                else if (response.status === 404) {
                    const result = { success: false, message: '仓库不存在或无权限访问' };
                    githubTestResult.value = result;
                    return result;
                }
                else {
                    const result = { success: false, message: `连接失败: ${response.status} ${response.statusText}` };
                    githubTestResult.value = result;
                    return result;
                }
            }
            else {
                // 如果没有具体仓库信息，测试用户API
                const response = await fetch('https://api.github.com/user', {
                    method: 'GET',
                    headers: {
                        'Authorization': `token ${config.token}`,
                        'Accept': 'application/vnd.github.v3+json'
                    }
                });
                if (response.ok) {
                    const user = await response.json();
                    const result = { success: true, message: `GitHub连接成功 (用户: ${user.login})` };
                    githubTestResult.value = result;
                    return result;
                }
                else {
                    const result = { success: false, message: `连接失败: ${response.status} ${response.statusText}` };
                    githubTestResult.value = result;
                    return result;
                }
            }
        }
        catch (error) {
            const result = { success: false, message: `连接错误: ${error instanceof Error ? error.message : '未知错误'}` };
            githubTestResult.value = result;
            return result;
        }
        finally {
            isTestingGitHub.value = false;
        }
    };
    // 获取仓库默认分支
    const getDefaultBranch = async (owner, repo) => {
        try {
            const config = githubConfig.value;
            const targetOwner = owner || config.owner;
            const targetRepo = repo || config.repo;
            if (!config.token || !targetOwner || !targetRepo) {
                return 'main'; // 默认返回 main
            }
            const response = await fetch(`https://api.github.com/repos/${targetOwner}/${targetRepo}`, {
                method: 'GET',
                headers: {
                    'Authorization': `token ${config.token}`,
                    'Accept': 'application/vnd.github.v3+json'
                }
            });
            if (!response.ok) {
                console.warn(`获取仓库信息失败: ${response.status}`);
                return 'main';
            }
            const repoData = await response.json();
            return repoData.default_branch || 'main';
        }
        catch (error) {
            console.error('获取默认分支失败:', error);
            return 'main';
        }
    };
    // 获取提交记录
    const fetchCommits = async (since, until, owner, repo) => {
        try {
            const config = githubConfig.value;
            const targetOwner = owner || config.owner;
            const targetRepo = repo || config.repo;
            if (!config.token || !targetOwner || !targetRepo) {
                return [];
            }
            // 获取默认分支名称
            const defaultBranch = await getDefaultBranch(targetOwner, targetRepo);
            let url = `https://api.github.com/repos/${targetOwner}/${targetRepo}/commits?per_page=100`;
            if (since) {
                url += `&since=${since.toISOString()}`;
            }
            if (until) {
                url += `&until=${until.toISOString()}`;
            }
            const response = await fetch(url, {
                method: 'GET',
                headers: {
                    'Authorization': `token ${config.token}`,
                    'Accept': 'application/vnd.github.v3+json'
                }
            });
            if (!response.ok) {
                throw new Error(`获取提交失败: ${response.status} ${response.statusText}`);
            }
            const data = await response.json();
            const fetchedCommits = data.map((commit) => ({
                sha: commit.sha,
                message: commit.commit.message,
                author: {
                    name: commit.commit.author.name,
                    email: commit.commit.author.email,
                    date: commit.commit.author.date
                },
                url: commit.html_url,
                branch: defaultBranch // 添加默认分支信息
            }));
            // 不要覆盖全局的 commits.value，让调用方处理合并
            // commits.value = fetchedCommits
            return fetchedCommits;
        }
        catch (error) {
            console.error('获取GitHub提交失败:', error);
            return [];
        }
    };
    // 获取特定时间段的提交
    const getCommitsBetweenTags = async (fromTag, toTag) => {
        try {
            const config = githubConfig.value;
            if (!config.token || !config.owner || !config.repo) {
                return [];
            }
            // 获取默认分支名称
            const defaultBranch = await getDefaultBranch();
            const response = await fetch(`https://api.github.com/repos/${config.owner}/${config.repo}/compare/${fromTag}...${toTag}`, {
                method: 'GET',
                headers: {
                    'Authorization': `token ${config.token}`,
                    'Accept': 'application/vnd.github.v3+json'
                }
            });
            if (!response.ok) {
                throw new Error(`比较标签失败: ${response.status} ${response.statusText}`);
            }
            const data = await response.json();
            const fetchedCommits = data.commits.map((commit) => ({
                sha: commit.sha,
                message: commit.commit.message,
                author: {
                    name: commit.commit.author.name,
                    email: commit.commit.author.email,
                    date: commit.commit.author.date
                },
                url: commit.html_url,
                branch: defaultBranch // 添加默认分支信息
            }));
            // 不要覆盖全局的 commits.value，让调用方处理合并
            // commits.value = fetchedCommits
            return fetchedCommits;
        }
        catch (error) {
            console.error('获取标签间提交失败:', error);
            return [];
        }
    };
    // 获取仓库标签
    const getRepositoryTags = async () => {
        try {
            const config = githubConfig.value;
            if (!config.token || !config.owner || !config.repo) {
                return [];
            }
            const response = await fetch(`https://api.github.com/repos/${config.owner}/${config.repo}/tags?per_page=50`, {
                method: 'GET',
                headers: {
                    'Authorization': `token ${config.token}`,
                    'Accept': 'application/vnd.github.v3+json'
                }
            });
            if (!response.ok) {
                throw new Error(`获取标签失败: ${response.status} ${response.statusText}`);
            }
            return await response.json();
        }
        catch (error) {
            console.error('获取仓库标签失败:', error);
            return [];
        }
    };
    // 配置是否完整
    const isConfigComplete = computed(() => {
        const config = githubConfig.value;
        return !!(config.token && config.owner && config.repo);
    });
    // 提交统计
    const commitStats = computed(() => {
        return {
            total: commits.value.length,
            authors: [...new Set(commits.value.map(c => c.author.name))].length,
            dateRange: commits.value.length > 0 ? {
                from: new Date(Math.min(...commits.value.map(c => new Date(c.author.date).getTime()))),
                to: new Date(Math.max(...commits.value.map(c => new Date(c.author.date).getTime())))
            } : null
        };
    });
    return {
        commits,
        isTestingGitHub,
        githubTestResult,
        githubConfig,
        isConfigComplete,
        commitStats,
        loadGitHubConfig,
        saveGitHubConfig,
        testGitHubConnection,
        fetchCommits,
        getCommitsBetweenTags,
        getRepositoryTags,
        getDefaultBranch
    };
}
//# sourceMappingURL=useGitHub.js.map