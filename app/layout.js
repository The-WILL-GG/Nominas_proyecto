'use client'
import './globals.css'
import Navbar from './components/Navbar'
import { usePathname } from 'next/navigation'

export default function RootLayout({ children }) {
  const pathname = usePathname()
  const esLogin = pathname === '/login'

  return (
    <html lang="es">
      <body className="bg-slate-50 antialiased">
        {/* CAMBIO: flex-col para móvil y lg:flex-row para escritorio */}
        <div className="flex flex-col lg:flex-row min-h-screen">
          {!esLogin && <Navbar />}
          
          {/* CAMBIO: w-full para que use todo el ancho en el cel */}
          <main className="flex-1 w-full min-w-0 overflow-y-auto">
            {children}
          </main>
        </div>
      </body>
    </html>
  )
}