import { ref } from 'vue';
export function useMatching() {
    const isMatching = ref(false);
    const matchingProgress = ref(0);
    const performanceStats = ref();
    // 智能匹配逻辑
    const performSmartMatching = async (commits, searchJiraIssues) => {
        // ...
        isMatching.value = true;
        matchingProgress.value = 0;
        const startTime = Date.now();
        try {
            // 第一步：从commit消息中提取issue编号 (支持多种格式)
            const issuePatterns = [
                /([A-Z]+-\d+)/g, // 标准格式: ABC-123
                /([A-Z]+_\d+)/g, // 下划线格式: ABC_123
                /([A-Z]+\s+\d+)/g, // 空格格式: ABC 123
                /(#\d+)/g // GitHub issue格式: #123
            ];
            const issueCommitMap = new Map();
            // ...
            commits.forEach(commit => {
                let foundKeys = [];
                // 尝试所有模式
                for (const pattern of issuePatterns) {
                    const matches = commit.message.match(pattern);
                    if (matches) {
                        foundKeys.push(...matches);
                    }
                }
                if (foundKeys.length > 0) {
                    // ...
                    foundKeys.forEach(issueKey => {
                        // 标准化键名
                        const normalizedKey = issueKey.replace(/[_\s#]/g, '-');
                        if (!issueCommitMap.has(normalizedKey)) {
                            issueCommitMap.set(normalizedKey, []);
                        }
                        issueCommitMap.get(normalizedKey).push(commit);
                    });
                }
                else {
                    (`在commit "${commit.message}" 中未找到issues`);
                }
            });
            matchingProgress.value = 25;
            // 获取所有唯一的issue keys
            const uniqueIssueKeys = Array.from(issueCommitMap.keys());
            const duplicateIssues = uniqueIssueKeys.length;
            const totalCommitReferences = Array.from(issueCommitMap.values()).reduce((sum, commits) => sum + commits.length, 0);
            const savedRequests = totalCommitReferences - uniqueIssueKeys.length;
            // 批量搜索Jira issues
            const jiraIssues = await searchJiraIssues(uniqueIssueKeys);
            const jiraIssueMap = new Map(jiraIssues.map(issue => [issue.key, issue]));
            matchingProgress.value = 50;
            // 第二步：精确匹配
            const matchedCommits = new Set();
            const enhancedCommits = commits.map(commit => {
                const relatedIssues = [];
                // 查找这个commit关联的所有issues
                for (const [issueKey, commitList] of issueCommitMap.entries()) {
                    if (commitList.includes(commit)) {
                        const jiraIssue = jiraIssueMap.get(issueKey);
                        if (jiraIssue) {
                            relatedIssues.push({
                                key: jiraIssue.key,
                                summary: jiraIssue.summary,
                                status: jiraIssue.status,
                                matchType: 'exact',
                                confidence: 1.0
                            });
                            matchedCommits.add(commit.sha);
                        }
                    }
                }
                return {
                    ...commit,
                    relatedIssues: relatedIssues.length > 0 ? relatedIssues : undefined
                };
            });
            matchingProgress.value = 75;
            // 第三步：模糊匹配（为未匹配的commits）
            const unmatchedCommits = enhancedCommits.filter(commit => !matchedCommits.has(commit.sha));
            for (const commit of unmatchedCommits) {
                const fuzzyMatches = findFuzzyMatches(commit, jiraIssues);
                if (fuzzyMatches.length > 0) {
                    commit.relatedIssues = fuzzyMatches;
                }
            }
            matchingProgress.value = 100;
            // 计算性能统计
            const endTime = Date.now();
            const totalProcessingTime = endTime - startTime;
            const improvementPercentage = savedRequests > 0 ? Math.round((savedRequests / totalCommitReferences) * 100) : 0;
            performanceStats.value = {
                duplicateIssues,
                savedRequests,
                improvementPercentage,
                totalProcessingTime
            };
            return {
                enhancedCommits,
                allJiraIssues: jiraIssues
            };
        }
        finally {
            isMatching.value = false;
        }
    };
    // 模糊匹配逻辑
    const findFuzzyMatches = (commit, jiraIssues) => {
        const matches = [];
        const commitMessage = commit.message.toLowerCase();
        for (const issue of jiraIssues) {
            const score = calculateSimilarity(commitMessage, issue.summary.toLowerCase());
            if (score > 0.3) { // 阈值可以调整
                matches.push({
                    key: issue.key,
                    summary: issue.summary,
                    status: issue.status,
                    matchType: 'fuzzy',
                    confidence: score
                });
            }
        }
        // 按相似度排序，只返回最相关的匹配
        return matches
            .sort((a, b) => b.confidence - a.confidence)
            .slice(0, 3); // 最多返回3个模糊匹配
    };
    // 计算文本相似度
    const calculateSimilarity = (text1, text2) => {
        // 简单的关键词匹配算法
        const words1 = text1.split(/\s+/).filter(word => word.length > 2);
        const words2 = text2.split(/\s+/).filter(word => word.length > 2);
        if (words1.length === 0 || words2.length === 0)
            return 0;
        let matches = 0;
        for (const word1 of words1) {
            for (const word2 of words2) {
                if (word1.includes(word2) || word2.includes(word1)) {
                    matches++;
                    break;
                }
            }
        }
        return matches / Math.max(words1.length, words2.length);
    };
    // 匹配统计
    const getMatchingStats = (commits) => {
        const exactMatches = commits.filter(commit => commit.relatedIssues?.some(issue => issue.matchType === 'exact')).length;
        const fuzzyMatches = commits.filter(commit => commit.relatedIssues?.some(issue => issue.matchType === 'fuzzy')).length;
        const unmatchedCommits = commits.filter(commit => !commit.relatedIssues || commit.relatedIssues.length === 0).length;
        const totalMatched = exactMatches + fuzzyMatches;
        const matchRate = commits.length > 0 ? (totalMatched / commits.length) * 100 : 0;
        return {
            total: commits.length,
            exactMatches,
            fuzzyMatches,
            unmatchedCommits,
            totalMatched,
            matchRate: Math.round(matchRate)
        };
    };
    // 按issue分组commits
    const groupCommitsByIssue = (commits) => {
        const groups = new Map();
        commits.forEach(commit => {
            if (commit.relatedIssues && commit.relatedIssues.length > 0) {
                commit.relatedIssues.forEach(issue => {
                    if (!groups.has(issue.key)) {
                        groups.set(issue.key, []);
                    }
                    groups.get(issue.key).push(commit);
                });
            }
            else {
                const key = '__unmatched__';
                if (!groups.has(key)) {
                    groups.set(key, []);
                }
                groups.get(key).push(commit);
            }
        });
        return groups;
    };
    return {
        isMatching,
        matchingProgress,
        performanceStats,
        performSmartMatching,
        getMatchingStats,
        groupCommitsByIssue
    };
}
//# sourceMappingURL=useMatching.js.map