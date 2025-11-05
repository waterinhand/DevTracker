import { ref } from 'vue';
const PRESET_STORAGE_KEY = 'devtracker-preset-repositories';
const PRESET_EXPIRE_DAYS = 30;
const selectedRepos = ref([]);
const presetRepos = ref([]);
const isLoading = ref(false);
const lastError = ref(null);
// 保存到 preset 仓库（带过期时间）
const saveToPresetRepositories = async (repo) => {
    try {
        let presetData = { repos: [], timestamp: Date.now() };
        const raw = localStorage.getItem(PRESET_STORAGE_KEY);
        if (raw) {
            try {
                const parsed = JSON.parse(raw);
                const now = Date.now();
                if (parsed.timestamp && now - parsed.timestamp < PRESET_EXPIRE_DAYS * 24 * 60 * 60 * 1000) {
                    presetData = parsed;
                }
            }
            catch { }
        }
        if (!presetData.repos.includes(repo)) {
            presetData.repos.push(repo);
        }
        presetData.timestamp = Date.now();
        localStorage.setItem(PRESET_STORAGE_KEY, JSON.stringify(presetData));
        presetRepos.value = [...presetData.repos];
    }
    catch (e) {
        // 忽略 preset 错误
    }
};
// 读取 preset 仓库（自动过滤过期）
const loadPresetRepositories = () => {
    try {
        const raw = localStorage.getItem(PRESET_STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            const now = Date.now();
            if (parsed.timestamp && now - parsed.timestamp < PRESET_EXPIRE_DAYS * 24 * 60 * 60 * 1000) {
                presetRepos.value = Array.isArray(parsed.repos) ? parsed.repos : [];
                return;
            }
        }
    }
    catch { }
    presetRepos.value = [];
};
// 保存仓库到存储
const saveRepositoriesToStorage = async () => {
    try {
        lastError.value = null;
        const dataToSave = {
            repositories: [...selectedRepos.value],
        };
        if (chrome?.storage?.local) {
            await chrome.storage.local.set(dataToSave);
            const verification = await chrome.storage.local.get(['repositories']);
            if (verification.repositories && !Array.isArray(verification.repositories) && typeof verification.repositories === 'object') {
                await chrome.storage.local.set({ repositories: [...selectedRepos.value] });
            }
        }
        else {
            localStorage.setItem('devtracker-repositories', JSON.stringify(dataToSave.repositories));
        }
        return true;
    }
    catch (error) {
        const errorMessage = error instanceof Error ? error.message : '未知错误';
        lastError.value = `保存仓库列表失败: ${errorMessage}`;
        return false;
    }
};
// 从存储加载仓库
const loadRepositoriesFromStorage = async () => {
    try {
        isLoading.value = true;
        lastError.value = null;
        let result = {};
        if (chrome?.storage?.local) {
            result = await chrome.storage.local.get(['repositories']);
        }
        else {
            const repositories = localStorage.getItem('devtracker-repositories');
            result = {
                repositories: repositories ? JSON.parse(repositories) : undefined,
            };
        }
        if (result.repositories) {
            if (Array.isArray(result.repositories)) {
                selectedRepos.value = [...result.repositories];
            }
            else if (typeof result.repositories === 'object') {
                selectedRepos.value = Object.values(result.repositories).filter(repo => typeof repo === 'string');
            }
            else {
                selectedRepos.value = [];
            }
        }
        else {
            selectedRepos.value = [];
        }
        return true;
    }
    catch (error) {
        lastError.value = `加载仓库列表失败: ${error?.message ?? '未知错误'}`;
        selectedRepos.value = [];
        return false;
    }
    finally {
        isLoading.value = false;
    }
};
// 添加仓库
const addRepository = async (repoUrl) => {
    try {
        let formattedUrl = repoUrl.trim();
        if (formattedUrl.includes('github.com/')) {
            const match = formattedUrl.match(/github\.com\/([^\/]+)\/([^\/]+)(?:\/|\.git|$)/);
            if (match) {
                formattedUrl = `${match[1]}/${match[2].replace(/\.git$/, '')}`;
            }
            else {
                return { success: false, code: 'repo.invalidGithubUrl' };
            }
        }
        else if (formattedUrl.includes('/')) {
            const parts = formattedUrl.split('/');
            if (parts.length !== 2 || !parts[0] || !parts[1]) {
                return { success: false, code: 'repo.useOwnerRepoFormat' };
            }
            formattedUrl = `${parts[0]}/${parts[1]}`;
        }
        else {
            return { success: false, code: 'repo.useOwnerRepoFormat' };
        }
        if (selectedRepos.value.includes(formattedUrl)) {
            return { success: false, code: 'repo.alreadyExists' };
        }
        selectedRepos.value.push(formattedUrl);
        const saveSuccess = await saveRepositoriesToStorage();
        if (saveSuccess) {
            await saveToPresetRepositories(formattedUrl);
            return { success: true, code: 'repo.addSuccess', params: { repo: formattedUrl } };
        }
        else {
            selectedRepos.value.pop();
            return { success: false, code: 'repo.saveToChromeFailed' };
        }
    }
    catch (error) {
        const errorMessage = error instanceof Error ? error.message : '未知错误';
        lastError.value = `添加仓库失败: ${errorMessage}`;
        return { success: false, code: 'repo.addFailed', params: { error: errorMessage } };
    }
};
// 切换仓库选中状态
const toggleRepository = async (repo) => {
    try {
        lastError.value = null;
        const idx = selectedRepos.value.indexOf(repo);
        if (idx > -1) {
            selectedRepos.value.splice(idx, 1);
        }
        else {
            selectedRepos.value.push(repo);
        }
        return await saveRepositoriesToStorage();
    }
    catch (error) {
        lastError.value = `切换仓库失败: ${error instanceof Error ? error.message : '未知错误'}`;
        return false;
    }
};
// 移除选中的仓库
const removeRepository = async (repo) => {
    try {
        lastError.value = null;
        const idx = selectedRepos.value.indexOf(repo);
        if (idx > -1) {
            selectedRepos.value.splice(idx, 1);
            return await saveRepositoriesToStorage();
        }
        return true;
    }
    catch (error) {
        lastError.value = `移除仓库失败: ${error instanceof Error ? error.message : '未知错误'}`;
        return false;
    }
};
// 初始化时加载 preset
loadPresetRepositories();
export function useRepositoryStorage() {
    return {
        selectedRepos,
        isLoading,
        lastError,
        saveRepositoriesToStorage,
        loadRepositoriesFromStorage,
        addRepository,
        toggleRepository,
        removeRepository,
        presetRepos,
        loadPresetRepositories,
    };
}
//# sourceMappingURL=useRepositoryStorage.js.map