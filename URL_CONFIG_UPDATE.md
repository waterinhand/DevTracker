# 🔧 Options页面功能增强

## ✨ 新增功能

### GitHub 配置
- **GitHub 服务器地址**：支持 GitHub.com 和 GitHub Enterprise
  - 默认：`https://github.com`
  - 企业版示例：`https://github.your-company.com`
- **GitHub Token**：保持原有功能

### Jira 配置  
- **Jira 服务器地址**：您的 Jira 实例地址
  - 示例：`https://your-company.atlassian.net`
- **Jira 用户邮箱**：与 API Token 关联的邮箱
- **Jira Token**：保持原有功能

## 🧪 增强的连接测试

### GitHub 测试
- 自动适配 GitHub.com 和企业版 API 端点
- 显示实际连接的服务器地址
- 验证用户身份和权限

### Jira 测试
- 完整的 Jira REST API 连接测试
- 使用 Basic Auth (email:token) 认证
- 验证用户信息和权限

## 📊 智能状态检测

Popup 现在会检查完整的配置状态：
- **GitHub**：需要服务器地址 + Token
- **Jira**：需要服务器地址 + 邮箱 + Token

只有当所有必要信息都配置完整时才显示为"已连接"状态。

## 🎯 使用指南

1. **配置 GitHub**：
   - 输入您的 GitHub 服务器地址
   - 粘贴 Personal Access Token
   - 点击"测试连接"验证

2. **配置 Jira**：
   - 输入您的 Jira 实例地址
   - 输入您的邮箱地址
   - 粘贴 API Token
   - 点击"测试连接"验证

3. **保存设置**：
   - 所有配置完成后点击"保存设置"
   - 返回 popup 查看连接状态

现在您的 DevTracker 插件支持企业级的 GitHub 和 Jira 实例了！
