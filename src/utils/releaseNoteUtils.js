// 发布说明相关工具函数
// 日期范围格式化
export function formatDateRange(days) {
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(endDate.getDate() - days);
    return `${startDate.toLocaleDateString('zh-CN')} - ${endDate.toLocaleDateString('zh-CN')}`;
}
// 日期格式化
export function formatDate(date) {
    return date.toLocaleString('zh-CN');
}
// repo 名称转服务名
export function repoToServiceName(repo) {
    if (/quote/i.test(repo))
        return 'Quote Service';
    if (/drug/i.test(repo))
        return 'Drug Cost Calculation Service';
    if (/ranking/i.test(repo))
        return 'Ranking Service';
    return repo.split('/').pop() || repo;
}
// 工单分组
export function groupIssues(issues = []) {
    return {
        cms: issues.filter(issue => /cms|drug|quote/i.test(issue.summary)),
        ifp: issues.filter(issue => /ifp|subsidy/i.test(issue.summary)),
        log: issues.filter(issue => /log|redaction/i.test(issue.summary)),
    };
}
//# sourceMappingURL=releaseNoteUtils.js.map