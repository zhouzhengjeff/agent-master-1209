import type { LoginRequest, TokenResponse, CaptchaResponse } from '../api/auth'
import { tokenStorage } from '../api/client'

/**
 * Mock 演示账号（与 seed-data-plan 保持一致）：
 * admin/123456（superuser）、operator/111111、viewer/111111
 */
const MOCK_ACCOUNTS: Record<string, { password: string; is_superuser: boolean }> = {
  admin: { password: '123456', is_superuser: true },
  operator: { password: '111111', is_superuser: false },
  viewer: { password: '111111', is_superuser: false },
}

// Mock 验证码（固定返回，前端自行生成图片）
export const mockAuthService = {
  async getCaptcha(): Promise<CaptchaResponse> {
    await new Promise((r) => setTimeout(r, 200))
    // 返回一个固定 key，mock 模式下登录时不校验验证码
    return { key: 'mock-captcha-key', image: '' }
  },

  async login(data: LoginRequest): Promise<TokenResponse> {
    await new Promise((r) => setTimeout(r, 800))
    if (!data.username || !data.password) throw new Error('请输入用户名和密码')
    const account = MOCK_ACCOUNTS[data.username]
    if (!account || account.password !== data.password) {
      // 与真实后端一致：账号不存在与密码错误合并为同一语义（业务码 40003）
      throw new Error('账号或密码错误')
    }
    const token = 'mock-token-' + Date.now()
    tokenStorage.set(token)
    localStorage.setItem(
      'user',
      JSON.stringify({
        id: 1,
        username: data.username,
        email: `${data.username}@example.com`,
        is_active: true,
        is_superuser: account.is_superuser,
      })
    )
    return { access_token: token, token_type: 'bearer' }
  },

  logout() {
    tokenStorage.remove()
    localStorage.removeItem('user')
  },

  isLoggedIn(): boolean {
    return !!tokenStorage.get()
  },
}
