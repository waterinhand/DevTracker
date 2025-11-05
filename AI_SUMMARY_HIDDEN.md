# AI Summary 功能隐藏说明

## 修改日期
2025-10-21

## 修改原因
为避免给用户虚假承诺和误导，决定在 AI Summary 功能真正实现之前，暂时隐藏该功能及相关的 Premium 订阅提示。

## 修改内容

### 1. 隐藏 AI Summary 按钮
**文件**: `src/report/Report-new.vue`

**位置**: 约第 141-166 行

**修改前**: AI Summary 按钮可见，点击后显示 Premium 升级提示

**修改后**: 整个按钮被注释掉，用户界面不显示此功能

```vue
<!-- AI Summary 按钮 - 暂时隐藏，等 LLM 集成完成后再启用
<button @click="onViewAISummary" ...>
  ...
</button>
-->
```

### 2. 隐藏升级提示弹窗
**文件**: `src/report/Report-new.vue`

**位置**: 约第 417-473 行

**修改前**: Premium 升级弹窗的完整 UI

**修改后**: 整个弹窗被注释掉

```vue
<!-- 升级提示弹窗 - 暂时隐藏，等订阅功能实现后再启用
<div v-if="showUpgradeDialog" ...>
  ...
</div>
-->
```

## 保留的代码

以下代码仍然保留在文件中，只是被注释掉了，方便将来启用：

### 变量 (仍然存在)
```typescript
const isGeneratingAISummary = ref(false)
const hasSubscription = ref(false)
const showUpgradeDialog = ref(false)
const aiSummaryContent = ref('')
const showAISummaryPreview = ref(false)
```

### 函数 (仍然存在)
```typescript
const onViewAISummary = async () => { ... }
const upgradeToSubscription = () => { ... }
const callLLMAPI = async () => { ... }
```

### 初始化代码 (仍然存在)
```typescript
// onMounted 中
chrome.storage.local.get(['subscription'], (result) => {
  hasSubscription.value = result.subscription?.active || false
})
```

## 用户体验变化

### 修改前
1. 用户看到 4 个按钮：查看进度、查看报告、趋势分析、AI 总结
2. 点击 AI 总结按钮 → 弹出 Premium 升级提示
3. 点击"立即升级" → 弹出"订阅页面即将上线"的 alert
4. 用户困惑：为什么有升级按钮但无法真正升级？

### 修改后
1. 用户只看到 3 个按钮：查看进度、查看报告、趋势分析
2. 没有 AI 总结功能的任何提示
3. 避免了虚假承诺
4. 用户体验更清晰、更诚实

## 如何重新启用

当 AI Summary 功能真正实现后，按以下步骤启用：

### 步骤 1: 取消注释 AI Summary 按钮
找到约第 141 行的注释，删除注释标记：
```vue
<!-- AI Summary 按钮 - 暂时隐藏，等 LLM 集成完成后再启用
删除这行和下面的 -->
```

### 步骤 2: 实现 callLLMAPI 函数
在约第 1020 行，实现真正的 LLM API 调用：
```typescript
const callLLMAPI = async () => {
  // 实现真正的 LLM 调用逻辑
  // 例如调用 OpenAI API、Claude API 等
}
```

### 步骤 3 (可选): 如果需要订阅功能
如果决定实现订阅功能：
1. 取消注释升级提示弹窗（约第 417 行）
2. 实现 `upgradeToSubscription` 函数的真正逻辑
3. 实现订阅状态的检查和存储

### 步骤 4 (推荐): 如果不需要订阅功能
如果决定 AI Summary 免费提供：
1. 删除 `hasSubscription` 的检查逻辑
2. 删除升级提示弹窗的代码
3. 简化 `onViewAISummary` 函数，移除订阅检查

## 相关文件

- `src/report/Report-new.vue` - 主要修改文件
- `src/i18n/zh.json` - i18n 键仍然保留
- `src/i18n/en.json` - i18n 键仍然保留

## 相关 i18n 键

以下键已定义但暂时不使用，可以保留或删除：

```json
{
  "aiSummary": "AI 总结",
  "upgradeToPremium": "升级到 Premium 版",
  "aiSummaryDescription": "AI 智能总结可以帮助您...",
  "premiumFeatures": "Premium 功能包括：",
  "aiSummaryFeature1": "🤖 AI 智能生成周报摘要",
  "aiSummaryFeature2": "💡 自动提炼工作亮点和关键成就",
  "aiSummaryFeature3": "📊 项目趋势分析和风险预警",
  "maybeLater": "以后再说",
  "upgradeNow": "立即升级",
  "subscriptionPageComing": "订阅页面即将上线，敬请期待！",
  "subscriptionRequired": "此功能需要订阅高级版",
  "aiSummaryFailed": "AI 总结生成失败，请稍后重试"
}
```

## 编译状态

✅ TypeScript 编译通过  
✅ 无 lint 错误  
✅ 代码结构完整  

## 推荐的后续步骤

1. **短期（现在）**: 保持功能隐藏，发布没有 AI Summary 的版本
2. **中期（1-2 个月）**: 评估是否真正需要 AI Summary 功能
3. **长期（如果需要）**: 
   - 实现真正的 LLM 集成
   - 决定是否需要订阅模式
   - 如果免费提供，删除所有订阅相关代码
   - 如果付费提供，实现完整的订阅系统

## 建议

**推荐做法**: 保持当前状态，等确定了 AI Summary 的具体实现方案后再决定是否启用。避免给用户虚假承诺，保持产品的诚信度。

**如果将来要实现**: 优先考虑使用现有的免费 LLM API（如 Ollama 本地模型）或提供简单的总结功能，而不是急于推出付费订阅模式。
