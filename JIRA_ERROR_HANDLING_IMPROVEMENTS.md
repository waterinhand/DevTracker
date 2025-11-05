# Jira Error Handling Improvements

## 问题背景 (Problem Background)

之前的实现存在一个关键问题：当 Jira API 访问失败时（例如由于 SSO/Okta 登录要求、会话过期或认证问题），错误信息只会被记录到控制台，但永远不会传递给用户界面。这导致用户看不到 Jira 工单，但不知道是因为：

- 没有找到工单（预期行为）
- Token 无效
- 需要 SSO/Okta 登录
- 网络错误
- 权限问题

Previously, when Jira API access failed (e.g., due to SSO/Okta login requirements, expired sessions, or authentication issues), error messages were only logged to the console but never propagated to the UI. This left users confused about why they couldn't see Jira issues.

## 解决方案 (Solution)

### 1. 增强错误传播 (Enhanced Error Propagation)

**文件: `src/composables/useJira.ts`**

- 移除了 `searchJiraIssues` 函数中的 `try-catch` 块，改为让错误自然向上传播
- 根据 HTTP 状态码分类错误类型：
  - `401` → `auth` (认证失败，Token 问题)
  - `403` → `permission` (权限被拒，可能需要 SSO/Okta 登录)
  - `404` → `not_found` (API 端点不存在)
  - `5xx` → `server` (服务器错误)
  - 其他 → `api` (通用 API 错误)
- 为每种错误类型提供用户友好的中文错误消息
- 在错误对象上附加 `type`、`status` 和 `statusText` 属性，以便上层代码可以做出更智能的决策

### 2. UI 层错误处理 (UI Layer Error Handling)

**文件: `src/report/Report-new.vue`**

在 `generateProgress` 函数中：
- 添加了专门的 `try-catch` 块来捕获 Jira 匹配错误
- 根据错误类型显示相应的 i18n 错误消息
- 即使 Jira 失败，仍然显示 commit 数据（只是没有关联的 Jira 工单）
- 将错误信息添加到 `errorLogs` 数组，以便用户可以查看详细错误

### 3. 国际化支持 (i18n Support)

**文件: `src/i18n/zh.json` 和 `src/i18n/en.json`**

添加了以下新的 i18n 键：

- `matching`: "匹配" / "Matching"
- `jiraAuthError`: Token 认证失败的友好提示
- `jiraPermissionError`: **关键** - 明确告知用户这可能是 SSO/Okta 登录问题，而不是 Token 问题
- `jiraNotFoundError`: API 端点不存在的提示
- `jiraServerError`: 服务器错误的提示
- `jiraUnknownError`: 通用错误提示

## 关键改进：SSO/Okta 错误提示 (Key Improvement: SSO/Okta Error Message)

### 中文提示

```
⚠️ Jira 访问被拒绝：您可能没有访问权限，或者需要先通过浏览器登录 Jira（如果您的组织使用 SSO/Okta 等单点登录系统）。
这不是 Token 的问题，而是需要先完成网页登录验证。请在浏览器中访问您的 Jira 网站完成登录后重试。
```

### English Message

```
⚠️ Jira access denied: You may not have access permissions, or you need to log in to Jira through your browser first 
(if your organization uses SSO/Okta or other single sign-on systems). This is not a Token issue, but requires completing 
web login authentication. Please visit your Jira website in a browser to complete login, then try again.
```

## 用户体验改进 (UX Improvements)

1. **清晰的错误原因**: 用户现在可以看到失败的确切原因
2. **可操作的指导**: 对于 SSO/Okta 问题，明确告知用户需要先在浏览器中登录
3. **不丢失数据**: 即使 Jira 失败，用户仍然可以看到 GitHub commit 数据
4. **错误日志**: 所有错误都记录在 `errorLogs` 中，方便用户查看和调试

## 技术细节 (Technical Details)

### 错误流程 (Error Flow)

```
1. searchJiraIssues (useJira.ts)
   ↓ (throws detailed error with type, status)
2. performSmartMatching (useMatching.ts)
   ↓ (propagates error)
3. generateProgress (Report-new.vue)
   ↓ (catches error, displays user-friendly message)
4. UI Banner & Error Logs
   ↓ (shows error to user)
```

### 错误对象结构 (Error Object Structure)

```typescript
{
  message: string,    // 用户友好的错误消息
  type: string,       // 'auth' | 'permission' | 'not_found' | 'server' | 'api'
  status: number,     // HTTP 状态码
  statusText: string  // HTTP 状态文本
}
```

## 测试建议 (Testing Recommendations)

1. **Token 无效**: 配置一个无效的 Jira Token，验证是否显示 `jiraAuthError`
2. **SSO 未登录**: 在需要 SSO/Okta 登录的 Jira 实例上，未登录时访问，验证是否显示 `jiraPermissionError`
3. **域名错误**: 配置错误的 Jira 域名，验证是否显示 `jiraNotFoundError`
4. **网络错误**: 断开网络连接，验证是否显示适当的错误消息
5. **部分成功**: 验证当 Jira 失败但 GitHub 成功时，用户仍然可以看到 commit 数据

## 总结 (Summary)

这些改进确保用户在 Jira API 访问失败时能够：

✅ 清楚地了解失败的原因  
✅ 区分 Token 问题和 SSO/会话问题  
✅ 获得可操作的解决步骤  
✅ 不会丢失已经获取的数据（GitHub commits）  
✅ 查看详细的错误日志

特别是对于使用 SSO/Okta 的企业环境，用户现在会明确被告知需要先通过浏览器登录，而不是误以为是 Token 配置问题。
