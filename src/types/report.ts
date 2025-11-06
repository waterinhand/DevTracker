// 基础类型定义
export interface GitHubCommit {
  sha: string
  message: string
  author: {
    name: string
    email: string
    date: string
  }
  url: string
  branch?: string // 提交所在的分支（通常是默认分支）
  relatedIssues?: MatchedIssue[]
}

export interface MatchedIssue {
  key: string
  summary: string
  status: string
  matchType: 'exact' | 'fuzzy'
  confidence: number
}

export interface JiraIssue {
  key: string
  summary: string
  status: string
  type?: string
  issueType?: string
  priority?: string
  assignee?: string
  reporter?: string
  created?: string
  updated?: string
  resolutionDate?: string
  inProgressDate?: string // 状态变为 "2.0" 或 "In Progress" 的时间
  url?: string
  storyPoints?: number
  labels?: string[]
  parent?: {
    key: string
    url?: string
  }
  fields?: {
    project?: {
      name?: string
      key?: string
    }
    // ...可扩展其它 fields 字段
  }
  fixVersions?: string[]
}

export interface CommitIssueMatch {
  commit: GitHubCommit
  issues: JiraIssue[]
}

export interface MatchResult {
  success: boolean
  issues: JiraIssue[]
  hasPartialMatch: boolean
  reason: string
}

export interface TestResult {
  success: boolean
  message: string
}

export interface PerformanceStats {
  duplicateIssues: number
  savedRequests: number
  improvementPercentage: number
  totalProcessingTime: number
}

export interface ErrorLog {
  source: string
  message: string
  timestamp: Date
}

export interface ReportData {
  commits: GitHubCommit[]
  jiraIssues: JiraIssue[]
  generatedAt: Date
  timeRange: {
    startDate: Date
    endDate: Date
  }
  repositories: string[]
}

export interface DateRange {
  start: string
  end: string
}

export interface GitHubConfig {
  token: string
  repos: string[]
}

export interface JiraConfig {
  url: string
  email: string
  token: string
}

export interface Repository {
  fullName: string
  owner: string
  name: string
  url?: string
}
