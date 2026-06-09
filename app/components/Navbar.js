'use client'
import { useState } from 'react' // Agregado para el control del menú
import Link from 'next/link'
import { useRouter, usePathname } from 'next/navigation'
import { supabase } from '../../lib/supabase'

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false) // Estado para abrir/cerrar en móvil
  const router = useRouter()
  const pathname = usePathname()
  
  const isActive = (path) => pathname === path 
    ? "bg-white/20 text-white shadow-lg border-l-4 border-indigo-400" 
    : "text-indigo-200 hover:bg-white/10 hover:text-white"

  const cerrarSesion = async () => {
    const { error } = await supabase.auth.signOut()
    if (!error) router.push('/login')
  }

  return (
    <>
      {/* --- BOTÓN HAMBURGUESA (Solo visible en móvil) --- */}
      <div className="lg:hidden bg-indigo-950 p-4 flex justify-between items-center sticky top-0 z-[60]">
        <h2 className="text-xl font-black text-white">NominaPro</h2>
        <button 
          onClick={() => setIsOpen(!isOpen)}
          className="text-white p-2 bg-indigo-900 rounded-lg"
        >
          {isOpen ? '✕' : '☰'}
        </button>
      </div>

      {/* --- OVERLAY (Cierra el menú al tocar fuera, solo en móvil) --- */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-40 lg:hidden backdrop-blur-sm"
          onClick={() => setIsOpen(false)}
        ></div>
      )}

      {/* --- NAVBAR --- */}
      <nav className={`
        /* Estilos base (Tus estilos originales) */
        bg-indigo-950 w-72 h-screen p-8 flex flex-col shadow-2xl shrink-0 font-sans border-r border-indigo-800
        
        /* Comportamiento PC (Exactamente como lo tenías) */
        lg:sticky lg:top-0 lg:translate-x-0
        
        /* Comportamiento MÓVIL (Se desliza) */
        fixed top-0 left-0 z-50 transition-transform duration-300 ease-in-out
        ${isOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        
        {/* LOGO Y MODO */}
        <div className="mb-12">
          <h2 className="text-2xl font-black text-white tracking-tight">NominaPro</h2>
          <div className="flex items-center gap-2 mt-1">
              <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <p className="text-[10px] text-indigo-400 font-bold uppercase tracking-widest">Pago Semanal Activo</p>
          </div>
        </div>

        <div className="flex flex-col gap-2 flex-1 overflow-y-auto lg:overflow-visible">
          {/* SECCIÓN PRINCIPAL */}
          <p className="text-[10px] font-black text-indigo-500 uppercase tracking-[0.2em] mb-2 ml-4">Resumen</p>
          <Link 
            href="/" 
            onClick={() => setIsOpen(false)} // Cierra el menú al hacer clic
            className={`p-4 rounded-2xl transition-all font-bold flex items-center gap-4 ${isActive('/')}`}
          >
            <span className="text-xl">📊</span> Dashboard
          </Link>

          {/* SECCIÓN OPERATIVA */}
          <p className="text-[10px] font-black text-indigo-500 uppercase tracking-[0.2em] mb-2 mt-6 ml-4">Operación Semanal</p>
          <Link 
            href="/registro" 
            onClick={() => setIsOpen(false)}
            className={`p-4 rounded-2xl transition-all font-bold flex items-center gap-4 ${isActive('/registro')}`}
          >
            <span className="text-xl">👥</span> Empleados
          </Link>
          <Link 
            href="/incidencias" 
            onClick={() => setIsOpen(false)}
            className={`p-4 rounded-2xl transition-all font-bold flex items-center gap-4 ${isActive('/incidencias')}`}
          >
            <span className="text-xl">⚡</span> Bonos y Faltas
          </Link>
          <Link 
            href="/calculo" 
            onClick={() => setIsOpen(false)}
            className={`p-4 rounded-2xl transition-all font-bold flex items-center gap-4 ${isActive('/calculo')}`}>
            <span className="text-xl">💰</span> Nómina Semanal
          </Link>

          {/* SECCIÓN SISTEMA */}
          <p className="text-[10px] font-black text-indigo-500 uppercase tracking-[0.2em] mb-2 mt-6 ml-4">Ajustes</p>
          <Link 
            href="/configuracion" 
            onClick={() => setIsOpen(false)}
            className={`p-4 rounded-2xl transition-all font-bold flex items-center gap-4 ${isActive('/configuracion')}`}
          >
            <span className="text-xl">⚙️</span> Configuración
          </Link>
        </div>

        {/* BOTÓN CERRAR SESIÓN */}
        <div className="mt-auto pt-6">
          <button 
            onClick={cerrarSesion} 
            className="w-full p-4 bg-red-500/10 text-red-400 hover:bg-red-500 hover:text-white rounded-2xl transition-all text-sm font-bold border border-red-500/20"
          >
            Cerrar Sesión
          </button>
        </div>
      </nav>
    </>
  )
}