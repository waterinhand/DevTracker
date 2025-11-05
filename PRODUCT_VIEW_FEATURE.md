# 产品视图功能增强说明

## 概述
为 DevTracker 添加了双视图模式：**开发视图**和**产品视图**，用户可以在 Popup 中切换并查看不同的报告。

## 新增功能

### 1. Popup 视图切换
- **位置**: Popup.vue 顶部新增视图切换按钮
- **功能**: 
  - 👨‍💻 开发视图（Developer View）
  - 📦 产品视图（Product View）
- **存储**: 用户选择的视图模式会保存到 `chrome.storage.local.viewMode`

### 2. 产品视图报告页面
- **文件**: 
  - `product-report.html` - 产品报告入口页面
  - `src/report/product-report.ts` - TypeScript 入口
  - `src/report/ProductReport.vue` - 产品报告组件

### 3. 产品视图特性

#### 以 Jira 为中心
- 从 Jira 问题出发，而不是以 Git 提交为主
- 支持按 **Fix Version** 筛选问题

#### 时间范围配置
- 支持快速选择（1-90天）
- 支持自定义日期范围

#### Fix Version 筛选
- 输入框支持输入版本号（如：1.0.0）
- 自动筛选匹配该版本的 Jira 问题

#### 独立的仓库配置
- **存储键**: 
  - `productRepositories` - 产品视图的仓库列表
  - `productSelectedRepo` - 产品视图选中的仓库
- **与开发视图隔离**: 两个视图的仓库配置互不影响

### 4. 工作流程

#### 产品视图的数据流
1. 用户配置时间范围和 Fix Version
2. 选择仓库
3. 点击"生成报告"
4. 系统执行：
   - 获取指定仓库的 Git 提交
   - 从提交消息中提取 Jira Issue Keys
   - 调用 Jira API 获取问题详情
   - 如果指定了 Fix Version，筛选匹配的问题
   - 匹配提交和问题
   - 展示结果

## 文件变更清单

### 修改的文件
1. **src/popup/Popup.vue**
   - 添加视图切换按钮
   - 添加 `viewMode` 状态管理
   - 修改 `generateReport()` 根据视图模式跳转不同页面
   - 添加视图切换样式

2. **vite.config.ts**
   - 添加 `product-report` 入口配置

3. **src/i18n/zh.json** 和 **src/i18n/en.json**
   - 添加产品视图相关的国际化文本

### 新增的文件
1. **product-report.html** - 产品报告 HTML 入口
2. **src/report/product-report.ts** - TypeScript 入口
3. **src/report/ProductReport.vue** - 产品视图主组件

## 使用说明

### 用户使用流程

1. **打开扩展 Popup**
   - 点击浏览器工具栏的 DevTracker 图标

2. **选择视图模式**
   - 点击"开发视图"或"产品视图"按钮
   - 系统会记住用户的选择

3. **配置产品视图**
   - 选择时间范围（快速选择或自定义）
   - （可选）输入 Fix Version 进行筛选
   - 添加和选择 GitHub 仓库

4. **生成报告**
   - 点击"查看进度"按钮
   - 系统根据当前视图模式打开对应的报告页面

### 开发视图 vs 产品视图

| 特性 | 开发视图 | 产品视图 |
|------|---------|---------|
| 主要关注点 | Git 提交记录 | Jira 问题 |
| 时间范围 | 1-30天 | 1-90天 |
| 版本筛选 | ❌ | ✅ Fix Version |
| 仓库配置 | `repositories` | `productRepositories` |
| 报告页面 | report.html | product-report.html |
| 适用场景 | 开发进度跟踪 | 产品发布管理 |

## 技术实现细节

### 状态管理
```typescript
// Popup 中的视图模式
const viewMode = ref<'developer' | 'product'>('developer')

// 保存到 Storage
chrome.storage.local.set({ viewMode: mode })
```

### 仓库配置隔离
```typescript
// 开发视图
chrome.storage.local.set({ repositories: repos })
chrome.storage.local.set({ selectedRepo: repo })

// 产品视图
chrome.storage.local.set({ productRepositories: repos })
chrome.storage.local.set({ productSelectedRepo: repo })
```

### Fix Version 筛选
```typescript
// 如果指定了 Fix Version，进行筛选
if (fixVersion.value.trim()) {
  jiraIssues.value = jiraIssues.value.filter(issue => {
    return issue.fields?.fixVersions?.some((v: any) => 
      v.name === fixVersion.value.trim()
    )
  })
}
```

## 后续优化建议

1. **Fix Version 自动建议**
   - 从 Jira API 获取可用的 Fix Version 列表
   - 提供下拉选择，而不是手动输入

2. **产品视图增强报告**
   - 添加发布准备度评估
   - 显示版本相关的统计信息
   - 支持多版本对比

3. **视图切换优化**
   - 添加切换动画效果
   - 保存上次访问的报告状态

4. **权限和角色**
   - 根据用户角色显示不同的默认视图
   - 支持团队级别的视图配置

## 测试建议

1. **切换功能测试**
   - 在 Popup 中切换视图模式
   - 验证状态保存和读取

2. **产品视图功能测试**
   - 测试 Fix Version 筛选
   - 验证独立的仓库配置
   - 测试报告生成流程

3. **数据隔离测试**
   - 在两个视图中配置不同的仓库
   - 验证互不影响

4. **国际化测试**
   - 切换语言，验证所有新文本正确显示
