# DevTracker - Feature Documentation

## 📋 Project Overview

**DevTracker** is a professional development team collaboration efficiency tool implemented as a Chrome browser extension. It seamlessly integrates GitHub and Jira to help development teams automatically track progress, generate professional reports, visualize trend analysis, and significantly improve team collaboration efficiency.

- **Project Name**: DevTracker - Jira & GitHub Progress Tracker
- **Version**: 2.0.0
- **Tech Stack**: Vue 3 + TypeScript + Vite + Tailwind CSS
- **Extension Type**: Chrome Extension (Manifest V3)

---

## 🎯 Core Features

### 1. Dual View Modes

DevTracker provides two complementary view modes to meet different scenario requirements:

#### 👨‍💻 Developer View
- **Use Case**: For technical teams, focusing on code commits and technical details
- **Core Features**:
  - View commit records from multiple repositories
  - Automatically match Jira issues with commits
  - Generate technical reports and release notes
  - Trend analysis and user activity reports
  - Support filtering by time range (quick days/custom dates)

#### 📦 Product View
- **Use Case**: For product managers and project managers, focusing on version releases and requirement progress
- **Core Features**:
  - Filter Jira issues by Fix Version
  - Filter by time range
  - Product release checklist
  - Product trend preview
  - Support single repository in-depth analysis

### 2. GitHub Integration

#### 2.1 Commit Tracking
- **Auto-fetch Commits**: Support batch retrieval of GitHub commits by time range
- **Multi-repository Support**: Track multiple GitHub repositories simultaneously
- **Commit Details Display**:
  - Commit SHA, message, author, timestamp
  - Direct link to GitHub commit page
  - Auto-identify associated Jira issue keys

#### 2.2 Repository Management
- **Add Repositories**: Support multiple input formats
  - `owner/repo` format
  - GitHub URL format
- **Repository List**: Visual management of all tracked repositories
- **Repository Switching**: Quick switching between different repositories

#### 2.3 Connection Testing
- **Real-time Validation**: Test GitHub Token validity
- **Permission Check**: Verify repository access permissions
- **Error Prompts**: Detailed error messages and solution suggestions

### 3. Jira Integration

#### 3.1 Issue Tracking
- **Smart Search**: Support multiple search strategies
  - Batch search by issue keys
  - Search by Fix Version
  - Search by time range
  - Custom JQL queries
- **Issue Details**: Complete display of Jira issue information
  - Issue key, title, status, priority
  - Assignee, creation time, update time
  - Direct link to Jira issue page

#### 3.2 Version Management
- **Fix Version Auto-complete**: 
  - Fetch recent version list from Jira
  - Real-time search and filtering
  - Smart caching (10-minute validity)
- **Version Filtering**: View all related issues and commits by specific version

#### 3.3 Project Management
- **Multi-project Support**: Auto-retrieve all Jira projects user has access to
- **Project Switching**: Quick switching between different projects
- **Project Caching**: Smart caching of project list to reduce API calls

### 4. Smart Matching System

One of DevTracker's core competitive advantages is its powerful smart matching algorithm:

#### 4.1 Multi-pattern Recognition
Support multiple issue key formats:
- Standard format: `ABC-123`
- Underscore format: `ABC_123`
- Space format: `ABC 123`
- GitHub issue format: `#123`

#### 4.2 Exact Matching
- **Auto-association**: Extract issue keys from commit messages
- **Bidirectional Binding**: 
  - Each commit shows associated issues
  - Each issue shows associated commits
- **Confidence Scoring**: Mark match type and confidence level

#### 4.3 Performance Optimization
- **Batch Queries**: Merge multiple queries for the same issue
- **Caching Mechanism**: Reduce duplicate API calls
- **Progress Feedback**: Real-time display of matching progress

### 5. Report Generation

#### 5.1 Technical Report
- **Contents Include**:
  - Commit list and details
  - Associated Jira issues
  - Matching statistics and success rate
  - Time range and repository information
- **Use Case**: Internal technical team review, code review

#### 5.2 Release Notes
- **Multi-format Output**:
  - Jira format (Wiki markup)
  - Markdown format
  - HTML format
  - Simple text format
  - JSON format
- **Content Structure**:
  - Version information and time range
  - Feature categorization (new features, bug fixes, improvements, etc.)
  - Detailed change log
  - Statistics
- **Use Case**: Version releases, product update notes

#### 5.3 Weekly Report
- **Auto-generation**: Automatically summarize based on time range
- **Contents Include**:
  - Work overview (commits, issues count)
  - Key achievements and highlights
  - Detailed work log
  - Next week's plan (editable)
- **Use Case**: Team weekly meetings, progress reporting

#### 5.4 Trend Analysis
- **Data Visualization**: 
  - Commit trend chart
  - Issue status distribution
  - Team activity level
- **Time Dimension**: Support custom time ranges
- **Use Case**: Project retrospective, efficiency analysis

#### 5.5 User Activity Report
- **Individual Statistics**: Contribution statistics for each developer
- **Team Comparison**: Comparative analysis between team members
- **Use Case**: Performance evaluation, team management

#### 5.6 Product Release Checklist
- **Release Preparation**: Auto-generate version release checklist items
- **Status Tracking**: Mark completion status of each issue
- **Use Case**: Quality control before product release

### 6. Report Export

- **Export Formats**: Support multiple export formats
  - Jira Wiki Markup
  - Markdown
  - HTML
  - Plain text
  - JSON
- **One-click Copy**: Quick copy to clipboard
- **Format Preservation**: Exported content preserves original format and styles

### 7. Data Persistence

#### 7.1 Local Caching
- **Configuration Cache**: 
  - GitHub Token, Jira authentication info
  - Repository list, project list
  - User preference settings
- **Data Cache**: 
  - Commits, Issues data
  - Matching results
  - Report content
- **Smart Expiration**: 
  - Configuration saved permanently
  - Data auto-refreshed based on conditions

#### 7.2 Search Condition Tracking
- **Change Detection**: Automatically detect if search conditions have changed
- **User Notification**: Display "Search conditions changed" prompt
- **Cache Reuse**: Use cached data directly when conditions haven't changed
- **Performance Optimization**: Reduce unnecessary API calls

### 8. Internationalization Support

- **Multiple Languages**: Support Chinese and English
- **Dynamic Switching**: Real-time language switching without refresh
- **Complete Translation**: All interfaces and prompts are translated
- **Storage Sync**: Language preference synced across multiple pages

### 9. User Interface

#### 9.1 Popup
- **Quick Access**: Click extension icon to open
- **Status Display**: 
  - GitHub connection status
  - Jira connection status
  - Date range selection
- **Quick Actions**:
  - Switch view mode
  - Generate report
  - Open settings page

#### 9.2 Options (Settings Page)
- **Configuration Management**:
  - GitHub Token configuration
  - Jira authentication configuration (domain, email, API token)
  - Date range settings
  - Language switching
- **Connection Testing**: One-click test GitHub and Jira connections
- **Permission Management**: GitHub permission request and management

#### 9.3 Report Page
- **Responsive Design**: Adapt to different screen sizes
- **Modern UI**: Beautiful interface based on Tailwind CSS
- **User-friendly Interaction**: 
  - Loading status indicators
  - Error message display
  - Collapsible sections
  - Progress feedback

---

## 🔧 Technical Features

### 1. Architecture Design

- **Component-based**: Vue 3 Composition API with highly reusable components
- **Type Safety**: Full TypeScript coverage to reduce runtime errors
- **Modular**: Composables pattern with independent and reusable business logic
- **Separation of Concerns**: 
  - `useGitHub`: GitHub API interaction
  - `useJira`: Jira API interaction
  - `useMatching`: Smart matching logic
  - `useRepositoryStorage`: Repository storage management

### 2. Performance Optimization

- **Batch Requests**: Merge multiple API calls
- **Smart Caching**: 
  - Configuration data permanently cached
  - API data cached with expiration time
  - Reuse cache when conditions unchanged
- **Lazy Loading**: Load report content on demand
- **Debouncing**: User input debouncing optimization

### 3. Error Handling

- **Comprehensive Capture**: All API calls have error handling
- **Friendly Prompts**: 
  - Detailed error messages
  - Possible cause analysis
  - Solution suggestions
- **Fallback Strategy**: Backup plans when API fails
- **Multi-endpoint Attempts**: Jira API supports multi-endpoint fallback

### 4. Data Security

- **Local Storage**: All sensitive information stored locally only
- **Encrypted Transmission**: API calls use HTTPS
- **Minimal Permissions**: Only request necessary Chrome permissions
- **Token Protection**: No sensitive information in logs

---

## 📊 Statistics Features

### 1. Matching Statistics
- **Total Commits Count**
- **Total Issues Count**
- **Matched Commits Count**
- **Unmatched Commits Count**
- **Match Success Rate**

### 2. Performance Statistics
- **API Call Count**
- **Cache Hit Rate**
- **Matching Duration**
- **Saved Requests Count**

### 3. Team Statistics
- **Developer Contribution Ranking**
- **Commit Trends**
- **Issue Completion Rate**
- **Activity Analysis**

---

## 🎨 User Experience

### 1. Interaction Design
- **Real-time Feedback**: All operations have loading states
- **Progress Display**: Long operations show progress bars
- **Error Prompts**: Clear error messages and recovery suggestions
- **Success Confirmation**: Clear feedback after successful operations

### 2. Visual Design
- **Modern UI**: Beautiful interface based on Tailwind CSS
- **Icon System**: Clear icon indicators
- **Color Semantics**: 
  - Green: Success, complete
  - Blue: Information, action
  - Orange: Warning, alert
  - Red: Error, failure
- **Dark Mode**: Eye protection (planned)

### 3. Responsive Design
- **Mobile-friendly**: Although primarily for desktop, interface is responsive
- **Grid Layout**: Adaptive to different screen sizes
- **Collapsible Areas**: Save screen space

---

## 🚀 Advanced Features

### 1. AI Smart Summary (Premium Feature Reserved)
- **Auto-generate weekly report summaries**
- **Extract work highlights and key achievements**
- **Project trend analysis and risk alerts**
- **Subscription page coming soon**

### 2. Custom Filtering
- **Time Dimension**: 
  - Quick selection (last 7/14/30/60/90 days)
  - Custom date range
- **Version Dimension**: Filter by Fix Version
- **Repository Dimension**: Multi-repository joint analysis or single-repository in-depth analysis

### 3. Export and Share
- **Multi-format Export**: Meet different scenario requirements
- **One-click Copy**: Quick share to other platforms
- **Format Preview**: Preview effect before export

---

## 🔐 Permission Description

Chrome permissions requested by DevTracker:

1. **storage**: Store configuration and cache data
2. **optional_host_permissions**: 
   - `https://*/*`: Access GitHub API and Jira API
   - `http://*/*`: Compatible with local development environment

All data is stored locally and never uploaded to any server.

---

## 📦 Installation and Usage

### Installation Methods
1. Install from Chrome Web Store (pending release)
2. Load in developer mode (for development and testing)

### Quick Start
1. Click extension icon to open Popup
2. Click "Settings" to configure GitHub Token and Jira authentication
3. Test connections to ensure configuration is correct
4. Select view mode (Developer/Product)
5. Select time range or version number
6. Click "Generate Report"

### Configuration Requirements
- **GitHub Token**: Requires `repo` permission (can be created in GitHub Settings > Developer settings > Personal access tokens)
- **Jira Authentication**: Requires Jira domain, email, API token (can be created in Jira Account Settings > Security > API tokens)

---

## 🛠️ Technical Architecture

### Frontend Tech Stack
- **Framework**: Vue 3.5.21 (Composition API)
- **Language**: TypeScript 5.8.3
- **Build Tool**: Vite 7.1.5
- **Styling**: Tailwind CSS 3.4.17
- **i18n**: vue-i18n 12.0.0

### Chrome Extension
- **Manifest**: V3
- **Background**: Service Worker
- **Content Scripts**: Dynamic injection
- **Storage**: chrome.storage.local API

### Code Organization
```
src/
├── components/        # Vue components
│   ├── report/       # Report-related components
│   └── ui/           # Common UI components
├── composables/      # Composition API
│   ├── useGitHub.ts
│   ├── useJira.ts
│   ├── useMatching.ts
│   └── useRepositoryStorage.ts
├── i18n/             # Internationalization
│   ├── en.json
│   └── zh.json
├── types/            # TypeScript types
├── utils/            # Utility functions
├── options/          # Settings page
├── popup/            # Popup page
└── report/           # Report page
    ├── DeveloperReport.vue
    └── ProductReport.vue
```

---

## 🔄 Changelog

### v2.0.0 (Current Version)
- ✨ Added Product View mode
- ✨ Support filtering by Fix Version
- ✨ Smart search condition tracking and prompts
- ✨ Trend data caching and reuse
- 🎨 Brand new UI design
- 🐛 Fixed multiple cache-related bugs
- ⚡ Performance optimization and code refactoring

### v1.0.0
- 🎉 Initial release
- ✨ Developer View
- ✨ GitHub and Jira integration
- ✨ Smart matching system
- ✨ Multi-format report export

---

## 🤝 Contribution and Support

DevTracker is a continuously improving project, we welcome:
- Bug reports and feature suggestions
- Code contributions
- Documentation improvements
- Usage feedback

---

## 📄 License

This project is private, Copyright © DevTracker Team

---

**DevTracker - Make Development Progress Tracking Simpler and More Efficient!** 🚀
