'use client'
import { useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useRouter } from 'next/navigation'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [cargando, setCargando] = useState(false)
  const router = useRouter()

  const manejarLogin = async (e) => {
    e.preventDefault()
    setCargando(true)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      alert("Acceso Denegado: Credenciales Inválidas")
      setCargando(false)
    } else {
      router.push('/')
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6 relative overflow-hidden">
      {/* Efectos de luces de fondo */}
      <div className="absolute top-0 -left-20 w-96 h-96 bg-indigo-600/20 rounded-full blur-[120px]"></div>
      <div className="absolute bottom-0 -right-20 w-96 h-96 bg-blue-600/10 rounded-full blur-[120px]"></div>

      <div className="bg-slate-900/50 backdrop-blur-2xl p-12 rounded-[3.5rem] shadow-[0_50px_100px_-20px_rgba(0,0,0,0.5)] w-full max-w-md border border-slate-800 relative z-10">
        <div className="text-center mb-10">
          <div className="w-20 h-20 bg-gradient-to-tr from-indigo-500 to-blue-500 rounded-3xl mx-auto flex items-center justify-center shadow-lg shadow-indigo-500/20 mb-6 rotate-3">
            <span className="text-4xl">🔐</span>
          </div>
          <h1 className="text-3xl font-black text-white tracking-tight italic">NominaPro <span className="text-indigo-500">Secure</span></h1>
          <p className="text-slate-500 text-sm mt-3 font-medium uppercase tracking-[0.2em]">Acceso Restringido</p>
        </div>
        
        <form onSubmit={manejarLogin} className="space-y-6">
          <div className="space-y-2">
            <label className="text-[10px] font-black text-indigo-400 uppercase tracking-widest ml-4">Email Corporativo</label>
            <input 
              type="email" placeholder="usuario@empresa.com" 
              className="w-full p-5 bg-slate-800/50 border border-slate-700 rounded-2xl text-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all placeholder:text-slate-600 font-bold"
              onChange={(e) => setEmail(e.target.value)} required
            />
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-indigo-400 uppercase tracking-widest ml-4">Contraseña Maestra</label>
            <input 
              type="password" placeholder="••••••••" 
              className="w-full p-5 bg-slate-800/50 border border-slate-700 rounded-2xl text-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all placeholder:text-slate-600 font-bold"
              onChange={(e) => setPassword(e.target.value)} required
            />
          </div>

          <button 
            disabled={cargando}
            className="w-full bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white font-black py-5 rounded-2xl shadow-xl shadow-indigo-500/20 transition-all uppercase tracking-widest mt-4 active:scale-95 disabled:opacity-50"
          >
            {cargando ? 'Validando...' : 'Iniciar Sesión'}
          </button>
        </form>

        <p className="text-center mt-10 text-slate-600 text-[10px] font-bold uppercase tracking-widest">
          Sistema de seguridad William v2.0
        </p>
      </div>
    </div>
  )
}