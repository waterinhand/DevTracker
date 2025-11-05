# Vue 组件重构计划

## 当前问题
- Report.vue 文件过大（4000+ 行）
- 样式代码冗长
- 逻辑耦合严重
- 维护困难

## 拆分方案

### 📁 组件结构
```
src/
├── components/
│   ├── report/
│   │   ├── ReportHeader.vue         # 时间选择器
│   │   ├── GitHubRepoManager.vue    # GitHub 仓库管理
│   │   ├── ConnectionTester.vue     # 连接测试
│   │   ├── MatchingResults.vue      # 匹配结果统计
│   │   ├── CommitList.vue          # 提交列表
│   │   ├── IssueList.vue           # 工单列表  
│   │   ├── ReleaseNotePreview.vue  # Release Note 预览
│   │   └── ReportExporter.vue      # 导出功能
│   └── ui/
│       ├── StatCard.vue            # 统计卡片
│       ├── CollapsibleSection.vue  # 可折叠区域
│       └── TestButton.vue          # 测试按钮
├── composables/
│   ├── useGitHub.ts               # GitHub API 逻辑
│   ├── useJira.ts                 # Jira API 逻辑
│   ├── useMatching.ts             # 匹配算法
│   ├── useStorage.ts              # 存储管理
│   └── useReportGeneration.ts     # 报告生成
├── utils/
│   ├── api.ts                     # API 工具函数
│   ├── matching.ts                # 匹配工具函数
│   ├── formatting.ts              # 格式化工具函数
│   └── validation.ts              # 验证工具函数
└── types/
    └── report.ts                  # TypeScript 类型定义
```

### 🎨 样式方案
1. **引入 Tailwind CSS**
   - 删除大部分自定义 CSS
   - 使用 Tailwind 的实用类
   - 减少样式代码量 80%+

2. **保留少量自定义样式**
   - 特殊动画效果  
   - 品牌色彩
   - 复杂布局

### 🔧 技术栈更新
- Tailwind CSS 3.x
- Vue 3 Composition API
- TypeScript
- Vite 构建优化

## 重构优势
✅ **代码可维护性**: 单一职责，易于理解
✅ **开发效率**: 组件复用，快速开发  
✅ **样式一致性**: Tailwind 统一设计系统
✅ **包体积**: 减少自定义 CSS，Tree-shaking
✅ **团队协作**: 清晰的文件结构

## 实施步骤
1. 安装 Tailwind CSS
2. 创建基础组件结构
3. 提取 composables 逻辑
4. 迁移样式到 Tailwind
5. 逐步拆分大组件
6. 优化 TypeScript 类型
