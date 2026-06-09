'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'

export default function GestionEmpleados() {
  const [empleados, setEmpleados] = useState([])
  const [puestos, setPuestos] = useState([])
  const [editandoId, setEditandoId] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [filtro, setFiltro] = useState('')

  const [form, setForm] = useState({
    nombre: '',
    apellido: '',
    correo: '', 
    telefono: '',
    rfc_curp: '', 
    puesto_id: '',
    estatus: true
  })

  useEffect(() => {
    fetchData()
  }, [])

  async function fetchData() {
    setCargando(true)
    const { data: emp } = await supabase.from('empleados').select('*, puestos(nombre_puesto, salario_base_mensual)').order('nombre')
    
    // Traemos solo puestos activos
    const { data: pue } = await supabase
      .from('puestos')
      .select('*')
      .eq('activo', true) 
      .order('nombre_puesto')
    
    setEmpleados(emp || [])
    setPuestos(pue || [])
    setCargando(false)
  }

  // VALIDACIÓN DE CAMPOS VACÍOS Y FORMATO
  const validarCampos = () => {
    const { nombre, apellido, rfc_curp, correo, puesto_id } = form;
    if (!nombre.trim() || !apellido.trim()) return "Nombre y apellidos son obligatorios.";
    if (!puesto_id) return "Debes seleccionar un cargo.";
    if (rfc_curp.trim().length < 10) return "El RFC/CURP debe tener al menos 10 caracteres.";
    
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(correo)) return "El formato del correo no es válido.";
    
    return null;
  }

  const manejarGuardar = async (e) => {
    e.preventDefault()
    
    // 1. Validar campos vacíos
    const errorCampos = validarCampos();
    if (errorCampos) return alert("⚠️ " + errorCampos);

    const rfcLimpio = form.rfc_curp.trim().toUpperCase();

    try {
      // 2. VALIDACIÓN DE DUPLICADOS (RFC Único)
      // Buscamos si ya existe alguien con ese RFC
      const { data: existente, error: errorBusqueda } = await supabase
        .from('empleados')
        .select('id, nombre, apellido')
        .eq('rfc_curp', rfcLimpio)
        .maybeSingle(); // Usamos maybeSingle para que no truene si no encuentra nada

      if (errorBusqueda) throw errorBusqueda;

      // Si existe y no es el mismo que estamos editando, detenemos el proceso
      if (existente && existente.id !== editandoId) {
        return alert(`⚠️ Error: El RFC/CURP "${rfcLimpio}" ya pertenece a ${existente.nombre} ${existente.apellido}.`);
      }

      const datosFinales = {
        ...form,
        nombre: form.nombre.trim(),
        apellido: form.apellido.trim(),
        rfc_curp: rfcLimpio
      }

      if (editandoId) {
        const { error } = await supabase.from('empleados').update(datosFinales).eq('id', editandoId)
        if (error) throw error
      } else {
        const { error } = await supabase.from('empleados').insert([datosFinales])
        if (error) throw error
      }
      
      resetForm()
      fetchData()
      alert("✅ Guardado con éxito")
    } catch (error) {
      alert("❌ Error de sistema: " + error.message)
    }
  }

  const manejarEditar = (emp) => {
    setEditandoId(emp.id)
    setForm({
      nombre: emp.nombre,
      apellido: emp.apellido,
      correo: emp.correo,
      telefono: emp.telefono,
      rfc_curp: emp.rfc_curp || '',
      puesto_id: emp.puesto_id,
      estatus: emp.estatus
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const manejarEliminar = async (id) => {
    if (confirm("⚠️ ¿Dar de baja a este colaborador?")) {
      try {
        await supabase.from('empleados').update({ estatus: false }).eq('id', id)
        fetchData()
      } catch (error) { alert(error.message) }
    }
  }

  const cambiarEstatus = async (id, estatusActual) => {
    await supabase.from('empleados').update({ estatus: !estatusActual }).eq('id', id)
    fetchData()
  }

  const resetForm = () => {
    setEditandoId(null)
    setForm({ nombre: '', apellido: '', correo: '', telefono: '', rfc_curp: '', puesto_id: '', estatus: true })
  }

  const empleadosFiltrados = empleados.filter(e => 
    `${e.nombre} ${e.apellido} ${e.rfc_curp}`.toLowerCase().includes(filtro.toLowerCase())
  )

  return (
    <div className="p-10 bg-slate-50 min-h-screen font-sans">
      <div className="max-w-6xl mx-auto">
        
        {/* Encabezado */}
        <header className="mb-10 flex flex-col md:flex-row justify-between items-end gap-6">
          <div>
            <h1 className="text-4xl font-black text-slate-800 tracking-tight italic">Equipo de Trabajo</h1>
            <p className="text-slate-500 font-medium italic">Control administrativo de personal.</p>
          </div>
          <div className="bg-white px-6 py-4 rounded-3xl shadow-sm border border-slate-200 flex gap-6">
            <div className="text-center">
              <p className="text-[10px] font-black text-slate-400 uppercase">Total</p>
              <p className="text-xl font-black text-indigo-600">{empleados.length}</p>
            </div>
            <div className="w-[1px] bg-slate-100"></div>
            <div className="text-center">
              <p className="text-[10px] font-black text-slate-400 uppercase">Activos</p>
              <p className="text-xl font-black text-emerald-500">{empleados.filter(e=>e.estatus).length}</p>
            </div>
          </div>
        </header>

        {/* Formulario */}
        <section className="bg-white p-10 rounded-[3rem] shadow-xl shadow-slate-200/50 border border-white mb-12 relative overflow-hidden">
          <div className="absolute top-0 right-0 p-8">
             <span className="text-4xl opacity-20 select-none">📇</span>
          </div>
          
          <h2 className="text-xl font-black text-slate-800 mb-8 flex items-center gap-2">
            {editandoId ? '⚡ Editando Perfil' : '➕ Nuevo Ingreso'}
          </h2>

          <form onSubmit={manejarGuardar} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-2">Nombre(s)</label>
                <input className="w-full p-4 bg-slate-50 rounded-2xl border-2 border-transparent focus:border-indigo-500 outline-none transition-all font-bold" value={form.nombre} onChange={e => setForm({...form, nombre: e.target.value})} />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-2">Apellidos</label>
                <input className="w-full p-4 bg-slate-50 rounded-2xl border-2 border-transparent focus:border-indigo-500 outline-none transition-all font-bold" value={form.apellido} onChange={e => setForm({...form, apellido: e.target.value})} />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-2">RFC / CURP</label>
                <input className="w-full p-4 bg-slate-50 rounded-2xl border-2 border-transparent focus:border-indigo-500 outline-none transition-all font-bold font-mono uppercase" value={form.rfc_curp} onChange={e => setForm({...form, rfc_curp: e.target.value})} />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-2">Email</label>
                <input type="email" className="w-full p-4 bg-slate-50 rounded-2xl border-2 border-transparent focus:border-indigo-500 outline-none transition-all font-bold text-indigo-600" value={form.correo} onChange={e => setForm({...form, correo: e.target.value})} />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-2">Teléfono</label>
                <input className="w-full p-4 bg-slate-50 rounded-2xl border-2 border-transparent focus:border-indigo-500 outline-none transition-all font-bold" value={form.telefono} onChange={e => setForm({...form, telefono: e.target.value})} />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-2">Cargo Asignado</label>
                <select className="w-full p-4 bg-slate-50 rounded-2xl border-2 border-transparent focus:border-indigo-500 outline-none transition-all font-bold text-slate-700" value={form.puesto_id} onChange={e => setForm({...form, puesto_id: e.target.value})}>
                  <option value="">Seleccionar...</option>
                  {puestos.map(p => <option key={p.id} value={p.id}>{p.nombre_puesto} (${p.salario_base_mensual}/sem)</option>)}
                </select>
              </div>
            </div>
            
            <div className="flex gap-4 pt-4">
              <button type="submit" className="flex-1 bg-slate-900 text-white py-5 rounded-2xl font-black hover:bg-indigo-600 transition-all shadow-lg uppercase text-xs tracking-widest">
                {editandoId ? 'Actualizar Colaborador' : 'Confirmar Registro'}
              </button>
              {editandoId && (
                <button type="button" onClick={resetForm} className="px-10 bg-slate-100 text-slate-500 rounded-2xl font-bold hover:bg-slate-200 transition-all uppercase text-xs">
                  Cancelar
                </button>
              )}
            </div>
          </form>
        </section>

        {/* Tabla de Empleados */}
        <div className="bg-white rounded-[3rem] shadow-sm border border-slate-200 overflow-hidden">
          <div className="p-8 border-b border-slate-100 flex flex-col md:flex-row justify-between items-center gap-4">
            <h3 className="text-xl font-black text-slate-800">Listado de Personal</h3>
            <div className="relative w-full md:w-72">
               <input 
                  type="text" 
                  placeholder="Buscar por nombre o RFC..." 
                  className="w-full pl-12 pr-4 py-3 bg-slate-100 rounded-2xl text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  value={filtro}
                  onChange={(e) => setFiltro(e.target.value)}
               />
               <span className="absolute left-4 top-1/2 -translate-y-1/2 opacity-30">🔍</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 text-slate-400 text-[10px] font-black uppercase tracking-widest">
                <tr>
                  <th className="p-6">Colaborador</th>
                  <th className="p-6">Estatus Operativo</th>
                  <th className="p-6">Puesto Semanal</th>
                  <th className="p-6 text-center">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {cargando ? (
                  <tr><td colSpan="4" className="p-20 text-center font-black text-slate-300 animate-pulse uppercase">Cargando base de datos...</td></tr>
                ) : (
                  empleadosFiltrados.map(emp => (
                    <tr key={emp.id} className={`transition-colors group ${!emp.estatus ? 'bg-red-50/40 grayscale-[0.5]' : 'hover:bg-indigo-50/30'}`}>
                      <td className="p-6">
                        <div className="flex flex-col">
                          <span className={`font-bold ${!emp.estatus ? 'text-slate-400 line-through italic' : 'text-slate-700'}`}>
                            {emp.nombre} {emp.apellido}
                          </span>
                          <span className="text-[10px] font-mono text-indigo-500 font-bold">{emp.rfc_curp}</span>
                        </div>
                      </td>
                      <td className="p-6">
                         <button 
                          onClick={() => cambiarEstatus(emp.id, emp.estatus)}
                          className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-tighter shadow-sm transition-all ${emp.estatus ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-600'}`}
                         >
                           {emp.estatus ? '● Activo' : '○ Baja'}
                         </button>
                      </td>
                      <td className="p-6">
                        <div className="flex flex-col">
                          <span className={`text-sm font-bold ${!emp.estatus ? 'text-slate-400' : 'text-slate-600'}`}>{emp.puestos?.nombre_puesto}</span>
                          <span className={`text-xs font-black ${!emp.estatus ? 'text-slate-300' : 'text-emerald-600'}`}>${emp.puestos?.salario_base_mensual?.toLocaleString()}/sem</span>
                        </div>
                      </td>
                      <td className="p-6">
                        <div className="flex justify-center gap-2">
                          <button onClick={() => manejarEditar(emp)} className="w-10 h-10 flex items-center justify-center bg-white border border-slate-100 text-blue-600 rounded-xl hover:bg-blue-600 hover:text-white transition-all shadow-sm">
                            ✏️
                          </button>
                          <button onClick={() => manejarEliminar(emp.id)} className="w-10 h-10 flex items-center justify-center bg-white border border-slate-100 text-red-500 rounded-xl hover:bg-red-500 hover:text-white transition-all shadow-sm">
                            🗑️
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}