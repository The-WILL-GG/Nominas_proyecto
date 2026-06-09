'use client'
import { useState, useEffect, useRef } from 'react'
import { supabase } from '../../lib/supabase'
import { useRouter } from 'next/navigation'

export default function PaginaIncidencias() {
  const router = useRouter()
  const [empleados, setEmpleados] = useState([])
  const [conceptos, setConceptos] = useState([])
  
  // Estados para el buscador
  const [busqueda, setBusqueda] = useState('')
  const [mostrarResultados, setMostrarResultados] = useState(false)
  const [empleadoSeleccionado, setEmpleadoSeleccionado] = useState(null)
  
  const [formData, setFormData] = useState({ empleado_id: '', concepto_id: '', monto: '' })
  const [enviando, setEnviando] = useState(false)
  const wrapperRef = useRef(null);

  useEffect(() => {
    async function cargarDatos() {
      const { data: emps } = await supabase
        .from('empleados')
        .select('id, nombre, apellido, rfc_curp')
        .eq('estatus', true)
        .order('nombre');
      
      const { data: concs } = await supabase
        .from('conceptos_nomina')
        .select('id, nombre_concepto, tipo')
        .eq('activo', true);
      
      setEmpleados(emps || [])
      setConceptos(concs || [])
    }
    cargarDatos()

    // Cerrar buscador si se hace clic fuera
    function handleClickOutside(event) {
        if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
            setMostrarResultados(false);
        }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [wrapperRef])

  // Lógica de filtrado para el buscador
  const empleadosFiltrados = busqueda === '' 
    ? [] 
    : empleados.filter(e => 
        `${e.nombre} ${e.apellido}`.toLowerCase().includes(busqueda.toLowerCase()) ||
        e.rfc_curp?.toLowerCase().includes(busqueda.toLowerCase())
      ).slice(0, 5); // Mostramos solo los primeros 5 para que sea rápido

  const seleccionarEmpleado = (emp) => {
    setEmpleadoSeleccionado(emp)
    setFormData({ ...formData, empleado_id: emp.id })
    setBusqueda(`${emp.nombre} ${emp.apellido}`)
    setMostrarResultados(false)
  }

  const guardar = async (e) => {
    e.preventDefault()
    if (!formData.empleado_id) return alert("Por favor selecciona un empleado de la lista")
    setEnviando(true)
    
    try {
      const { error } = await supabase.from('incidencias_mensuales').insert([
        {
          empleado_id: formData.empleado_id,
          concepto_id: formData.concepto_id,
          monto: parseFloat(formData.monto)
        }
      ])
      if (error) throw error
      alert("✅ Incidencia aplicada")
      router.push('/calculo')
    } catch (error) {
      alert("Error: " + error.message)
    } finally { setEnviando(false) }
  }

  const inputStyle = "w-full p-5 bg-slate-50 border-2 border-slate-100 rounded-2xl focus:ring-4 focus:ring-indigo-100 focus:border-indigo-500 outline-none transition-all font-bold text-slate-700"

  return (
    <div className="min-h-screen bg-slate-50/80 p-10 flex items-center justify-center font-sans">
      <div className="bg-white shadow-[0_40px_80px_-20px_rgba(0,0,0,0.15)] rounded-[3rem] p-12 w-full max-w-3xl border border-white relative">
        
        <div className="relative z-10 mb-12 text-center">
          <h1 className="text-4xl font-black text-slate-800 tracking-tight">Aplicar Incidencia</h1>
          <p className="text-slate-400 font-medium mt-2">Busca por nombre o RFC para registrar bonos y faltas.</p>
        </div>

        <form onSubmit={guardar} className="space-y-8 relative z-10">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            
            {/* BUSCADOR INTELIGENTE */}
            <div className="relative" ref={wrapperRef}>
              <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-3 ml-2">Buscar Empleado</label>
              <input 
                type="text"
                className={inputStyle}
                placeholder="Escribe nombre o RFC..."
                value={busqueda}
                onChange={(e) => {
                    setBusqueda(e.target.value);
                    setMostrarResultados(true);
                }}
                onFocus={() => setMostrarResultados(true)}
              />
              
              {mostrarResultados && empleadosFiltrados.length > 0 && (
                <div className="absolute z-50 w-full mt-2 bg-white shadow-2xl rounded-2xl border border-slate-100 overflow-hidden">
                  {empleadosFiltrados.map(e => (
                    <div 
                      key={e.id}
                      onClick={() => seleccionarEmpleado(e)}
                      className="p-4 hover:bg-indigo-50 cursor-pointer border-b border-slate-50 last:border-none transition-colors"
                    >
                      <p className="font-bold text-slate-700">{e.nombre} {e.apellido}</p>
                      <p className="text-[10px] text-slate-400 font-black uppercase">{e.rfc_curp || 'Sin RFC'}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-3 ml-2">Tipo de Concepto</label>
              <select 
                className={inputStyle} 
                required 
                value={formData.concepto_id}
                onChange={e => setFormData({...formData, concepto_id: e.target.value})}
              >
                <option value="">Seleccionar motivo...</option>
                {conceptos.map(c => (
                  <option key={c.id} value={c.id}>{c.nombre_concepto} ({c.tipo === 'percepcion' ? '+' : '-'})</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-3 ml-2">Monto Económico ($)</label>
            <input 
              type="number" 
              step="0.01" 
              className={`${inputStyle} text-2xl font-mono`} 
              placeholder="$ 0.00" 
              required 
              value={formData.monto}
              onChange={e => setFormData({...formData, monto: e.target.value})}
            />
          </div>

          <div className="flex gap-4 pt-6">
            <button 
              type="submit" 
              disabled={enviando || !empleadoSeleccionado}
              className="flex-[2] bg-indigo-600 text-white py-6 rounded-[2rem] font-black text-lg hover:bg-slate-900 transition-all disabled:opacity-50"
            >
              {enviando ? 'Procesando...' : 'Confirmar y Aplicar'}
            </button>
            <button 
              type="button" 
              onClick={() => router.push('/calculo')}
              className="flex-1 bg-slate-100 text-slate-400 py-6 rounded-[2rem] font-bold border-2 border-transparent hover:bg-slate-200 transition-all"
            >
              Cancelar
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}