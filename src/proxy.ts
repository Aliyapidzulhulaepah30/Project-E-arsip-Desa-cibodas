import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  })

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
          response = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const isLoginPage = request.nextUrl.pathname === '/login'

  // /modul-a dan /modul-b sama-sama wajib login.
  const butuhLogin =
    request.nextUrl.pathname.startsWith('/modul-a') ||
    request.nextUrl.pathname.startsWith('/modul-b') ||
    request.nextUrl.pathname.startsWith('/log-hapus')

  if (!user && !isLoginPage && butuhLogin) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  // Halaman login selalu tampil saat dibuka, walau sesi masih aktif,
  // supaya tampilan awal localhost adalah menu login.
  return response
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}