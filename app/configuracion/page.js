'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'

export default function Configuracion() {
  const [puesto, setPuesto] = useState({ nombre_puesto: '', salario_base_mensual: '' })
  const [concepto, setConcepto] = useState({ nombre_concepto: '', tipo: 'percepcion' }) 
  const [mensaje, setMensaje] = useState('')
  const [cargando, setCargando] = useState(false)
  
  const [editandoPuestoId, setEditandoPuestoId] = useState(null)
  const [editandoConceptoId, setEditandoConceptoId] = useState(null)

  const [puestosRegistrados, setPuestosRegistrados] = useState([])
  const [conceptosRegistrados, setConceptosRegistrados] = useState([])

  useEffect(() => {
    consultarCatalogos()
  }, [])

  // MODIFICACIÓN 1: Filtramos para traer solo los ACTIVO = TRUE
  async function consultarCatalogos() {
    const { data: p } = await supabase
      .from('puestos')
      .select('*')
      .eq('activo', true) // <--- Filtro de seguridad
      .order('nombre_puesto')

    const { data: c } = await supabase
      .from('conceptos_nomina')
      .select('*')
      .eq('activo', true) // <--- Filtro de seguridad
      .order('nombre_concepto')

    setPuestosRegistrados(p || [])
    setConceptosRegistrados(c || [])
  }

  const guardarPuesto = async (e) => {
    e.preventDefault()
    setCargando(true)
    setMensaje(editandoPuestoId ? '⚡ Actualizando cargo...' : '⏳ Procesando cargo...')

    try {
      const payload = { 
        nombre_puesto: puesto.nombre_puesto, 
        salario_base_mensual: parseFloat(puesto.salario_base_mensual),
        activo: true // Nos aseguramos de que al crear/editar esté activo
      }

      let error;
      if (editandoPuestoId) {
        const res = await supabase.from('puestos').update(payload).eq('id', editandoPuestoId)
        error = res.error
      } else {
        const res = await supabase.from('puestos').insert([payload])
        error = res.error
      }

      if (error) throw error
      
      setMensaje(editandoPuestoId ? '✅ Cargo actualizado' : '✅ Cargo creado con éxito')
      cancelarEdicionPuesto()
      consultarCatalogos()
      setTimeout(() => setMensaje(''), 3000)
    } catch (err) {
      alert(`❌ Error: ${err.message}`)
    } finally { setCargando(false) }
  }

  // MODIFICACIÓN 2: Cambiamos DELETE por UPDATE (Baja Lógica)
  const eliminarPuesto = async (id) => {
    if (!confirm("¿Deseas quitar este cargo de la lista? El historial se mantendrá intacto.")) return
    
    // En lugar de .delete(), usamos .update()
    const { error } = await supabase
      .from('puestos')
      .update({ activo: false })
      .eq('id', id)

    if (error) alert("Error al desactivar el cargo.")
    else consultarCatalogos()
  }

  const prepararEdicionPuesto = (p) => {
    setEditandoPuestoId(p.id)
    setPuesto({ nombre_puesto: p.nombre_puesto, salario_base_mensual: p.salario_base_mensual })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const cancelarEdicionPuesto = () => {
    setEditandoPuestoId(null)
    setPuesto({ nombre_puesto: '', salario_base_mensual: '' })
  }

  const guardarConcepto = async (e) => {
    e.preventDefault()
    setCargando(true)
    setMensaje(editandoConceptoId ? '⚡ Actualizando concepto...' : '⏳ Procesando concepto...')
    
    try {
      const payload = { 
        nombre_concepto: concepto.nombre_concepto, 
        tipo: concepto.tipo,
        activo: true 
      }

      let error;
      if (editandoConceptoId) {
        const res = await supabase.from('conceptos_nomina').update(payload).eq('id', editandoConceptoId)
        error = res.error
      } else {
        const res = await supabase.from('conceptos_nomina').insert([payload])
        error = res.error
      }

      if (error) throw error

      setMensaje(editandoConceptoId ? '✅ Concepto actualizado' : '✅ Concepto añadido')
      cancelarEdicionConcepto()
      consultarCatalogos()
      setTimeout(() => setMensaje(''), 3000)
    } catch (err) {
      alert(`❌ Error en Conceptos: ${err.message}`)
    } finally { setCargando(false) }
  }

  // MODIFICACIÓN 3: Cambiamos DELETE por UPDATE para conceptos
  const eliminarConcepto = async (id) => {
    if (!confirm("¿Ocultar este concepto de bonos/deducciones?")) return
    
    const { error } = await supabase
      .from('conceptos_nomina')
      .update({ activo: false })
      .eq('id', id)

    if (error) alert("Error al desactivar el concepto.")
    else consultarCatalogos()
  }

  const prepararEdicionConcepto = (c) => {
    setEditandoConceptoId(c.id)
    setConcepto({ nombre_concepto: c.nombre_concepto, tipo: c.tipo })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const cancelarEdicionConcepto = () => {
    setEditandoConceptoId(null)
    setConcepto({ nombre_concepto: '', tipo: 'percepcion' })
  }

  const inputStyle = "w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl focus:ring-4 focus:ring-indigo-100 focus:border-indigo-500 outline-none transition-all font-bold text-slate-700 mt-2"

  return (
    <div className="p-10 bg-slate-50 min-h-screen font-sans">
      <div className="max-w-6xl mx-auto">
        <header className="mb-10 text-center md:text-left">
          <h1 className="text-4xl font-black text-slate-800 tracking-tight">Configuración de Nómina</h1>
          <p className="text-slate-400 font-medium italic">Define los salarios base y conceptos de pago.</p>
        </header>
        
        {mensaje && (
          <div className="fixed top-5 right-5 z-50 p-5 bg-slate-900 text-white rounded-3xl font-bold shadow-2xl animate-bounce">
            {mensaje}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
          {/* SECCIÓN PUESTOS / CARGOS */}
          <section className="space-y-6">
            <div className={`bg-white p-10 rounded-[3rem] shadow-xl border-2 transition-all ${editandoPuestoId ? 'border-indigo-400 shadow-indigo-100' : 'border-white'}`}>
              <h2 className="text-2xl font-black text-slate-800 mb-8 flex items-center gap-2">
                <span className="bg-indigo-100 p-2 rounded-lg">{editandoPuestoId ? '⚡' : '💼'}</span> 
                {editandoPuestoId ? 'Editando Cargo' : 'Nuevos Cargos'}
              </h2>
              <form onSubmit={guardarPuesto} className="space-y-6">
                <div>
                  <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-2">Nombre del Cargo / Puesto</label>
                  <input className={inputStyle} placeholder="Ej: Cajero" value={puesto.nombre_puesto} onChange={e => setPuesto({...puesto, nombre_puesto: e.target.value})} required />
                </div>
                <div>
                  <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-2">Sueldo Semanal Base (Pago x 7 días)</label>
                  <input type="number" className={inputStyle} placeholder="Ej: 500" value={puesto.salario_base_mensual} onChange={e => setPuesto({...puesto, salario_base_mensual: e.target.value})} required />
                  <p className="text-[10px] text-slate-400 mt-2 ml-2 font-bold italic">* Este monto aparecerá tal cual en el cálculo de nómina semanal.</p>
                </div>
                <div className="flex gap-3">
                  <button disabled={cargando} type="submit" className="flex-1 bg-slate-900 text-white py-5 rounded-2xl font-black hover:bg-indigo-600 transition-all shadow-lg disabled:opacity-50 uppercase text-xs tracking-widest">
                    {cargando ? 'Procesando...' : editandoPuestoId ? 'Actualizar Cargo' : 'Registrar Cargo'}
                  </button>
                  {editandoPuestoId && (
                    <button type="button" onClick={cancelarEdicionPuesto} className="px-6 bg-slate-100 text-slate-500 rounded-2xl font-bold hover:bg-slate-200 transition-all">✕</button>
                  )}
                </div>
              </form>
            </div>

            <div className="bg-slate-100/50 p-6 rounded-[2rem] border-2 border-dashed border-slate-200">
              <h3 className="text-xs font-black text-slate-400 uppercase mb-4 tracking-tighter">Cargos activos</h3>
              <div className="flex flex-wrap gap-2">
                {puestosRegistrados.map(p => (
                  <div key={p.id} className="group bg-white pl-4 pr-2 py-2 rounded-full text-xs font-bold text-slate-600 border shadow-sm flex items-center gap-3 hover:border-indigo-300 transition-all">
                    <span>{p.nombre_puesto} <b className="text-indigo-600 ml-1">${p.salario_base_mensual.toLocaleString()} / sem</b></span>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => prepararEdicionPuesto(p)} className="p-1 hover:text-indigo-600">✏️</button>
                      <button onClick={() => eliminarPuesto(p.id)} title="Desactivar" className="p-1 hover:text-red-500">🗑️</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* SECCIÓN CONCEPTOS */}
          <section className="space-y-6">
            <div className={`bg-white p-10 rounded-[3rem] shadow-xl border-2 transition-all ${editandoConceptoId ? 'border-emerald-400 shadow-emerald-100' : 'border-white'}`}>
              <h2 className="text-2xl font-black text-slate-800 mb-8 flex items-center gap-2">
                <span className="bg-emerald-100 p-2 rounded-lg">{editandoConceptoId ? '⚡' : '💸'}</span> 
                {editandoConceptoId ? 'Editando Concepto' : 'Bonos y Deducciones'}
              </h2>
              <form onSubmit={guardarConcepto} className="space-y-6">
                <div>
                  <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-2">Nombre del Concepto</label>
                  <input className={inputStyle} placeholder="Ej: Bono Puntualidad" value={concepto.nombre_concepto} onChange={e => setConcepto({...concepto, nombre_concepto: e.target.value})} required />
                </div>
                <div>
                  <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-2">Tipo de Impacto</label>
                  <select className={inputStyle} value={concepto.tipo} onChange={e => setConcepto({...concepto, tipo: e.target.value})}>
                    <option value="percepcion">Percepción (+)</option>
                    <option value="deduccion">Deducción (-)</option>
                  </select>
                </div>
                <div className="flex gap-3">
                  <button disabled={cargando} type="submit" className="flex-1 bg-indigo-600 text-white py-5 rounded-2xl font-black hover:bg-slate-900 transition-all shadow-lg disabled:opacity-50 uppercase text-xs tracking-widest">
                    {cargando ? 'Procesando...' : editandoConceptoId ? 'Actualizar Concepto' : 'Añadir Concepto'}
                  </button>
                  {editandoConceptoId && (
                    <button type="button" onClick={cancelarEdicionConcepto} className="px-6 bg-slate-100 text-slate-500 rounded-2xl font-bold hover:bg-slate-200 transition-all">✕</button>
                  )}
                </div>
              </form>
            </div>

            <div className="bg-slate-100/50 p-6 rounded-[2rem] border-2 border-dashed border-slate-200">
              <h3 className="text-xs font-black text-slate-400 uppercase mb-4 tracking-tighter">Conceptos disponibles</h3>
              <div className="flex flex-wrap gap-2">
                {conceptosRegistrados.map(c => (
                  <div key={c.id} className={`group pl-4 pr-2 py-2 rounded-full text-xs font-bold border shadow-sm flex items-center gap-3 transition-all ${c.tipo === 'percepcion' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 'bg-red-50 text-red-700 border-red-100'}`}>
                    <span>{c.nombre_concepto} ({c.tipo === 'percepcion' ? '+' : '-'})</span>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => prepararEdicionConcepto(c)} className="p-1 hover:scale-125 transition-transform">✏️</button>
                      <button onClick={() => eliminarConcepto(c.id)} title="Desactivar" className="p-1 hover:scale-125 transition-transform">🗑️</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}