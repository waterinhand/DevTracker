// background.js - 代理 fetch，解决 CORS 问题
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
	if (request.type === 'jira-fetch') {
		('jira fetch: ====>', request.url)
		fetch(request.url, {
			method: request.method || 'GET',
			headers: request.headers,
			body: request.body
		})
			.then(async res => {
				const contentType = res.headers.get('content-type') || ''
				let data
				if (contentType.includes('application/json')) {
					data = await res.json()
				} else {
					data = await res.text()
				}
				
				// 详细的错误信息
				if (!res.ok) {
					console.error('Jira API Error:', {
						status: res.status,
						statusText: res.statusText,
						url: request.url,
						data
					})
					
					// 根据状态码提供详细错误信息
					let errorMessage = ''
					let errorType = 'unknown'
					
					switch (res.status) {
						case 401:
							// 未授权 - Token 无效或需要 SSO 登录
							errorType = 'auth'
							if (typeof data === 'string' && data.toLowerCase().includes('saml')) {
								errorMessage = 'Authentication failed: Your Jira requires SSO/SAML login. Please login to Jira in your browser first, then try again.'
							} else if (typeof data === 'string' && data.toLowerCase().includes('okta')) {
								errorMessage = 'Authentication failed: Your Jira uses Okta authentication. Please login to Jira through Okta in your browser first, then try again.'
							} else {
								errorMessage = 'Authentication failed: Invalid credentials or API token. Please check your Jira email and API token in settings.'
							}
							break
						case 403:
							// 禁止访问 - 权限不足
							errorType = 'permission'
							errorMessage = 'Access denied: Your API token does not have permission to access this resource. Please check your Jira permissions or generate a new API token with appropriate scopes.'
							break
						case 404:
							// 未找到 - URL 错误或资源不存在
							errorType = 'notfound'
							errorMessage = 'Resource not found: The Jira URL or API endpoint is incorrect. Please check your Jira domain in settings.'
							break
						case 429:
							// 速率限制
							errorType = 'ratelimit'
							errorMessage = 'Too many requests: Jira API rate limit exceeded. Please wait a moment and try again.'
							break
						case 500:
						case 502:
						case 503:
						case 504:
							// 服务器错误
							errorType = 'server'
							errorMessage = 'Jira server error: The Jira service is temporarily unavailable. Please try again later.'
							break
						default:
							errorType = 'unknown'
							errorMessage = `Jira API error (${res.status}): ${res.statusText}`
					}
					
					sendResponse({ 
						success: false, 
						status: res.status, 
						data,
						errorMessage,
						errorType
					})
				} else {
					sendResponse({ success: true, status: res.status, data })
				}
			})
			.catch(err => {
				console.error('Jira Fetch Error:', err)
				
				// 网络错误
				let errorMessage = 'Network error: Unable to connect to Jira. '
				if (err.message.includes('CORS')) {
					errorMessage += 'CORS policy blocked the request. '
				} else if (err.message.includes('DNS')) {
					errorMessage += 'DNS resolution failed. Please check your Jira domain. '
				} else if (err.message.includes('timeout')) {
					errorMessage += 'Request timeout. Please check your network connection. '
				} else {
					errorMessage += err.toString()
				}
				
				sendResponse({ 
					success: false, 
					error: err.toString(),
					errorMessage,
					errorType: 'network'
				})
			})
		return true // 异步响应
	}
})