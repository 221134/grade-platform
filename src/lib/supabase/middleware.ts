import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

// Supabase 项目还没创建时（.env.local 里是占位值），跳过会话刷新，
// 避免每个请求都向假地址发起网络调用；填入真实 URL 后自动恢复工作
const isConfigured = () =>
  !!process.env.NEXT_PUBLIC_SUPABASE_URL &&
  !process.env.NEXT_PUBLIC_SUPABASE_URL.includes('placeholder')

export async function updateSession(request: NextRequest) {
  if (!isConfigured()) {
    return NextResponse.next()
  }

  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // 官方提醒：createServerClient 与 auth.getUser() 之间不要插入其他逻辑，
  // 否则用户会被随机登出
  await supabase.auth.getUser()

  // TODO(阶段六)：接入登录页后，在这里加「未登录访问主功能页 → 跳转 /login」的重定向

  return supabaseResponse
}
