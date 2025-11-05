# Jira Error Handling Test Scenarios

## 测试场景 (Test Scenarios)

### 场景 1: Token 无效 (Invalid Token)
**模拟方法**: 在 Options 页面配置一个无效的 Jira API Token

**预期结果**:
- 状态码: 401
- 错误类型: `auth`
- 用户看到的消息 (中文):
  ```
  ⚠️ Jira 认证失败：您的 API Token 可能无效或已过期。请在设置中检查您的 Jira Token 配置。
  ```
- 用户看到的消息 (English):
  ```
  ⚠️ Jira authentication failed: Your API Token may be invalid or expired. Please check your Jira Token configuration in Settings.
  ```

**验证步骤**:
1. 打开 Options 页面
2. 输入正确的 Jira 域名和邮箱
3. 输入一个随机/无效的 Token (例如: `invalid-token-12345`)
4. 保存配置
5. 打开 Report 页面，选择仓库和日期范围
6. 点击"查看进度"按钮
7. 观察是否显示正确的错误消息

---

### 场景 2: SSO/Okta 需要登录 (SSO/Okta Login Required) ⭐ **关键场景**
**模拟方法**: 在需要 SSO/Okta 登录的 Jira 实例上，清除浏览器 cookies 或使用隐身模式

**预期结果**:
- 状态码: 403
- 错误类型: `permission`
- 用户看到的消息 (中文):
  ```
  ⚠️ Jira 访问被拒绝：您可能没有访问权限，或者需要先通过浏览器登录 Jira（如果您的组织使用 SSO/Okta 等单点登录系统）。
  这不是 Token 的问题，而是需要先完成网页登录验证。请在浏览器中访问您的 Jira 网站完成登录后重试。
  ```
- 用户看到的消息 (English):
  ```
  ⚠️ Jira access denied: You may not have access permissions, or you need to log in to Jira through your browser first 
  (if your organization uses SSO/Okta or other single sign-on systems). This is not a Token issue, but requires completing 
  web login authentication. Please visit your Jira website in a browser to complete login, then try again.
  ```

**验证步骤**:
1. 确认你的 Jira 实例使用 SSO/Okta 登录
2. 清除浏览器 cookies 或使用隐身模式
3. 配置正确的 Jira Token（从之前获取的有效 Token）
4. 打开 Report 页面，尝试生成报告
5. 观察是否显示 SSO/Okta 相关的错误消息
6. 在浏览器中访问 Jira 并登录
7. 返回 Extension，再次尝试生成报告
8. 验证现在是否成功

---

### 场景 3: Jira 域名错误 (Incorrect Jira Domain)
**模拟方法**: 配置一个不存在的 Jira 域名

**预期结果**:
- 状态码: 404 或 网络错误
- 错误类型: `not_found` 或通用错误
- 用户看到的消息 (中文):
  ```
  ⚠️ Jira API 端点不存在：请检查您在设置中配置的 Jira 域名是否正确。
  ```
- 用户看到的消息 (English):
  ```
  ⚠️ Jira API endpoint not found: Please check if the Jira domain configured in Settings is correct.
  ```

**验证步骤**:
1. 打开 Options 页面
2. 输入一个不存在的域名 (例如: `https://nonexistent-jira-domain.atlassian.net`)
3. 保存配置
4. 打开 Report 页面，尝试生成报告
5. 观察是否显示域名相关的错误消息

---

### 场景 4: 网络连接问题 (Network Connection Issues)
**模拟方法**: 断开网络连接

**预期结果**:
- 网络错误
- 用户看到相应的错误消息

**验证步骤**:
1. 配置正确的 Jira 设置
2. 断开网络连接
3. 打开 Report 页面，尝试生成报告
4. 观察是否显示网络错误消息
5. 重新连接网络，验证恢复正常

---

### 场景 5: Jira 成功，查看完整流程 (Successful Flow)
**模拟方法**: 配置正确的设置，正常使用

**预期结果**:
- 状态码: 200
- 成功获取并显示 Jira 工单
- 显示成功消息：
  ```
  视图生成成功！找到 X 个提交，Y 个工单
  ```

**验证步骤**:
1. 配置正确的 GitHub 和 Jira 设置
2. 如果使用 SSO/Okta，先在浏览器中登录 Jira
3. 打开 Report 页面
4. 选择仓库和日期范围
5. 点击"查看进度"按钮
6. 验证成功显示 commits 和 Jira 工单
7. 验证 commits 和 Jira 工单正确关联

---

### 场景 6: Jira 失败但 GitHub 成功 (Jira Fails, GitHub Succeeds)
**模拟方法**: 配置正确的 GitHub Token 但错误的 Jira Token

**预期结果**:
- GitHub commits 仍然显示
- Jira 工单列表为空
- 显示 Jira 相关错误消息
- 错误日志中记录了 Jira 错误

**验证步骤**:
1. 配置正确的 GitHub Token
2. 配置错误的 Jira Token
3. 打开 Report 页面，生成报告
4. 验证 GitHub commits 正常显示
5. 验证显示了 Jira 错误消息
6. 验证 Jira 工单列表为空，但不影响 commits 显示
7. 检查错误日志（如果有显示）

---

## 验证清单 (Verification Checklist)

- [ ] 场景 1: Token 无效 - 显示认证错误
- [ ] 场景 2: SSO/Okta 未登录 - 显示权限/SSO 错误 ⭐
- [ ] 场景 3: 域名错误 - 显示域名配置错误
- [ ] 场景 4: 网络问题 - 显示网络错误
- [ ] 场景 5: 正常流程 - 成功显示数据
- [ ] 场景 6: 部分失败 - 显示部分数据和错误
- [ ] 错误消息中文正确
- [ ] 错误消息英文正确
- [ ] 错误消息清晰易懂
- [ ] 错误消息提供可操作的建议
- [ ] 错误日志正确记录

---

## 开发者调试技巧 (Developer Debug Tips)

### 1. 查看详细错误
打开浏览器开发者工具 (F12)，切换到 Console 标签页，查看详细的错误日志：
```javascript
console.error('Jira API响应错误:', {
  status: response.status,
  statusText: response.statusText,
  body: errorText
})
```

### 2. 模拟不同的 HTTP 状态码
如果需要测试特定的错误场景，可以临时修改 `useJira.ts` 中的错误判断逻辑：
```typescript
// 临时测试代码 - 强制返回 403 错误
if (response.ok) {
  throw new Error('Test: Force 403') as any
}
```

### 3. 验证错误对象结构
在 `Report-new.vue` 的 catch 块中添加调试代码：
```typescript
catch (jiraError: any) {
  ('Error type:', jiraError.type)
  ('Error status:', jiraError.status)
  ('Error message:', jiraError.message)
  // ... rest of error handling
}
```

---

## 已知限制 (Known Limitations)

1. **CORS 限制**: 某些 Jira 实例可能有 CORS 限制，导致浏览器 Extension 无法直接访问。这种情况下可能需要通过 background.js 代理请求。

2. **网络错误识别**: 由于 `fetch` API 的限制，某些网络错误（如 DNS 解析失败）可能无法准确识别为特定的错误类型，会显示为通用错误。

3. **SSO/Okta 会话超时**: SSO/Okta 会话有时限，用户可能需要定期重新登录。Extension 会提示用户这样做，但无法自动刷新会话。

---

## 反馈与改进 (Feedback & Improvements)

如果在测试中发现以下问题，请记录：

- 错误消息不够清晰
- 缺少某种错误类型的处理
- 用户体验可以改进的地方
- 其他建议

可以在 GitHub Issues 或内部文档中记录这些反馈，以便后续改进。
